use thiserror::Error;

#[derive(Debug, Error)]
pub enum CatalogError {
    #[error("catalog reference is invalid: {0}")]
    InvalidReference(String),
    #[error("metadata provider is unavailable: {0}")]
    ProviderUnavailable(String),
    #[error("{0} is temporarily unavailable. Try again shortly.")]
    TemporarilyUnavailable(String),
    #[error("The catalog request failed. Check your connection and try again.")]
    Request(#[from] reqwest::Error),
    #[error("catalog data could not be encoded: {0}")]
    Serialization(#[from] serde_json::Error),
    #[error("catalog state is unavailable")]
    StateUnavailable,
}

pub type CatalogResult<T> = Result<T, CatalogError>;
