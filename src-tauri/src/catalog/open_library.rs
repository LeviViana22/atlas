mod normalization;

use std::time::Duration;

use async_trait::async_trait;
use normalization::{
    OpenLibraryEditionRecord, OpenLibrarySearchResponse, normalize_edition_record, normalize_query,
    normalize_response,
};
use reqwest::Client;
use serde::Serialize;
use tokio::{sync::Mutex, time::Instant};

use super::{
    error::{CatalogError, CatalogResult},
    models::{
        CatalogEditionCandidate, CatalogProviderDescriptor, CatalogSearchPage, CatalogSearchRequest,
    },
    provider::CatalogProvider,
};

const OPEN_LIBRARY_ID: &str = "open-library";
const OPEN_LIBRARY_SEARCH_URL: &str = "https://openlibrary.org/search.json";
const OPEN_LIBRARY_EDITION_URL: &str = "https://openlibrary.org/books";
const OPEN_LIBRARY_FIELDS: &str = "key,title,author_name,first_publish_year,cover_i,language,subject,number_of_pages_median,first_sentence,editions,editions.key,editions.title,editions.subtitle,editions.language,editions.publisher,editions.publish_date,editions.isbn,editions.physical_format,editions.number_of_pages,editions.cover_i";
const REQUEST_INTERVAL: Duration = Duration::from_secs(1);

pub struct OpenLibraryProvider {
    client: Client,
    last_request_at: Mutex<Option<Instant>>,
}

impl OpenLibraryProvider {
    pub fn new() -> CatalogResult<Self> {
        let contact =
            option_env!("ATLAS_PROVIDER_CONTACT").unwrap_or("https://github.com/LeviViana22/atlas");
        let user_agent = format!("Atlas/{} ({contact})", env!("CARGO_PKG_VERSION"));
        let client = Client::builder()
            .timeout(Duration::from_secs(25))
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
}

#[async_trait]
impl CatalogProvider for OpenLibraryProvider {
    fn descriptor(&self) -> CatalogProviderDescriptor {
        CatalogProviderDescriptor {
            id: OPEN_LIBRARY_ID.to_owned(),
            label: "Open Library".to_owned(),
            supported_kinds: vec!["book".to_owned()],
        }
    }

    async fn hydrate_edition(
        &self,
        edition: &CatalogEditionCandidate,
    ) -> CatalogResult<CatalogEditionCandidate> {
        let external_id = edition
            .provider
            .as_ref()
            .filter(|reference| reference.provider_id == OPEN_LIBRARY_ID)
            .map(|reference| reference.external_id.as_str())
            .filter(|external_id| is_edition_id(external_id))
            .ok_or_else(|| {
                CatalogError::InvalidReference("Open Library edition ID is invalid".into())
            })?;

        self.wait_for_request_slot().await;
        let response = self
            .client
            .get(format!("{OPEN_LIBRARY_EDITION_URL}/{external_id}.json"))
            .send()
            .await?
            .error_for_status()?
            .json::<OpenLibraryEditionRecord>()
            .await?;

        normalize_edition_record(response, edition)
    }

    async fn search(&self, request: &CatalogSearchRequest) -> CatalogResult<CatalogSearchPage> {
        let query = normalize_query(&request.text, request.language.as_deref());
        let offset = request
            .cursor
            .as_deref()
            .and_then(|cursor| cursor.parse::<usize>().ok())
            .unwrap_or_default();
        let limit = request.limit.unwrap_or(20).clamp(1, 20);
        let parameters = OpenLibrarySearchParameters {
            fields: OPEN_LIBRARY_FIELDS,
            lang: request.language.as_deref(),
            limit,
            offset,
            query: &query,
        };

        self.wait_for_request_slot().await;
        let response = self
            .client
            .get(OPEN_LIBRARY_SEARCH_URL)
            .query(&parameters)
            .send()
            .await?
            .error_for_status()?
            .json::<OpenLibrarySearchResponse>()
            .await?;

        Ok(normalize_response(response))
    }
}

fn is_edition_id(value: &str) -> bool {
    value
        .strip_prefix("OL")
        .and_then(|value| value.strip_suffix('M'))
        .is_some_and(|digits| {
            !digits.is_empty() && digits.chars().all(|digit| digit.is_ascii_digit())
        })
}

#[derive(Serialize)]
struct OpenLibrarySearchParameters<'a> {
    fields: &'static str,
    #[serde(skip_serializing_if = "Option::is_none")]
    lang: Option<&'a str>,
    limit: usize,
    offset: usize,
    #[serde(rename = "q")]
    query: &'a str,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    #[ignore = "calls the public Open Library API"]
    async fn live_search_returns_a_known_isbn() {
        let provider = OpenLibraryProvider::new().expect("provider");
        let page = provider
            .search(&CatalogSearchRequest {
                cursor: None,
                kinds: Some(vec!["book".to_owned()]),
                language: Some("en".to_owned()),
                limit: Some(3),
                provider_ids: Some(vec![OPEN_LIBRARY_ID.to_owned()]),
                text: "9780441172719".to_owned(),
            })
            .await
            .expect("live search");

        assert_eq!(
            page.items.first().map(|item| item.title.as_str()),
            Some("Dune")
        );
    }

    #[tokio::test]
    #[ignore = "calls the public Open Library API"]
    async fn live_translated_search_hydrates_the_matching_edition() {
        let provider = OpenLibraryProvider::new().expect("provider");
        let page = provider
            .search(&CatalogSearchRequest {
                cursor: None,
                kinds: Some(vec!["book".to_owned()]),
                language: Some("en".to_owned()),
                limit: Some(1),
                provider_ids: Some(vec![OPEN_LIBRARY_ID.to_owned()]),
                text: "Killing Commendatore Haruki Murakami".to_owned(),
            })
            .await
            .expect("live search");
        let edition = page
            .items
            .first()
            .and_then(|result| result.editions.first())
            .expect("matching edition");
        let hydrated = provider
            .hydrate_edition(edition)
            .await
            .expect("hydrated edition");

        assert_eq!(
            hydrated.metadata.title.as_deref(),
            Some("Killing commendatore")
        );
        assert_eq!(hydrated.metadata.languages, vec!["en"]);
        assert!(hydrated.metadata.identifiers.contains_key("ISBN-13"));
        assert!(hydrated.artwork.is_some());
    }
}
