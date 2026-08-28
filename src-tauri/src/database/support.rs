use std::path::Path;

use chrono::Utc;
use rusqlite::{Connection, OptionalExtension, Transaction, params};

use crate::{
    error::{RepositoryError, RepositoryResult},
    models::{
        AddLibraryEntryInput, Collection, EditionMetadata, LibraryWork, UpdateWorkMetadataInput,
    },
};

pub(super) const LIBRARY_WORK_SELECT: &str = r#"
    SELECT
      w.id, w.title, w.alternate_title, w.creator, w.media_kind, w.genres_json,
      w.release_year, w.artwork_index, w.artwork_file, w.artwork_source_url, w.description,
      manual_asset.card_file, manual_asset.detail_file,
      provider_asset.card_file, provider_asset.detail_file,
      e.details_json, e.label, e.id, e.provider_id, e.external_id,
      e.title, e.subtitle, e.publishers_json, e.release_date, e.identifiers_json,
      e.physical_format, e.page_count, e.languages_json, e.labels_json,
      e.catalog_numbers_json, e.countries_json, e.release_status, e.track_count,
      le.id, le.favorite, le.last_activity, le.progress_json, le.rating, le.status
    FROM works w
    JOIN library_entries le ON le.work_id = w.id
    LEFT JOIN editions e ON e.id = le.edition_id
    LEFT JOIN artwork_assets manual_asset ON manual_asset.id = w.manual_artwork_asset_id
    LEFT JOIN artwork_assets provider_asset ON provider_asset.id = w.provider_artwork_asset_id
"#;

#[derive(Debug)]
pub(super) struct RawLibraryWork {
    id: String,
    title: String,
    alternate_title: Option<String>,
    creator: String,
    kind: String,
    genres_json: String,
    year: Option<i64>,
    artwork_index: i64,
    artwork_file: Option<String>,
    artwork_source_url: Option<String>,
    description: String,
    manual_card_file: Option<String>,
    manual_detail_file: Option<String>,
    provider_card_file: Option<String>,
    provider_detail_file: Option<String>,
    details_json: Option<String>,
    edition_label: Option<String>,
    edition_id: Option<String>,
    edition_provider_id: Option<String>,
    edition_external_id: Option<String>,
    edition_title: Option<String>,
    edition_subtitle: Option<String>,
    edition_publishers_json: Option<String>,
    edition_release_date: Option<String>,
    edition_identifiers_json: Option<String>,
    edition_physical_format: Option<String>,
    edition_page_count: Option<i64>,
    edition_languages_json: Option<String>,
    edition_labels_json: Option<String>,
    edition_catalog_numbers_json: Option<String>,
    edition_countries_json: Option<String>,
    edition_release_status: Option<String>,
    edition_track_count: Option<i64>,
    entry_id: String,
    favorite: bool,
    last_activity: String,
    progress_json: Option<String>,
    rating: Option<f64>,
    status: String,
}

impl RawLibraryWork {
    pub(super) fn from_row(row: &rusqlite::Row<'_>) -> rusqlite::Result<Self> {
        Ok(Self {
            id: row.get(0)?,
            title: row.get(1)?,
            alternate_title: row.get(2)?,
            creator: row.get(3)?,
            kind: row.get(4)?,
            genres_json: row.get(5)?,
            year: row.get(6)?,
            artwork_index: row.get(7)?,
            artwork_file: row.get(8)?,
            artwork_source_url: row.get(9)?,
            description: row.get(10)?,
            manual_card_file: row.get(11)?,
            manual_detail_file: row.get(12)?,
            provider_card_file: row.get(13)?,
            provider_detail_file: row.get(14)?,
            details_json: row.get(15)?,
            edition_label: row.get(16)?,
            edition_id: row.get(17)?,
            edition_provider_id: row.get(18)?,
            edition_external_id: row.get(19)?,
            edition_title: row.get(20)?,
            edition_subtitle: row.get(21)?,
            edition_publishers_json: row.get(22)?,
            edition_release_date: row.get(23)?,
            edition_identifiers_json: row.get(24)?,
            edition_physical_format: row.get(25)?,
            edition_page_count: row.get(26)?,
            edition_languages_json: row.get(27)?,
            edition_labels_json: row.get(28)?,
            edition_catalog_numbers_json: row.get(29)?,
            edition_countries_json: row.get(30)?,
            edition_release_status: row.get(31)?,
            edition_track_count: row.get(32)?,
            entry_id: row.get(33)?,
            favorite: row.get::<_, i64>(34)? != 0,
            last_activity: row.get(35)?,
            progress_json: row.get(36)?,
            rating: row.get(37)?,
            status: row.get(38)?,
        })
    }

