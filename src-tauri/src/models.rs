use std::collections::HashMap;

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkProgress {
    pub current: f64,
    pub total: f64,
    pub unit: String,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkDetail {
    pub label: String,
    pub value: String,
}

#[derive(Debug, Clone, Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EditionMetadata {
    #[serde(default)]
    pub catalog_numbers: Vec<String>,
    #[serde(default)]
    pub countries: Vec<String>,
    #[serde(default)]
    pub identifiers: HashMap<String, Vec<String>>,
    #[serde(default)]
    pub labels: Vec<String>,
    #[serde(default)]
    pub languages: Vec<String>,
    pub page_count: Option<i64>,
    pub physical_format: Option<String>,
    #[serde(default)]
    pub publishers: Vec<String>,
    pub release_date: Option<String>,
    pub release_status: Option<String>,
    pub subtitle: Option<String>,
    pub title: Option<String>,
    pub track_count: Option<i64>,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProviderReference {
    pub provider_id: String,
    pub external_id: String,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EditionInput {
    #[serde(default)]
    pub details: Vec<WorkDetail>,
    pub label: String,
    #[serde(default)]
    pub metadata: EditionMetadata,
    pub provider: Option<ProviderReference>,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AddLibraryEntryInput {
    pub alternate_title: Option<String>,
    pub artwork_index: Option<i64>,
    pub artwork_source_path: Option<String>,
    pub artwork_source_url: Option<String>,
    pub contents: Option<WorkContents>,
    pub creator: String,
    pub description: Option<String>,
    pub edition: Option<EditionInput>,
    #[serde(default)]
    pub genres: Vec<String>,
    pub kind: String,
    pub progress: Option<WorkProgress>,
    pub rating: Option<f64>,
    pub status: String,
    pub suggested_id: Option<String>,
    pub title: String,
    pub year: Option<i64>,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateLibraryEntryInput {
    #[serde(default)]
    pub clear_progress: bool,
    #[serde(default)]
    pub clear_rating: bool,
    pub favorite: Option<bool>,
    pub progress: Option<WorkProgress>,
    pub rating: Option<f64>,
    pub status: Option<String>,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateEditionMetadataInput {
    #[serde(default)]
    pub details: Vec<WorkDetail>,
    pub label: String,
    #[serde(default)]
    pub metadata: EditionMetadata,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateWorkMetadataInput {
    pub alternate_title: Option<String>,
    pub creator: String,
    pub description: String,
    pub edition: Option<UpdateEditionMetadataInput>,
    #[serde(default)]
    pub genres: Vec<String>,
    pub kind: String,
    pub title: String,
    pub year: Option<i64>,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EditLibraryRecordInput {
    pub metadata: UpdateWorkMetadataInput,
    pub personal: UpdateLibraryEntryInput,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LibraryWork {
    pub id: String,
    pub title: String,
    pub alternate_title: Option<String>,
    pub creator: String,
    pub kind: String,
    #[serde(default)]
    pub genres: Vec<String>,
    pub year: Option<i64>,
    pub artwork_index: i64,
    pub artwork_card_path: Option<String>,
    pub artwork_path: Option<String>,
    pub artwork_url: Option<String>,
    #[serde(default)]
    pub artwork_origin: String,
    #[serde(default)]
    pub provider_artwork_available: bool,
    pub description: String,
    #[serde(default)]
    pub details: Vec<WorkDetail>,
    pub edition_label: Option<String>,
    pub edition_id: Option<String>,
    pub edition_metadata: Option<EditionMetadata>,
    pub entry_id: Option<String>,
    #[serde(default)]
    pub favorite: bool,
    pub last_activity: String,
    pub progress: Option<WorkProgress>,
    pub rating: Option<f64>,
    pub status: String,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ActivityEvent {
    pub id: String,
    pub entry_id: String,
    pub label: String,
    pub occurred_at: String,
    #[serde(rename = "type")]
    pub event_type: String,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkContentItem {
    pub id: String,
    pub index: String,
    pub title: String,
    pub length: Option<String>,
    pub state: String,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkContents {
    pub heading: String,
    pub summary: String,
    #[serde(default)]
    pub items: Vec<WorkContentItem>,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Collection {
    pub id: String,
    pub name: String,
    pub description: String,
    #[serde(default)]
    pub entry_ids: Vec<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AddCollectionInput {
    pub description: Option<String>,
    #[serde(default)]
    pub entry_ids: Vec<String>,
    pub name: String,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateCollectionInput {
    pub description: Option<String>,
    pub entry_ids: Option<Vec<String>>,
    pub name: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BootstrapLibraryInput {
    #[serde(default)]
    pub works: Vec<LibraryWork>,
    #[serde(default)]
    pub contents_by_id: HashMap<String, WorkContents>,
    #[serde(default)]
    pub collections: Vec<Collection>,
}
