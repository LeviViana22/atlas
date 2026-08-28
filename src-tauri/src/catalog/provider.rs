use async_trait::async_trait;

use super::{
    error::CatalogResult,
    models::{
        CatalogEditionCandidate, CatalogProviderDescriptor, CatalogSearchPage,
        CatalogSearchRequest, CatalogSearchResult,
    },
};

#[async_trait]
pub trait CatalogProvider: Send + Sync {
    fn descriptor(&self) -> CatalogProviderDescriptor;
    async fn hydrate_result(
        &self,
        result: &CatalogSearchResult,
    ) -> CatalogResult<CatalogSearchResult> {
        Ok(result.clone())
    }
    async fn hydrate_edition(
        &self,
        edition: &CatalogEditionCandidate,
    ) -> CatalogResult<CatalogEditionCandidate> {
        Ok(edition.clone())
    }
    async fn search(&self, request: &CatalogSearchRequest) -> CatalogResult<CatalogSearchPage>;
}