    pub(super) fn decode(self, artwork_directory: &Path) -> RepositoryResult<LibraryWork> {
        let selected_card_file = self
            .manual_card_file
            .as_ref()
            .or(self.provider_card_file.as_ref())
            .or(self.artwork_file.as_ref());
        let selected_detail_file = self
            .manual_detail_file
            .as_ref()
            .or(self.provider_detail_file.as_ref())
            .or(self.artwork_file.as_ref());
        let artwork_card_path =
            selected_card_file.map(|filename| absolute_artwork_path(artwork_directory, filename));
        let artwork_path =
            selected_detail_file.map(|filename| absolute_artwork_path(artwork_directory, filename));
        let provider_artwork_url = match (
            self.edition_provider_id.as_deref(),
            self.edition_external_id.as_deref(),
        ) {
            (Some("open-library"), Some(external_id)) => Some(format!(
                "https://covers.openlibrary.org/b/olid/{external_id}-L.jpg?default=false"
            )),
            _ => None,
        };
        let artwork_url = self.artwork_source_url.or(provider_artwork_url);
        let artwork_origin = if self.manual_detail_file.is_some() {
            "manual"
        } else if self.provider_detail_file.is_some()
            || self.artwork_file.is_some()
            || artwork_url.is_some()
        {
            "provider"
        } else {
            "none"
        };
        let provider_artwork_available = self.provider_detail_file.is_some()
            || self.artwork_file.is_some()
            || artwork_url.is_some();
        Ok(LibraryWork {
            id: self.id,
            title: self.title,
            alternate_title: self.alternate_title,
            creator: self.creator,
            kind: self.kind,
            genres: serde_json::from_str(&self.genres_json)?,
            year: self.year,
            artwork_index: self.artwork_index,
            artwork_card_path,
            artwork_path,
            artwork_url,
            artwork_origin: artwork_origin.into(),
            provider_artwork_available,
            description: self.description,
            details: match self.details_json {
                Some(value) => serde_json::from_str(&value)?,
                None => Vec::new(),
            },
            edition_label: self.edition_label,
            edition_id: self.edition_id,
            edition_metadata: self
                .edition_identifiers_json
                .map(|identifiers_json| -> RepositoryResult<EditionMetadata> {
                    Ok(EditionMetadata {
                        catalog_numbers: serde_json::from_str(
                            self.edition_catalog_numbers_json.as_deref().unwrap_or("[]"),
                        )?,
                        countries: serde_json::from_str(
                            self.edition_countries_json.as_deref().unwrap_or("[]"),
                        )?,
                        identifiers: serde_json::from_str(&identifiers_json)?,
                        labels: serde_json::from_str(
                            self.edition_labels_json.as_deref().unwrap_or("[]"),
                        )?,
                        languages: serde_json::from_str(
                            self.edition_languages_json.as_deref().unwrap_or("[]"),
                        )?,
                        page_count: self.edition_page_count,
                        physical_format: self.edition_physical_format,
                        publishers: serde_json::from_str(
                            self.edition_publishers_json.as_deref().unwrap_or("[]"),
                        )?,
                        release_date: self.edition_release_date,
                        release_status: self.edition_release_status,
                        subtitle: self.edition_subtitle,
                        title: self.edition_title,
                        track_count: self.edition_track_count,
                    })
                })
                .transpose()?,
            entry_id: Some(self.entry_id),
            favorite: self.favorite,
            last_activity: self.last_activity,
            progress: match self.progress_json {
                Some(value) => Some(serde_json::from_str(&value)?),
                None => None,
            },
            rating: self.rating,
            status: self.status,
        })
    }
}

