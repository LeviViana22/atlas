use serde::Serialize;
use thiserror::Error;

use crate::{artwork::ArtworkError, catalog::CatalogError};

#[derive(Debug, Error)]
pub enum RepositoryError {
    #[error("database operation failed: {0}")]
    Database(#[from] rusqlite::Error),
    #[error("stored data could not be decoded: {0}")]
    Serialization(#[from] serde_json::Error),
    #[error("database state is unavailable")]
    StateUnavailable,
    #[error("database migration failed: {0}")]
    Migration(String),
    #[error("{0}")]
    Validation(String),
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CommandError {
    pub code: &'static str,
    pub message: String,
}

impl From<RepositoryError> for CommandError {
    fn from(error: RepositoryError) -> Self {
        let code = match &error {
            RepositoryError::Validation(_) => "validation",
            RepositoryError::Database(_)
            | RepositoryError::Migration(_)
            | RepositoryError::Serialization(_)
            | RepositoryError::StateUnavailable => "storage",
        };
        Self {
            code,
            message: error.to_string(),
        }
    }
}

impl From<CatalogError> for CommandError {
    fn from(error: CatalogError) -> Self {
        let code = match &error {
            CatalogError::Request(_) | CatalogError::TemporarilyUnavailable(_) => "catalog-network",
            CatalogError::Serialization(_) => "catalog-data",
            CatalogError::InvalidReference(_)
            | CatalogError::ProviderUnavailable(_)
            | CatalogError::StateUnavailable => "catalog",
        };
        Self {
            code,
            message: error.to_string(),
        }
    }
}

impl From<ArtworkError> for CommandError {
    fn from(error: ArtworkError) -> Self {
        Self {
            code: "artwork",
            message: error.to_string(),
        }
    }
}

pub type RepositoryResult<T> = Result<T, RepositoryError>;
