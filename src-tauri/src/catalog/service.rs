use std::{
    collections::HashMap,
    sync::{Arc, Mutex},
    time::{Duration, Instant},
};

use super::{
    error::{CatalogError, CatalogResult},
    models::{
        CatalogEditionCandidate, CatalogProviderDescriptor, CatalogSearchPage,
        CatalogSearchRequest, CatalogSearchResult,
    },
    musicbrainz::MusicBrainzProvider,
    open_library::OpenLibraryProvider,
    provider::CatalogProvider,
};

const SEARCH_CACHE_TTL: Duration = Duration::from_secs(10 * 60);
const SEARCH_CACHE_LIMIT: usize = 128;
const EDITION_CACHE_TTL: Duration = Duration::from_secs(60 * 60);
const EDITION_CACHE_LIMIT: usize = 256;
const RESULT_CACHE_TTL: Duration = Duration::from_secs(60 * 60);
const RESULT_CACHE_LIMIT: usize = 256;

#[derive(Clone)]
struct CachedSearch {
    cached_at: Instant,
    page: CatalogSearchPage,
}

#[derive(Clone)]
struct CachedEdition {
    cached_at: Instant,
    edition: CatalogEditionCandidate,
}

#[derive(Clone)]
struct CachedResult {
    cached_at: Instant,
    result: CatalogSearchResult,
}

pub struct CatalogService {
    cache: Mutex<HashMap<String, CachedSearch>>,
    edition_cache: Mutex<HashMap<String, CachedEdition>>,
    result_cache: Mutex<HashMap<String, CachedResult>>,
    providers: Vec<Arc<dyn CatalogProvider>>,
}

impl CatalogService {
    pub fn default_providers() -> CatalogResult<Self> {
        Ok(Self::with_providers(vec![
            Arc::new(OpenLibraryProvider::new()?),
            Arc::new(MusicBrainzProvider::new()?),
        ]))
    }

    fn with_providers(providers: Vec<Arc<dyn CatalogProvider>>) -> Self {
        Self {
            cache: Mutex::new(HashMap::new()),
            edition_cache: Mutex::new(HashMap::new()),
            result_cache: Mutex::new(HashMap::new()),
            providers,
        }
    }

    pub fn list_providers(&self) -> Vec<CatalogProviderDescriptor> {
        self.providers
            .iter()
            .map(|provider| provider.descriptor())
            .collect()
    }

    pub async fn hydrate_result(
        &self,
        result: CatalogSearchResult,
    ) -> CatalogResult<CatalogSearchResult> {
        if !result.needs_hydration {
            return Ok(result);
        }
        let reference = &result.provider;
        let cache_key = format!("{}:{}", reference.provider_id, reference.external_id);
        if let Some(cached) = self.get_cached_result(&cache_key)? {
            return Ok(cached);
        }
        let provider = self
            .providers
            .iter()
            .find(|provider| provider.descriptor().id == reference.provider_id)
            .ok_or_else(|| CatalogError::ProviderUnavailable(reference.provider_id.clone()))?;
        let hydrated = provider.hydrate_result(&result).await?;
        self.cache_result(cache_key, hydrated.clone())?;
        Ok(hydrated)
    }

    pub async fn hydrate_edition(
        &self,
        edition: CatalogEditionCandidate,
    ) -> CatalogResult<CatalogEditionCandidate> {
        if edition.is_hydrated {
            return Ok(edition);
        }
        let reference = edition.provider.as_ref().ok_or_else(|| {
            CatalogError::InvalidReference("edition has no provider reference".into())
        })?;
        let cache_key = format!("{}:{}", reference.provider_id, reference.external_id);
        if let Some(cached) = self.get_cached_edition(&cache_key)? {
            return Ok(cached);
        }
        let provider = self
            .providers
            .iter()
            .find(|provider| provider.descriptor().id == reference.provider_id)
            .ok_or_else(|| CatalogError::ProviderUnavailable(reference.provider_id.clone()))?;
        let hydrated = provider.hydrate_edition(&edition).await?;
        self.cache_edition(cache_key, hydrated.clone())?;
        Ok(hydrated)
    }

