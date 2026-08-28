use chrono::{Duration, Utc};
use rusqlite::{OptionalExtension, params};

use super::{Database, artwork::*, support::*};
use crate::{
    artwork::{ArtworkAsset, ArtworkFiles},
    error::{RepositoryError, RepositoryResult},
    models::{
        ActivityEvent, AddLibraryEntryInput, BootstrapLibraryInput, EditLibraryRecordInput,
        LibraryWork, UpdateLibraryEntryInput, WorkContents,
    },
};

impl Database {
    pub fn initialize_library(&self, input: BootstrapLibraryInput) -> RepositoryResult<bool> {
        let mut connection = self.lock()?;
        let work_count: i64 =
            connection.query_row("SELECT COUNT(*) FROM works", [], |row| row.get(0))?;
        if work_count > 0 {
            return Ok(false);
        }

        let transaction = connection.transaction()?;
        for (index, work) in input.works.iter().enumerate() {
            let entry_id = work
                .entry_id
                .clone()
                .unwrap_or_else(|| format!("{}:entry", work.id));
            let edition_id = work
                .edition_id
                .clone()
                .unwrap_or_else(|| format!("{}:default", work.id));
            let edition_label = work
                .details
                .iter()
                .find(|detail| detail.label == "Edition")
                .map(|detail| detail.value.as_str())
                .unwrap_or("Default edition");
            let edition_metadata = work.edition_metadata.clone().unwrap_or_default();

            transaction.execute(
                r#"INSERT INTO works
                   (id, title, alternate_title, creator, media_kind, genres_json, release_year,
                    artwork_index, description)
                   VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)"#,
                params![
                    work.id,
                    work.title,
                    work.alternate_title,
                    work.creator,
                    work.kind,
                    serde_json::to_string(&work.genres)?,
                    work.year,
                    work.artwork_index,
                    work.description,
                ],
            )?;
            transaction.execute(
                r#"INSERT INTO editions
                   (id, work_id, label, details_json, title, subtitle, publishers_json,
                    release_date, identifiers_json, physical_format, page_count, languages_json,
                    labels_json, catalog_numbers_json, countries_json, release_status, track_count)
                   VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14,
                           ?15, ?16, ?17)"#,
                params![
                    edition_id,
                    work.id,
                    edition_label,
                    serde_json::to_string(&work.details)?,
                    edition_metadata.title,
                    edition_metadata.subtitle,
                    serde_json::to_string(&edition_metadata.publishers)?,
                    edition_metadata.release_date,
                    serde_json::to_string(&edition_metadata.identifiers)?,
                    edition_metadata.physical_format,
                    edition_metadata.page_count,
                    serde_json::to_string(&edition_metadata.languages)?,
                    serde_json::to_string(&edition_metadata.labels)?,
                    serde_json::to_string(&edition_metadata.catalog_numbers)?,
                    serde_json::to_string(&edition_metadata.countries)?,
                    edition_metadata.release_status,
                    edition_metadata.track_count,
                ],
            )?;
            transaction.execute(
                r#"INSERT INTO library_entries
                   (id, work_id, edition_id, favorite, last_activity, progress_json, rating, status,
                    sort_order)
                   VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)"#,
                params![
                    entry_id,
                    work.id,
                    edition_id,
                    i64::from(work.favorite),
                    work.last_activity,
                    encode_optional(&work.progress)?,
                    work.rating,
                    work.status,
                    index as i64,
                ],
            )?;

            if let Some(contents) = input.contents_by_id.get(&work.id) {
                transaction.execute(
                    r#"INSERT INTO work_contents (work_id, heading, summary, items_json)
                       VALUES (?1, ?2, ?3, ?4)"#,
                    params![
                        work.id,
                        contents.heading,
                        contents.summary,
                        serde_json::to_string(&contents.items)?,
                    ],
                )?;
            }

            let (event_type, label) = seed_activity_for(work);
            let occurred_at = (Utc::now()
                - Duration::days(seed_activity_day_offset(index))
                - Duration::hours(index as i64))
            .to_rfc3339();
            transaction.execute(
                r#"INSERT INTO activity_events (id, entry_id, label, occurred_at, event_type)
                   VALUES (?1, ?2, ?3, ?4, ?5)"#,
                params![
                    format!("seed-activity-{}", index + 1),
                    entry_id,
                    label,
                    occurred_at,
                    event_type,
                ],
            )?;
        }

        for (index, collection) in input.collections.iter().enumerate() {
            transaction.execute(
                r#"INSERT INTO collections
                   (id, name, description, created_at, updated_at, sort_order)
                   VALUES (?1, ?2, ?3, ?4, ?5, ?6)"#,
                params![
                    collection.id,
                    collection.name,
                    collection.description,
                    collection.created_at,
                    collection.updated_at,
                    index as i64,
                ],
            )?;
            for (position, entry_id) in collection.entry_ids.iter().enumerate() {
                if entry_exists(&transaction, entry_id)? {
                    transaction.execute(
                        r#"INSERT INTO collection_entries (collection_id, entry_id, position)
                           VALUES (?1, ?2, ?3)"#,
                        params![collection.id, entry_id, position as i64],
                    )?;
                }
            }
        }

        transaction.commit()?;
        Ok(true)
    }

    pub fn list_library_works(&self) -> RepositoryResult<Vec<LibraryWork>> {
        let connection = self.lock()?;
        let sql = format!("{LIBRARY_WORK_SELECT} ORDER BY le.sort_order, le.id");
        let mut statement = connection.prepare(&sql)?;
        let rows = statement
            .query_map([], RawLibraryWork::from_row)?
            .collect::<Result<Vec<_>, _>>()?;
        rows.into_iter()
            .map(|work| work.decode(&self.artwork_directory))
            .collect()
    }

    pub fn get_work_details(&self, work_id: &str) -> RepositoryResult<Option<LibraryWork>> {
        let connection = self.lock()?;
        get_work_details(&connection, work_id, &self.artwork_directory)
    }

    pub fn get_work_contents(&self, work_id: &str) -> RepositoryResult<Option<WorkContents>> {
        let connection = self.lock()?;
        let stored = connection
            .query_row(
                "SELECT heading, summary, items_json FROM work_contents WHERE work_id = ?1",
                [work_id],
                |row| {
                    Ok((
                        row.get::<_, String>(0)?,
                        row.get::<_, String>(1)?,
                        row.get::<_, String>(2)?,
                    ))
                },
            )
            .optional()?;
        stored
            .map(|(heading, summary, items_json)| {
                Ok(WorkContents {
                    heading,
                    summary,
                    items: serde_json::from_str(&items_json)?,
                })
            })
            .transpose()
    }

    pub fn list_activity(&self) -> RepositoryResult<Vec<ActivityEvent>> {
        let connection = self.lock()?;
        let mut statement = connection.prepare(
            r#"SELECT id, entry_id, label, occurred_at, event_type
               FROM activity_events ORDER BY occurred_at DESC, id DESC"#,
        )?;
        let events = statement
            .query_map([], |row| {
                Ok(ActivityEvent {
                    id: row.get(0)?,
                    entry_id: row.get(1)?,
                    label: row.get(2)?,
                    occurred_at: row.get(3)?,
                    event_type: row.get(4)?,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(events)
    }

    #[cfg(test)]
    pub fn add_library_entry(&self, input: AddLibraryEntryInput) -> RepositoryResult<LibraryWork> {
        self.add_library_entry_with_artwork(input, None, None)
    }

    pub fn add_library_entry_with_artwork(
        &self,
        input: AddLibraryEntryInput,
        provider_artwork_asset: Option<ArtworkAsset>,
        manual_artwork_asset: Option<ArtworkAsset>,
    ) -> RepositoryResult<LibraryWork> {
        validate_library_input(&input)?;
        let mut connection = self.lock()?;
        let duplicate: Option<String> = connection
            .query_row(
                r#"SELECT title FROM works
                   WHERE lower(trim(creator)) = lower(trim(?3))
                     AND (
                       lower(trim(title)) = lower(trim(?1))
                       OR lower(trim(COALESCE(alternate_title, ''))) = lower(trim(?1))
                       OR (?2 IS NOT NULL AND lower(trim(title)) = lower(trim(?2)))
                       OR (?2 IS NOT NULL
                           AND lower(trim(COALESCE(alternate_title, ''))) = lower(trim(?2)))
                     )
                   LIMIT 1"#,
                params![input.title, input.alternate_title, input.creator],
                |row| row.get(0),
            )
            .optional()?;
        if let Some(title) = duplicate {
            return Err(RepositoryError::Validation(format!(
                "{title} is already in your library."
            )));
        }

        let transaction = connection.transaction()?;
        let work_id = create_unique_id(
            &transaction,
            "works",
            input.suggested_id.as_deref().unwrap_or(&input.title),
        )?;
        let entry_id = format!("{work_id}:entry");
        let edition_id = input
            .edition
            .as_ref()
            .map(|_| format!("{work_id}:edition-1"));
        if let Some(asset) = &provider_artwork_asset {
            insert_asset(&transaction, asset)?;
        }
        if let Some(asset) = &manual_artwork_asset {
            insert_asset(&transaction, asset)?;
        }
        transaction.execute("UPDATE library_entries SET sort_order = sort_order + 1", [])?;
        transaction.execute(
            r#"INSERT INTO works
               (id, title, alternate_title, creator, media_kind, genres_json, release_year,
                artwork_index, artwork_source_url, provider_artwork_asset_id,
                manual_artwork_asset_id, description)
               VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)"#,
            params![
                work_id,
                input.title.trim(),
                input
                    .alternate_title
                    .as_deref()
                    .map(str::trim)
                    .filter(|value| !value.is_empty()),
                input.creator.trim(),
                input.kind,
                serde_json::to_string(&input.genres)?,
                input.year,
                input.artwork_index.unwrap_or(-1),
                input.artwork_source_url,
                provider_artwork_asset.as_ref().map(|asset| &asset.id),
                manual_artwork_asset.as_ref().map(|asset| &asset.id),
                input
                    .description
                    .as_deref()
                    .map(str::trim)
                    .filter(|value| !value.is_empty())
                    .unwrap_or("No description added yet."),
            ],
        )?;

        if let (Some(edition), Some(edition_id)) = (&input.edition, &edition_id) {
            transaction.execute(
                r#"INSERT INTO editions
                   (id, work_id, label, details_json, provider_id, external_id, title, subtitle,
                    publishers_json, release_date, identifiers_json, physical_format, page_count,
                    languages_json, labels_json, catalog_numbers_json, countries_json,
                    release_status, track_count)
                   VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14,
                           ?15, ?16, ?17, ?18, ?19)"#,
                params![
                    edition_id,
                    work_id,
                    edition.label,
                    serde_json::to_string(&edition.details)?,
                    edition.provider.as_ref().map(|value| &value.provider_id),
                    edition.provider.as_ref().map(|value| &value.external_id),
                    edition.metadata.title,
                    edition.metadata.subtitle,
                    serde_json::to_string(&edition.metadata.publishers)?,
                    edition.metadata.release_date,
                    serde_json::to_string(&edition.metadata.identifiers)?,
                    edition.metadata.physical_format,
                    edition.metadata.page_count,
                    serde_json::to_string(&edition.metadata.languages)?,
                    serde_json::to_string(&edition.metadata.labels)?,
                    serde_json::to_string(&edition.metadata.catalog_numbers)?,
                    serde_json::to_string(&edition.metadata.countries)?,
                    edition.metadata.release_status,
                    edition.metadata.track_count,
                ],
            )?;
        }

        if let Some(contents) = &input.contents {
            transaction.execute(
                r#"INSERT INTO work_contents (work_id, heading, summary, items_json)
                   VALUES (?1, ?2, ?3, ?4)"#,
                params![
                    work_id,
                    contents.heading,
                    contents.summary,
                    serde_json::to_string(&contents.items)?,
                ],
            )?;
        }

        transaction.execute(
            r#"INSERT INTO library_entries
               (id, work_id, edition_id, favorite, last_activity, progress_json, rating, status,
                sort_order)
               VALUES (?1, ?2, ?3, 0, 'Added just now', ?4, ?5, ?6, 0)"#,
            params![
                entry_id,
                work_id,
                edition_id,
                encode_optional(&input.progress)?,
                input.rating,
                input.status,
            ],
        )?;
        insert_activity(&transaction, &entry_id, "added", "Added to library")?;
        transaction.commit()?;

        get_work_details(&connection, &work_id, &self.artwork_directory)?.ok_or_else(|| {
            RepositoryError::Validation("The new library entry could not be loaded.".into())
        })
    }

    pub fn delete_library_entry(&self, work_id: &str) -> RepositoryResult<Vec<ArtworkFiles>> {
        let mut connection = self.lock()?;
        let transaction = connection.transaction()?;
        let deleted = transaction.execute("DELETE FROM works WHERE id = ?1", [work_id])?;
        if deleted == 0 {
            return Err(RepositoryError::Validation(
                "Library entry not found.".into(),
            ));
        }
        let unused = remove_unreferenced_assets(&transaction)?;
        transaction.commit()?;
        Ok(unused)
    }

    pub fn update_library_entry(
        &self,
        work_id: &str,
        patch: UpdateLibraryEntryInput,
    ) -> RepositoryResult<LibraryWork> {
        let mut connection = self.lock()?;
        let current = get_work_details(&connection, work_id, &self.artwork_directory)?
            .ok_or_else(|| RepositoryError::Validation("Library entry not found.".into()))?;
        let transaction = connection.transaction()?;
        update_personal_record(&transaction, &current, patch)?;
        transaction.commit()?;

        get_work_details(&connection, work_id, &self.artwork_directory)?.ok_or_else(|| {
            RepositoryError::Validation("The updated library entry could not be loaded.".into())
        })
    }

    pub fn edit_library_record(
        &self,
        work_id: &str,
        input: EditLibraryRecordInput,
    ) -> RepositoryResult<LibraryWork> {
        validate_work_metadata(&input.metadata)?;
        let mut connection = self.lock()?;
        let current = get_work_details(&connection, work_id, &self.artwork_directory)?
            .ok_or_else(|| RepositoryError::Validation("Library entry not found.".into()))?;
        let duplicate: Option<String> = connection
            .query_row(
                r#"SELECT title FROM works
                   WHERE id <> ?1
                     AND lower(trim(title)) = lower(trim(?2))
                     AND lower(trim(creator)) = lower(trim(?3))
                   LIMIT 1"#,
                params![work_id, input.metadata.title, input.metadata.creator],
                |row| row.get(0),
            )
            .optional()?;
        if let Some(title) = duplicate {
            return Err(RepositoryError::Validation(format!(
                "{title} is already in your library."
            )));
        }

        let transaction = connection.transaction()?;
        let timestamp = Utc::now().to_rfc3339();
        let genres = input
            .metadata
            .genres
            .iter()
            .map(|genre| genre.trim())
            .filter(|genre| !genre.is_empty())
            .collect::<Vec<_>>();
        transaction.execute(
            r#"UPDATE works
               SET title = ?1, alternate_title = ?2, creator = ?3, media_kind = ?4,
                   genres_json = ?5, release_year = ?6, description = ?7,
                   metadata_edited_at = ?8
               WHERE id = ?9"#,
            params![
                input.metadata.title.trim(),
                input
                    .metadata
                    .alternate_title
                    .as_deref()
                    .map(str::trim)
                    .filter(|value| !value.is_empty()),
                input.metadata.creator.trim(),
                input.metadata.kind,
                serde_json::to_string(&genres)?,
                input.metadata.year,
                input.metadata.description.trim(),
                timestamp,
                work_id,
            ],
        )?;

        if let Some(edition) = input.metadata.edition {
            let details = edition
                .details
                .into_iter()
                .map(|detail| crate::models::WorkDetail {
                    label: detail.label.trim().to_owned(),
                    value: detail.value.trim().to_owned(),
                })
                .collect::<Vec<_>>();
            let metadata = edition.metadata;
            if let Some(edition_id) = current.edition_id.as_deref() {
                transaction.execute(
                    r#"UPDATE editions
                       SET label = ?1, details_json = ?2, title = ?3, subtitle = ?4,
                           publishers_json = ?5, release_date = ?6, identifiers_json = ?7,
                           physical_format = ?8, page_count = ?9, languages_json = ?10,
                           labels_json = ?11, catalog_numbers_json = ?12,
                           countries_json = ?13, release_status = ?14, track_count = ?15,
                           metadata_edited_at = ?16
                       WHERE id = ?17"#,
                    params![
                        edition.label.trim(),
                        serde_json::to_string(&details)?,
                        metadata.title,
                        metadata.subtitle,
                        serde_json::to_string(&metadata.publishers)?,
                        metadata.release_date,
                        serde_json::to_string(&metadata.identifiers)?,
                        metadata.physical_format,
                        metadata.page_count,
                        serde_json::to_string(&metadata.languages)?,
                        serde_json::to_string(&metadata.labels)?,
                        serde_json::to_string(&metadata.catalog_numbers)?,
                        serde_json::to_string(&metadata.countries)?,
                        metadata.release_status,
                        metadata.track_count,
                        timestamp,
                        edition_id,
                    ],
                )?;
            } else {
                let edition_id = format!("{work_id}:manual-edition");
                transaction.execute(
                    r#"INSERT INTO editions
                       (id, work_id, label, details_json, title, subtitle, publishers_json,
                        release_date, identifiers_json, physical_format, page_count,
                        languages_json, labels_json, catalog_numbers_json, countries_json,
                        release_status, track_count, metadata_edited_at)
                       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13,
                               ?14, ?15, ?16, ?17, ?18)"#,
                    params![
                        edition_id,
                        work_id,
                        edition.label.trim(),
                        serde_json::to_string(&details)?,
                        metadata.title,
                        metadata.subtitle,
                        serde_json::to_string(&metadata.publishers)?,
                        metadata.release_date,
                        serde_json::to_string(&metadata.identifiers)?,
                        metadata.physical_format,
                        metadata.page_count,
                        serde_json::to_string(&metadata.languages)?,
                        serde_json::to_string(&metadata.labels)?,
                        serde_json::to_string(&metadata.catalog_numbers)?,
                        serde_json::to_string(&metadata.countries)?,
                        metadata.release_status,
                        metadata.track_count,
                        timestamp,
                    ],
                )?;
                transaction.execute(
                    "UPDATE library_entries SET edition_id = ?1 WHERE work_id = ?2",
                    params![edition_id, work_id],
                )?;
            }
        }

        update_personal_record(&transaction, &current, input.personal)?;
        transaction.commit()?;

        get_work_details(&connection, work_id, &self.artwork_directory)?.ok_or_else(|| {
            RepositoryError::Validation("The updated library record could not be loaded.".into())
        })
    }
}

