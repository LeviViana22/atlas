mod error;
mod models;
mod musicbrainz;
mod open_library;
mod provider;
mod service;

pub use error::CatalogError;
pub use models::{
    CatalogEditionCandidate, CatalogProviderDescriptor, CatalogSearchPage, CatalogSearchRequest,
    CatalogSearchResult,
};
pub use service::CatalogService;