fn absolute_artwork_path(directory: &Path, filename: &str) -> String {
    directory.join(filename).to_string_lossy().into_owned()
}

pub(super) fn get_work_details(
    connection: &Connection,
    work_id: &str,
    artwork_directory: &Path,
) -> RepositoryResult<Option<LibraryWork>> {
    let sql = format!("{LIBRARY_WORK_SELECT} WHERE w.id = ?1");
    let raw = connection
        .query_row(&sql, [work_id], RawLibraryWork::from_row)
        .optional()?;
    raw.map(|work| work.decode(artwork_directory)).transpose()
}

pub(super) fn get_collection(
    connection: &Connection,
    collection_id: &str,
) -> RepositoryResult<Option<Collection>> {
    let stored = connection
        .query_row(
            r#"SELECT id, name, description, created_at, updated_at
               FROM collections WHERE id = ?1"#,
            [collection_id],
            |row| {
                Ok((
                    row.get::<_, String>(0)?,
                    row.get::<_, String>(1)?,
                    row.get::<_, String>(2)?,
                    row.get::<_, String>(3)?,
                    row.get::<_, String>(4)?,
                ))
            },
        )
        .optional()?;
    stored
        .map(|(id, name, description, created_at, updated_at)| {
            Ok(Collection {
                entry_ids: collection_entry_ids(connection, &id)?,
                id,
                name,
                description,
                created_at,
                updated_at,
            })
        })
        .transpose()
}

pub(super) fn collection_entry_ids(
    connection: &Connection,
    collection_id: &str,
) -> RepositoryResult<Vec<String>> {
    let mut statement = connection.prepare(
        r#"SELECT entry_id FROM collection_entries
           WHERE collection_id = ?1 ORDER BY position"#,
    )?;
    let entry_ids = statement
        .query_map([collection_id], |row| row.get(0))?
        .collect::<Result<Vec<_>, _>>()?;
    Ok(entry_ids)
}

pub(super) fn encode_optional<T: serde::Serialize>(
    value: &Option<T>,
) -> RepositoryResult<Option<String>> {
    value
        .as_ref()
        .map(serde_json::to_string)
        .transpose()
        .map_err(RepositoryError::from)
}

pub(super) fn insert_activity(
    transaction: &Transaction<'_>,
    entry_id: &str,
    event_type: &str,
    label: &str,
) -> RepositoryResult<()> {
    let timestamp = Utc::now();
    transaction.execute(
        r#"INSERT INTO activity_events (id, entry_id, label, occurred_at, event_type)
           VALUES (?1, ?2, ?3, ?4, ?5)"#,
        params![
            format!("activity-{entry_id}-{}", timestamp.timestamp_micros()),
            entry_id,
            label,
            timestamp.to_rfc3339(),
            event_type,
        ],
    )?;
    Ok(())
}

pub(super) fn entry_exists(connection: &Connection, entry_id: &str) -> RepositoryResult<bool> {
    Ok(connection.query_row(
        "SELECT EXISTS(SELECT 1 FROM library_entries WHERE id = ?1)",
        [entry_id],
        |row| row.get(0),
    )?)
}

pub(super) fn create_unique_id(
    connection: &Connection,
    table: &str,
    source: &str,
) -> RepositoryResult<String> {
    let base = slugify(source);
    let mut candidate = base.clone();
    let mut suffix = 2;
    let query = format!("SELECT EXISTS(SELECT 1 FROM {table} WHERE id = ?1)");
    while connection.query_row(&query, [&candidate], |row| row.get::<_, bool>(0))? {
        candidate = format!("{base}-{suffix}");
        suffix += 1;
    }
    Ok(candidate)
}

