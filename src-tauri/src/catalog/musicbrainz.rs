mod normalization;
mod responses;

use std::time::Duration;

use async_trait::async_trait;
use normalization::{MUSICBRAINZ_ID, hydrate_group, hydrate_release, is_uuid, normalize_search};
use reqwest::{
    Client, RequestBuilder, StatusCode,
    header::{HeaderMap, RETRY_AFTER},
};
use responses::{Release, ReleaseGroup, ReleaseGroupSearchResponse};
use serde::{Serialize, de::DeserializeOwned};
use tokio::{sync::Mutex, time::Instant};

use super::{
    error::{CatalogError, CatalogResult},
    models::{
        CatalogEditionCandidate, CatalogProviderDescriptor, CatalogSearchPage,
        CatalogSearchRequest, CatalogSearchResult,
    },
    provider::CatalogProvider,
};

const MUSICBRAINZ_API_ROOT: &str = "https://musicbrainz.org/ws/2";
const REQUEST_INTERVAL: Duration = Duration::from_secs(1);
const MAX_REQUEST_ATTEMPTS: usize = 3;
const MAX_RETRY_DELAY: Duration = Duration::from_secs(15);

pub struct MusicBrainzProvider {
    client: Client,
    last_request_at: Mutex<Option<Instant>>,
}

impl MusicBrainzProvider {
    pub fn new() -> CatalogResult<Self> {
        let contact =
            option_env!("ATLAS_PROVIDER_CONTACT").unwrap_or("https://github.com/LeviViana22/atlas");
        let user_agent = format!("Atlas/{} ({contact})", env!("CARGO_PKG_VERSION"));
        let client = Client::builder()
            .timeout(Duration::from_secs(30))
            .user_agent(user_agent)
            .build()?;
        Ok(Self {
            client,
            last_request_at: Mutex::new(None),
        })
    }

    async fn wait_for_request_slot(&self) {
        let mut last_request_at = self.last_request_at.lock().await;
        if let Some(previous) = *last_request_at {
            let wait = REQUEST_INTERVAL.saturating_sub(previous.elapsed());
            if !wait.is_zero() {
                tokio::time::sleep(wait).await;
            }
        }
        *last_request_at = Some(Instant::now());
    }

    async fn send_json<Response>(&self, request: RequestBuilder) -> CatalogResult<Response>
    where
        Response: DeserializeOwned,
    {
        for attempt in 0..MAX_REQUEST_ATTEMPTS {
            self.wait_for_request_slot().await;
            let request = request.try_clone().ok_or_else(|| {
                CatalogError::InvalidReference("MusicBrainz request could not be retried".into())
            })?;
            let response = match request.send().await {
                Ok(response) => response,
                Err(error)
                    if attempt + 1 < MAX_REQUEST_ATTEMPTS
                        && (error.is_connect() || error.is_timeout()) =>
                {
                    tokio::time::sleep(default_retry_delay(attempt)).await;
                    continue;
                }
                Err(error) if error.is_connect() || error.is_timeout() => {
                    return Err(CatalogError::TemporarilyUnavailable("MusicBrainz".into()));
                }
                Err(error) => return Err(error.into()),
            };
            if is_transient_status(response.status()) {
                if attempt + 1 < MAX_REQUEST_ATTEMPTS {
                    tokio::time::sleep(retry_delay(response.headers(), attempt)).await;
                    continue;
                }
                return Err(CatalogError::TemporarilyUnavailable("MusicBrainz".into()));
            }
            return Ok(response.error_for_status()?.json::<Response>().await?);
        }
        unreachable!("MusicBrainz request loop always returns on its final attempt")
    }
}

fn is_transient_status(status: StatusCode) -> bool {
    status == StatusCode::TOO_MANY_REQUESTS || status.is_server_error()
}

fn default_retry_delay(attempt: usize) -> Duration {
    Duration::from_secs(1_u64 << attempt.min(3))
}

fn retry_delay(headers: &HeaderMap, attempt: usize) -> Duration {
    headers
        .get(RETRY_AFTER)
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.parse::<u64>().ok())
        .map(Duration::from_secs)
        .map(|duration| duration.clamp(Duration::from_secs(1), MAX_RETRY_DELAY))
        .unwrap_or_else(|| default_retry_delay(attempt))
}

#[async_trait]
impl CatalogProvider for MusicBrainzProvider {
    fn descriptor(&self) -> CatalogProviderDescriptor {
        CatalogProviderDescriptor {
            id: MUSICBRAINZ_ID.to_owned(),
            label: "MusicBrainz + Cover Art Archive".to_owned(),
            supported_kinds: vec!["album".to_owned()],
        }
    }

    async fn hydrate_result(
        &self,
        result: &CatalogSearchResult,
    ) -> CatalogResult<CatalogSearchResult> {
        let group_id = valid_reference(&result.provider, "release group")?;
        let group = self
            .send_json::<ReleaseGroup>(
                self.client
                    .get(format!("{MUSICBRAINZ_API_ROOT}/release-group/{group_id}"))
                    .query(&LookupParameters {
                        format: "json",
                        include: "artist-credits+releases+genres",
                    }),
            )
            .await?;
        if group.id != group_id {
            return Err(CatalogError::InvalidReference(
                "MusicBrainz returned a different release group".into(),
            ));
        }
        Ok(hydrate_group(group, result))
    }