fn update_personal_record(
    transaction: &rusqlite::Transaction<'_>,
    current: &LibraryWork,
    patch: UpdateLibraryEntryInput,
) -> RepositoryResult<()> {
    let entry_id = current
        .entry_id
        .as_deref()
        .ok_or_else(|| RepositoryError::Validation("Library entry not found.".into()))?;
    let favorite = patch.favorite.unwrap_or(current.favorite);
    let was_completed = current.status == "completed";
    let status = patch.status.unwrap_or_else(|| current.status.clone());
    validate_status(&status)?;
    let rating = if patch.clear_rating {
        None
    } else {
        patch.rating.or(current.rating)
    };
    validate_rating(rating)?;
    let mut progress = if patch.clear_progress {
        None
    } else {
        patch.progress.or_else(|| current.progress.clone())
    };

    let (event_type, event_label, last_activity) = if status == "completed" && !was_completed {
        if let Some(value) = progress.as_mut() {
            value.current = value.total;
        }
        ("completed", "Completed", "Completed just now")
    } else if patch.favorite == Some(true) && !current.favorite {
        (
            "favorited",
            "Added to favorites",
            "Added to favorites just now",
        )
    } else if patch.favorite == Some(false) && current.favorite {
        (
            "unfavorited",
            "Removed from favorites",
            "Removed from favorites just now",
        )
    } else {
        ("updated", "Updated library entry", "Updated just now")
    };

    transaction.execute("UPDATE library_entries SET sort_order = sort_order + 1", [])?;
    transaction.execute(
        r#"UPDATE library_entries
           SET favorite = ?1, last_activity = ?2, progress_json = ?3, rating = ?4,
               status = ?5, sort_order = 0
           WHERE id = ?6"#,
        params![
            i64::from(favorite),
            last_activity,
            encode_optional(&progress)?,
            rating,
            status,
            entry_id,
        ],
    )?;
    insert_activity(transaction, entry_id, event_type, event_label)
}