fn slugify(value: &str) -> String {
    let mut slug = String::new();
    let mut needs_separator = false;
    for character in value.chars() {
        if character.is_ascii_alphanumeric() {
            if needs_separator && !slug.is_empty() {
                slug.push('-');
            }
            slug.push(character.to_ascii_lowercase());
            needs_separator = false;
        } else {
            needs_separator = true;
        }
    }
    if slug.is_empty() {
        "untitled".into()
    } else {
        slug
    }
}

pub(super) fn validate_library_input(input: &AddLibraryEntryInput) -> RepositoryResult<()> {
    if input.title.trim().is_empty() {
        return Err(RepositoryError::Validation("Title is required.".into()));
    }
    if input.creator.trim().is_empty() {
        return Err(RepositoryError::Validation("Creator is required.".into()));
    }
    if !matches!(
        input.kind.as_str(),
        "album" | "anime" | "book" | "game" | "manga" | "movie" | "series"
    ) {
        return Err(RepositoryError::Validation(
            "Unsupported media type.".into(),
        ));
    }
    if input.year.is_some_and(|year| !(0..=9999).contains(&year)) {
        return Err(RepositoryError::Validation(
            "Release year must be between 0 and 9999.".into(),
        ));
    }
    if let Some(edition) = &input.edition {
        validate_edition(&edition.label, &edition.details, &edition.metadata)?;
    }
    validate_status(&input.status)?;
    validate_rating(input.rating)
}

pub(super) fn validate_work_metadata(input: &UpdateWorkMetadataInput) -> RepositoryResult<()> {
    if input.title.trim().is_empty() {
        return Err(RepositoryError::Validation("Title is required.".into()));
    }
    if input.creator.trim().is_empty() {
        return Err(RepositoryError::Validation("Creator is required.".into()));
    }
    if !matches!(
        input.kind.as_str(),
        "album" | "anime" | "book" | "game" | "manga" | "movie" | "series"
    ) {
        return Err(RepositoryError::Validation(
            "Unsupported media type.".into(),
        ));
    }
    if input.year.is_some_and(|year| !(0..=9999).contains(&year)) {
        return Err(RepositoryError::Validation(
            "Release year must be between 0 and 9999.".into(),
        ));
    }
    if let Some(edition) = &input.edition {
        validate_edition(&edition.label, &edition.details, &edition.metadata)?;
    }
    Ok(())
}

fn validate_edition(
    label: &str,
    details: &[crate::models::WorkDetail],
    metadata: &EditionMetadata,
) -> RepositoryResult<()> {
    if label.trim().is_empty() {
        return Err(RepositoryError::Validation(
            "Edition label is required.".into(),
        ));
    }
    if details
        .iter()
        .any(|detail| detail.label.trim().is_empty() || detail.value.trim().is_empty())
    {
        return Err(RepositoryError::Validation(
            "Edition detail labels and values are required.".into(),
        ));
    }
    if metadata.page_count.is_some_and(|pages| pages <= 0) {
        return Err(RepositoryError::Validation(
            "Page count must be positive.".into(),
        ));
    }
    Ok(())
}

pub(super) fn validate_status(status: &str) -> RepositoryResult<()> {
    if matches!(status, "completed" | "in-progress" | "planned") {
        Ok(())
    } else {
        Err(RepositoryError::Validation(
            "Unsupported library status.".into(),
        ))
    }
}

pub(super) fn validate_rating(rating: Option<f64>) -> RepositoryResult<()> {
    if rating.is_some_and(|value| !(0.0..=10.0).contains(&value)) {
        Err(RepositoryError::Validation(
            "Ratings must be between 0 and 10.".into(),
        ))
    } else {
        Ok(())
    }
}

pub(super) fn seed_activity_for(work: &LibraryWork) -> (&'static str, &'static str) {
    match work.status.as_str() {
        "completed" => ("completed", "Completed"),
        "in-progress" => ("progress", "Made progress"),
        _ => ("added", "Added to library"),
    }
}

pub(super) fn seed_activity_day_offset(index: usize) -> i64 {
    [3, 1, 0, 6, 1, 92, 150, 14]
        .get(index)
        .copied()
        .unwrap_or(index as i64 * 3)
}