    async fn hydrate_edition(
        &self,
        edition: &CatalogEditionCandidate,
    ) -> CatalogResult<CatalogEditionCandidate> {
        let reference = edition.provider.as_ref().ok_or_else(|| {
            CatalogError::InvalidReference("MusicBrainz release has no provider reference".into())
        })?;
        let release_id = valid_reference(reference, "release")?;
        let release = self
            .send_json::<Release>(
                self.client
                    .get(format!("{MUSICBRAINZ_API_ROOT}/release/{release_id}"))
                    .query(&LookupParameters {
                        format: "json",
                        include: "artist-credits+labels+recordings+release-groups+media",
                    }),
            )
            .await?;
        if release.id != release_id {
            return Err(CatalogError::InvalidReference(
                "MusicBrainz returned a different release".into(),
            ));
        }
        Ok(hydrate_release(&release, edition))
    }

    async fn search(&self, request: &CatalogSearchRequest) -> CatalogResult<CatalogSearchPage> {
        let offset = request
            .cursor
            .as_deref()
            .and_then(|cursor| cursor.parse::<usize>().ok())
            .unwrap_or_default();
        let limit = request.limit.unwrap_or(20).clamp(1, 20);
        let query = normalize_query(&request.text);
        let response = self
            .send_json::<ReleaseGroupSearchResponse>(
                self.client
                    .get(format!("{MUSICBRAINZ_API_ROOT}/release-group"))
                    .query(&SearchParameters {
                        format: "json",
                        limit,
                        offset,
                        query: &query,
                    }),
            )
            .await?;
        Ok(normalize_search(response))
    }
}

fn normalize_query(value: &str) -> String {
    let value = value.trim();
    if is_uuid(value) {
        return format!("rgid:{value}");
    }
    value
        .split_whitespace()
        .map(|token| {
            let escaped = token.replace('\\', "\\\\").replace('"', "\\\"");
            format!("\"{escaped}\"")
        })
        .collect::<Vec<_>>()
        .join(" AND ")
}

fn valid_reference<'a>(
    reference: &'a crate::models::ProviderReference,
    entity: &str,
) -> CatalogResult<&'a str> {
    if reference.provider_id != MUSICBRAINZ_ID || !is_uuid(&reference.external_id) {
        return Err(CatalogError::InvalidReference(format!(
            "MusicBrainz {entity} ID is invalid"
        )));
    }
    Ok(&reference.external_id)
}

#[derive(Serialize)]
struct SearchParameters<'a> {
    #[serde(rename = "fmt")]
    format: &'static str,
    limit: usize,
    offset: usize,
    query: &'a str,
}

#[derive(Serialize)]
struct LookupParameters {
    #[serde(rename = "fmt")]
    format: &'static str,
    #[serde(rename = "inc")]
    include: &'static str,
}

#[cfg(test)]
mod tests {
    use super::*;
    use reqwest::header::HeaderValue;

    #[test]
    fn turns_plain_search_text_into_an_all_terms_lucene_query() {
        assert_eq!(
            normalize_query("Kind of Blue Miles Davis"),
            "\"Kind\" AND \"of\" AND \"Blue\" AND \"Miles\" AND \"Davis\""
        );
        assert_eq!(
            normalize_query("8e8a594f-2175-38c7-a871-abb68ec363e7"),
            "rgid:8e8a594f-2175-38c7-a871-abb68ec363e7"
        );
    }

    #[test]
    fn retries_rate_limits_and_server_failures_only() {
        assert!(is_transient_status(StatusCode::TOO_MANY_REQUESTS));
        assert!(is_transient_status(StatusCode::SERVICE_UNAVAILABLE));
        assert!(is_transient_status(StatusCode::INTERNAL_SERVER_ERROR));
        assert!(!is_transient_status(StatusCode::NOT_FOUND));
    }

    #[test]
    fn respects_bounded_retry_after_seconds() {
        let mut headers = HeaderMap::new();
        headers.insert(RETRY_AFTER, HeaderValue::from_static("7"));
        assert_eq!(retry_delay(&headers, 0), Duration::from_secs(7));

        headers.insert(RETRY_AFTER, HeaderValue::from_static("120"));
        assert_eq!(retry_delay(&headers, 0), MAX_RETRY_DELAY);
        assert_eq!(retry_delay(&HeaderMap::new(), 1), Duration::from_secs(2));
    }

    #[tokio::test]
    #[ignore = "calls the public MusicBrainz API"]
    async fn live_search_hydrates_releases_and_tracks() {
        let provider = MusicBrainzProvider::new().expect("provider");
        let page = provider
            .search(&CatalogSearchRequest {
                cursor: None,
                kinds: Some(vec!["album".to_owned()]),
                language: None,
                limit: Some(3),
                provider_ids: Some(vec![MUSICBRAINZ_ID.to_owned()]),
                text: "Kind of Blue Miles Davis".to_owned(),
            })
            .await
            .expect("live search");
        let result = page.items.first().expect("album result");
        let result = provider
            .hydrate_result(result)
            .await
            .expect("release group");
        let edition = result.editions.first().expect("release");
        let edition = provider
            .hydrate_edition(edition)
            .await
            .expect("release metadata");

        assert!(edition.is_hydrated);
        assert!(edition.metadata.track_count.is_some());
        assert!(!edition.metadata.labels.is_empty());
        assert!(edition.artwork.is_some());
        assert!(
            edition
                .contents
                .as_ref()
                .is_some_and(|contents| !contents.items.is_empty())
        );
    }
}