    pub async fn search(&self, request: CatalogSearchRequest) -> CatalogResult<CatalogSearchPage> {
        if request.text.trim().is_empty() {
            return Ok(CatalogSearchPage::default());
        }

        let cache_key = serde_json::to_string(&request)?;
        if let Some(page) = self.get_cached(&cache_key)? {
            return Ok(page);
        }

        let mut combined = CatalogSearchPage::default();
        let mut selected_provider_count = 0;
        let mut successful_provider_count = 0;
        let mut last_error = None;
        for provider in &self.providers {
            let descriptor = provider.descriptor();
            if !provider_is_selected(&descriptor, &request) {
                continue;
            }
            selected_provider_count += 1;

            let page = match provider.search(&request).await {
                Ok(page) => page,
                Err(error) => {
                    eprintln!("Atlas catalog provider {} failed: {error}", descriptor.id);
                    last_error = Some(error);
                    continue;
                }
            };
            successful_provider_count += 1;
            combined.total += page.total;
            combined.facets.total += page.facets.total;
            merge_counts(&mut combined.facets.kind_counts, page.facets.kind_counts);
            merge_counts(
                &mut combined.facets.provider_counts,
                page.facets.provider_counts,
            );
            combined.items.extend(page.items);
            combined.next_cursor = combined.next_cursor.or(page.next_cursor);
        }

        if selected_provider_count > 0
            && successful_provider_count == 0
            && let Some(error) = last_error
        {
            return Err(error);
        }

        if let Some(limit) = request.limit {
            combined.items.truncate(limit);
        }
        self.cache_page(cache_key, combined.clone())?;
        Ok(combined)
    }

    fn get_cached(&self, cache_key: &str) -> CatalogResult<Option<CatalogSearchPage>> {
        let cache = self
            .cache
            .lock()
            .map_err(|_| CatalogError::StateUnavailable)?;
        Ok(cache.get(cache_key).and_then(|entry| {
            (entry.cached_at.elapsed() < SEARCH_CACHE_TTL).then(|| entry.page.clone())
        }))
    }

    fn cache_page(&self, cache_key: String, page: CatalogSearchPage) -> CatalogResult<()> {
        let mut cache = self
            .cache
            .lock()
            .map_err(|_| CatalogError::StateUnavailable)?;
        cache.retain(|_, entry| entry.cached_at.elapsed() < SEARCH_CACHE_TTL);
        if cache.len() >= SEARCH_CACHE_LIMIT {
            cache.clear();
        }
        cache.insert(
            cache_key,
            CachedSearch {
                cached_at: Instant::now(),
                page,
            },
        );
        Ok(())
    }

    fn get_cached_edition(
        &self,
        cache_key: &str,
    ) -> CatalogResult<Option<CatalogEditionCandidate>> {
        let cache = self
            .edition_cache
            .lock()
            .map_err(|_| CatalogError::StateUnavailable)?;
        Ok(cache.get(cache_key).and_then(|entry| {
            (entry.cached_at.elapsed() < EDITION_CACHE_TTL).then(|| entry.edition.clone())
        }))
    }

    fn cache_edition(
        &self,
        cache_key: String,
        edition: CatalogEditionCandidate,
    ) -> CatalogResult<()> {
        let mut cache = self
            .edition_cache
            .lock()
            .map_err(|_| CatalogError::StateUnavailable)?;
        cache.retain(|_, entry| entry.cached_at.elapsed() < EDITION_CACHE_TTL);
        if cache.len() >= EDITION_CACHE_LIMIT {
            cache.clear();
        }
        cache.insert(
            cache_key,
            CachedEdition {
                cached_at: Instant::now(),
                edition,
            },
        );
        Ok(())
    }

    fn get_cached_result(&self, cache_key: &str) -> CatalogResult<Option<CatalogSearchResult>> {
        let cache = self
            .result_cache
            .lock()
            .map_err(|_| CatalogError::StateUnavailable)?;
        Ok(cache.get(cache_key).and_then(|entry| {
            (entry.cached_at.elapsed() < RESULT_CACHE_TTL).then(|| entry.result.clone())
        }))
    }

    fn cache_result(&self, cache_key: String, result: CatalogSearchResult) -> CatalogResult<()> {
        let mut cache = self
            .result_cache
            .lock()
            .map_err(|_| CatalogError::StateUnavailable)?;
        cache.retain(|_, entry| entry.cached_at.elapsed() < RESULT_CACHE_TTL);
        if cache.len() >= RESULT_CACHE_LIMIT {
            cache.clear();
        }
        cache.insert(
            cache_key,
            CachedResult {
                cached_at: Instant::now(),
                result,
            },
        );
        Ok(())
    }
}

