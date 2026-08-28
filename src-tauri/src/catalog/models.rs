use std::collections::HashMap;

use serde::{Deserialize, Serialize};

use crate::models::{EditionMetadata, ProviderReference, WorkContents, WorkDetail};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CatalogProviderDescriptor {
    pub id: String,
    pub label: String,
    pub supported_kinds: Vec<String>,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CatalogArtwork {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub placeholder_index: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub preview_url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub source_url: Option<String>,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CatalogEditionCandidate {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub artwork: Option<CatalogArtwork>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub contents: Option<WorkContents>,
    pub details: Vec<WorkDetail>,
    pub id: String,
    pub is_hydrated: bool,
    pub label: String,
    #[serde(default)]
    pub metadata: EditionMetadata,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub provider: Option<ProviderReference>,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CatalogSearchResult {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub artwork: Option<CatalogArtwork>,
    pub creator: String,
    pub description: String,
    pub details: Vec<WorkDetail>,
    pub editions: Vec<CatalogEditionCandidate>,
    pub genres: Vec<String>,
    pub key: String,
    pub kind: String,
    pub languages: Vec<String>,
    #[serde(default)]
    pub needs_hydration: bool,
    pub provider: ProviderReference,
    pub title: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub year: Option<i64>,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CatalogSearchRequest {
    pub cursor: Option<String>,
    pub kinds: Option<Vec<String>>,
    pub language: Option<String>,
    pub limit: Option<usize>,
    pub provider_ids: Option<Vec<String>>,
    pub text: String,
}

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CatalogSearchFacets {
    pub kind_counts: HashMap<String, usize>,
    pub provider_counts: HashMap<String, usize>,
    pub total: usize,
}

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CatalogSearchPage {
    pub facets: CatalogSearchFacets,
    pub items: Vec<CatalogSearchResult>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub next_cursor: Option<String>,
    pub total: usize,
}
