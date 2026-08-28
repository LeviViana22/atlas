use serde::Deserialize;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub(super) struct ReleaseGroupSearchResponse {
    pub count: usize,
    pub offset: usize,
    #[serde(default)]
    pub release_groups: Vec<ReleaseGroup>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub(super) struct ReleaseGroup {
    pub id: String,
    pub title: String,
    pub first_release_date: Option<String>,
    pub primary_type: Option<String>,
    #[serde(default)]
    pub secondary_types: Vec<String>,
    #[serde(default)]
    pub artist_credit: Vec<ArtistCredit>,
    #[serde(default)]
    pub genres: Vec<Genre>,
    #[serde(default)]
    pub releases: Vec<Release>,
}

#[derive(Debug, Clone, Deserialize)]
pub(super) struct ArtistCredit {
    pub name: String,
    #[serde(default)]
    pub joinphrase: String,
}

#[derive(Debug, Clone, Deserialize)]
pub(super) struct Genre {
    pub name: String,
}

#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub(super) struct CoverArtArchive {
    #[serde(default)]
    pub front: bool,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub(super) struct Release {
    pub id: String,
    pub title: String,
    pub disambiguation: Option<String>,
    pub packaging: Option<String>,
    pub status: Option<String>,
    pub date: Option<String>,
    pub country: Option<String>,
    pub barcode: Option<String>,
    #[serde(default)]
    pub artist_credit: Vec<ArtistCredit>,
    #[serde(default)]
    pub cover_art_archive: CoverArtArchive,
    #[serde(default)]
    pub label_info: Vec<LabelInfo>,
    #[serde(default)]
    pub media: Vec<Medium>,
    pub text_representation: Option<TextRepresentation>,
    pub release_group: Option<ReleaseGroupReference>,
}

#[derive(Debug, Clone, Deserialize)]
pub(super) struct ReleaseGroupReference {
    pub id: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub(super) struct LabelInfo {
    pub catalog_number: Option<String>,
    pub label: Option<Label>,
}

#[derive(Debug, Clone, Deserialize)]
pub(super) struct Label {
    pub name: String,
}

#[derive(Debug, Clone, Deserialize)]
pub(super) struct TextRepresentation {
    pub language: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub(super) struct Medium {
    pub position: Option<i64>,
    pub format: Option<String>,
    pub track_count: Option<i64>,
    #[serde(default)]
    pub tracks: Vec<Track>,
}

#[derive(Debug, Clone, Deserialize)]
pub(super) struct Track {
    pub id: String,
    pub number: Option<String>,
    pub position: Option<i64>,
    pub title: String,
    pub length: Option<i64>,
    pub recording: Option<Recording>,
}

#[derive(Debug, Clone, Deserialize)]
pub(super) struct Recording {
    pub id: String,
    pub title: String,
    pub length: Option<i64>,
}