fn provider_is_selected(
    provider: &CatalogProviderDescriptor,
    request: &CatalogSearchRequest,
) -> bool {
    let selected_by_id = request
        .provider_ids
        .as_ref()
        .is_none_or(|ids| ids.iter().any(|id| id == &provider.id));
    let supports_kind = request.kinds.as_ref().is_none_or(|kinds| {
        kinds
            .iter()
            .any(|kind| provider.supported_kinds.contains(kind))
    });
    selected_by_id && supports_kind
}

fn merge_counts(target: &mut HashMap<String, usize>, source: HashMap<String, usize>) {
    for (key, count) in source {
        *target.entry(key).or_default() += count;
    }
}

#[cfg(test)]
impl CatalogService {
    pub(super) fn for_tests(providers: Vec<Arc<dyn CatalogProvider>>) -> Self {
        Self::with_providers(providers)
    }
}

#[cfg(test)]
mod tests {
    use std::sync::atomic::{AtomicUsize, Ordering};

    use async_trait::async_trait;

    use super::*;
    use crate::catalog::{
        error::CatalogResult,
        models::{CatalogSearchFacets, CatalogSearchPage},
        provider::CatalogProvider,
    };

    struct CountingProvider {
        calls: Arc<AtomicUsize>,
    }

    struct FailingProvider;

    #[async_trait]
    impl CatalogProvider for CountingProvider {
        fn descriptor(&self) -> CatalogProviderDescriptor {
            CatalogProviderDescriptor {
                id: "test-books".to_owned(),
                label: "Test Books".to_owned(),
                supported_kinds: vec!["book".to_owned()],
            }
        }

        async fn search(
            &self,
            _request: &CatalogSearchRequest,
        ) -> CatalogResult<CatalogSearchPage> {
            self.calls.fetch_add(1, Ordering::SeqCst);
            Ok(CatalogSearchPage {
                facets: CatalogSearchFacets {
                    total: 1,
                    ..Default::default()
                },
                total: 1,
                ..Default::default()
            })
        }
    }

    #[async_trait]
    impl CatalogProvider for FailingProvider {
        fn descriptor(&self) -> CatalogProviderDescriptor {
            CatalogProviderDescriptor {
                id: "unavailable-books".to_owned(),
                label: "Unavailable Books".to_owned(),
                supported_kinds: vec!["book".to_owned()],
            }
        }

        async fn search(
            &self,
            _request: &CatalogSearchRequest,
        ) -> CatalogResult<CatalogSearchPage> {
            Err(CatalogError::ProviderUnavailable(
                "unavailable-books".to_owned(),
            ))
        }
    }

    fn search_request(kind: &str) -> CatalogSearchRequest {
        CatalogSearchRequest {
            cursor: None,
            kinds: Some(vec![kind.to_owned()]),
            language: None,
            limit: Some(20),
            provider_ids: None,
            text: "Dune".to_owned(),
        }
    }

    #[tokio::test]
    async fn caches_identical_searches() {
        let calls = Arc::new(AtomicUsize::new(0));
        let service = CatalogService::for_tests(vec![Arc::new(CountingProvider {
            calls: Arc::clone(&calls),
        })]);

        service.search(search_request("book")).await.expect("first");
        service
            .search(search_request("book"))
            .await
            .expect("second");

        assert_eq!(calls.load(Ordering::SeqCst), 1);
    }

    #[tokio::test]
    async fn skips_providers_that_do_not_support_the_requested_kind() {
        let calls = Arc::new(AtomicUsize::new(0));
        let service = CatalogService::for_tests(vec![Arc::new(CountingProvider {
            calls: Arc::clone(&calls),
        })]);

        let page = service
            .search(search_request("game"))
            .await
            .expect("search");

        assert_eq!(page.total, 0);
        assert_eq!(calls.load(Ordering::SeqCst), 0);
    }

    #[tokio::test]
    async fn keeps_results_from_healthy_providers_when_one_source_is_down() {
        let calls = Arc::new(AtomicUsize::new(0));
        let service = CatalogService::for_tests(vec![
            Arc::new(CountingProvider {
                calls: Arc::clone(&calls),
            }),
            Arc::new(FailingProvider),
        ]);

        let page = service
            .search(search_request("book"))
            .await
            .expect("partial catalog result");

        assert_eq!(page.total, 1);
        assert_eq!(calls.load(Ordering::SeqCst), 1);
    }
}
