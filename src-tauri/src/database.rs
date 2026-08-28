use std::{collections::HashSet, path::Path, sync::Mutex};

use chrono::{Duration, Utc};
use rusqlite::{Connection, OptionalExtension, Transaction, params};

use crate::{
    error::{RepositoryError, RepositoryResult},
    models::{
        ActivityEvent, AddCollectionInput, AddLibraryEntryInput, BootstrapLibraryInput, Collection,
        LibraryWork, UpdateCollectionInput, UpdateLibraryEntryInput, WorkContents,
    },
};

const INITIAL_MIGRATION: &str = include_str!("../migrations/0001_initial.sql");

const LIBRARY_WORK_SELECT: &str = r#"
    SELECT
      w.id, w.title, w.alternate_title, w.creator, w.media_kind, w.genres_json,
      w.release_year, w.artwork_index, w.description,
      e.details_json, e.id,
      le.id, le.favorite, le.last_activity, le.progress_json, le.rating, le.status
    FROM works w
    JOIN library_entries le ON le.work_id = w.id
    LEFT JOIN editions e ON e.id = le.edition_id
"#;

#[derive(Debug)]
struct RawLibraryWork {
    id: String,
    title: String,
    alternate_title: Option<String>,
    creator: String,
    kind: String,
    genres_json: String,
    year: Option<i64>,
    artwork_index: i64,
    description: String,
    details_json: Option<String>,
    edition_id: Option<String>,
    entry_id: String,
    favorite: bool,
    last_activity: String,
    progress_json: Option<String>,
    rating: Option<f64>,
    status: String,
}

impl RawLibraryWork {
    fn from_row(row: &rusqlite::Row<'_>) -> rusqlite::Result<Self> {
        Ok(Self {
            id: row.get(0)?,
            title: row.get(1)?,
            alternate_title: row.get(2)?,
            creator: row.get(3)?,
            kind: row.get(4)?,
            genres_json: row.get(5)?,
            year: row.get(6)?,
            artwork_index: row.get(7)?,
            description: row.get(8)?,
            details_json: row.get(9)?,
            edition_id: row.get(10)?,
            entry_id: row.get(11)?,
            favorite: row.get::<_, i64>(12)? != 0,
            last_activity: row.get(13)?,
            progress_json: row.get(14)?,
            rating: row.get(15)?,
            status: row.get(16)?,
        })
    }

    fn decode(self) -> RepositoryResult<LibraryWork> {
        Ok(LibraryWork {
            id: self.id,
            title: self.title,
            alternate_title: self.alternate_title,
            creator: self.creator,
            kind: self.kind,
            genres: serde_json::from_str(&self.genres_json)?,
            year: self.year,
            artwork_index: self.artwork_index,
            description: self.description,
            details: match self.details_json {
                Some(value) => serde_json::from_str(&value)?,
                None => Vec::new(),
            },
            edition_id: self.edition_id,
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

pub struct Database {
    connection: Mutex<Connection>,
}

impl Database {
    pub fn open(path: &Path) -> RepositoryResult<Self> {
        let mut connection = Connection::open(path)?;
        connection.execute_batch(
            "PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;",
        )?;

        let version: i64 = connection.query_row("PRAGMA user_version", [], |row| row.get(0))?;
        if version < 1 {
            let transaction = connection.transaction()?;
            transaction.execute_batch(INITIAL_MIGRATION)?;
            transaction.pragma_update(None, "user_version", 1)?;
            transaction.commit()?;
        }

        Ok(Self {
            connection: Mutex::new(connection),
        })
    }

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
                r#"INSERT INTO editions (id, work_id, label, details_json)
                   VALUES (?1, ?2, ?3, ?4)"#,
                params![
                    edition_id,
                    work.id,
                    edition_label,
                    serde_json::to_string(&work.details)?,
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
        rows.into_iter().map(RawLibraryWork::decode).collect()
    }

    pub fn get_work_details(&self, work_id: &str) -> RepositoryResult<Option<LibraryWork>> {
        let connection = self.lock()?;
        get_work_details(&connection, work_id)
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

    pub fn add_library_entry(&self, input: AddLibraryEntryInput) -> RepositoryResult<LibraryWork> {
        validate_library_input(&input)?;
        let mut connection = self.lock()?;
        let duplicate: Option<String> = connection
            .query_row(
                r#"SELECT title FROM works
                   WHERE lower(trim(title)) = lower(trim(?1))
                     AND lower(trim(creator)) = lower(trim(?2))
                   LIMIT 1"#,
                params![input.title, input.creator],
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
        let work_count: i64 =
            transaction.query_row("SELECT COUNT(*) FROM works", [], |row| row.get(0))?;

        transaction.execute("UPDATE library_entries SET sort_order = sort_order + 1", [])?;
        transaction.execute(
            r#"INSERT INTO works
               (id, title, creator, media_kind, genres_json, release_year, artwork_index, description)
               VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)"#,
            params![
                work_id,
                input.title.trim(),
                input.creator.trim(),
                input.kind,
                serde_json::to_string(&input.genres)?,
                input.year,
                input.artwork_index.unwrap_or(work_count % 8),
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
                   (id, work_id, label, details_json, provider_id, external_id)
                   VALUES (?1, ?2, ?3, ?4, ?5, ?6)"#,
                params![
                    edition_id,
                    work_id,
                    edition.label,
                    serde_json::to_string(&edition.details)?,
                    edition.provider.as_ref().map(|value| &value.provider_id),
                    edition.provider.as_ref().map(|value| &value.external_id),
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

        get_work_details(&connection, &work_id)?.ok_or_else(|| {
            RepositoryError::Validation("The new library entry could not be loaded.".into())
        })
    }

    pub fn delete_library_entry(&self, work_id: &str) -> RepositoryResult<()> {
        let connection = self.lock()?;
        let deleted = connection.execute("DELETE FROM works WHERE id = ?1", [work_id])?;
        if deleted == 0 {
            return Err(RepositoryError::Validation(
                "Library entry not found.".into(),
            ));
        }
        Ok(())
    }

    pub fn update_library_entry(
        &self,
        work_id: &str,
        patch: UpdateLibraryEntryInput,
    ) -> RepositoryResult<LibraryWork> {
        let mut connection = self.lock()?;
        let current = get_work_details(&connection, work_id)?
            .ok_or_else(|| RepositoryError::Validation("Library entry not found.".into()))?;
        let entry_id = current
            .entry_id
            .clone()
            .ok_or_else(|| RepositoryError::Validation("Library entry not found.".into()))?;
        let favorite = patch.favorite.unwrap_or(current.favorite);
        let was_completed = current.status == "completed";
        let status = patch.status.unwrap_or(current.status);
        validate_status(&status)?;
        let rating = patch.rating.or(current.rating);
        validate_rating(rating)?;
        let mut progress = patch.progress.or(current.progress);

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

        let transaction = connection.transaction()?;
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
        insert_activity(&transaction, &entry_id, event_type, event_label)?;
        transaction.commit()?;

        get_work_details(&connection, work_id)?.ok_or_else(|| {
            RepositoryError::Validation("The updated library entry could not be loaded.".into())
        })
    }

    pub fn list_collections(&self) -> RepositoryResult<Vec<Collection>> {
        let connection = self.lock()?;
        let mut statement = connection.prepare(
            r#"SELECT id, name, description, created_at, updated_at
               FROM collections ORDER BY sort_order, id"#,
        )?;
        let rows = statement
            .query_map([], |row| {
                Ok((
                    row.get::<_, String>(0)?,
                    row.get::<_, String>(1)?,
                    row.get::<_, String>(2)?,
                    row.get::<_, String>(3)?,
                    row.get::<_, String>(4)?,
                ))
            })?
            .collect::<Result<Vec<_>, _>>()?;
        rows.into_iter()
            .map(|(id, name, description, created_at, updated_at)| {
                let entry_ids = collection_entry_ids(&connection, &id)?;
                Ok(Collection {
                    id,
                    name,
                    description,
                    entry_ids,
                    created_at,
                    updated_at,
                })
            })
            .collect()
    }

    pub fn get_collection(&self, collection_id: &str) -> RepositoryResult<Option<Collection>> {
        let connection = self.lock()?;
        get_collection(&connection, collection_id)
    }

    pub fn add_collection(&self, input: AddCollectionInput) -> RepositoryResult<Collection> {
        let name = input.name.trim();
        if name.is_empty() {
            return Err(RepositoryError::Validation(
                "Collection name is required.".into(),
            ));
        }

        let mut connection = self.lock()?;
        let duplicate: Option<String> = connection
            .query_row(
                "SELECT name FROM collections WHERE name = ?1 COLLATE NOCASE LIMIT 1",
                [name],
                |row| row.get(0),
            )
            .optional()?;
        if let Some(existing_name) = duplicate {
            return Err(RepositoryError::Validation(format!(
                "{existing_name} already exists."
            )));
        }

        let transaction = connection.transaction()?;
        let collection_id = create_unique_id(&transaction, "collections", name)?;
        let timestamp = Utc::now().to_rfc3339();
        transaction.execute("UPDATE collections SET sort_order = sort_order + 1", [])?;
        transaction.execute(
            r#"INSERT INTO collections
               (id, name, description, created_at, updated_at, sort_order)
               VALUES (?1, ?2, ?3, ?4, ?4, 0)"#,
            params![
                collection_id,
                name,
                input.description.as_deref().unwrap_or("").trim(),
                timestamp,
            ],
        )?;

        let mut seen = HashSet::new();
        for entry_id in input.entry_ids {
            if seen.insert(entry_id.clone()) && entry_exists(&transaction, &entry_id)? {
                transaction.execute(
                    r#"INSERT INTO collection_entries (collection_id, entry_id, position)
                       VALUES (?1, ?2, ?3)"#,
                    params![collection_id, entry_id, seen.len() as i64 - 1],
                )?;
            }
        }
        transaction.commit()?;

        get_collection(&connection, &collection_id)?.ok_or_else(|| {
            RepositoryError::Validation("The new collection could not be loaded.".into())
        })
    }

    pub fn update_collection(
        &self,
        collection_id: &str,
        patch: UpdateCollectionInput,
    ) -> RepositoryResult<Collection> {
        let mut connection = self.lock()?;
        let current = get_collection(&connection, collection_id)?
            .ok_or_else(|| RepositoryError::Validation("Collection not found.".into()))?;
        let name = patch
            .name
            .as_deref()
            .map(str::trim)
            .filter(|value| !value.is_empty())
            .unwrap_or(&current.name)
            .to_string();
        let duplicate: Option<String> = connection
            .query_row(
                r#"SELECT name FROM collections
                   WHERE name = ?1 COLLATE NOCASE AND id != ?2 LIMIT 1"#,
                params![name, collection_id],
                |row| row.get(0),
            )
            .optional()?;
        if let Some(existing_name) = duplicate {
            return Err(RepositoryError::Validation(format!(
                "{existing_name} already exists."
            )));
        }

        let description = patch
            .description
            .as_deref()
            .map(str::trim)
            .unwrap_or(&current.description)
            .to_string();
        let timestamp = Utc::now().to_rfc3339();
        let transaction = connection.transaction()?;
        transaction.execute(
            r#"UPDATE collections SET name = ?1, description = ?2, updated_at = ?3
               WHERE id = ?4"#,
            params![name, description, timestamp, collection_id],
        )?;

        if let Some(entry_ids) = patch.entry_ids {
            transaction.execute(
                "DELETE FROM collection_entries WHERE collection_id = ?1",
                [collection_id],
            )?;
            let mut seen = HashSet::new();
            for entry_id in entry_ids {
                if seen.insert(entry_id.clone()) && entry_exists(&transaction, &entry_id)? {
                    transaction.execute(
                        r#"INSERT INTO collection_entries (collection_id, entry_id, position)
                           VALUES (?1, ?2, ?3)"#,
                        params![collection_id, entry_id, seen.len() as i64 - 1],
                    )?;
                }
            }
        }
        transaction.commit()?;

        get_collection(&connection, collection_id)?.ok_or_else(|| {
            RepositoryError::Validation("The updated collection could not be loaded.".into())
        })
    }

    pub fn delete_collection(&self, collection_id: &str) -> RepositoryResult<()> {
        let connection = self.lock()?;
        let deleted =
            connection.execute("DELETE FROM collections WHERE id = ?1", [collection_id])?;
        if deleted == 0 {
            return Err(RepositoryError::Validation("Collection not found.".into()));
        }
        Ok(())
    }

    #[cfg(test)]
    pub fn open_in_memory() -> RepositoryResult<Self> {
        let mut connection = Connection::open_in_memory()?;
        connection.execute_batch("PRAGMA foreign_keys = ON;")?;
        let transaction = connection.transaction()?;
        transaction.execute_batch(INITIAL_MIGRATION)?;
        transaction.pragma_update(None, "user_version", 1)?;
        transaction.commit()?;
        Ok(Self {
            connection: Mutex::new(connection),
        })
    }

    fn lock(&self) -> RepositoryResult<std::sync::MutexGuard<'_, Connection>> {
        self.connection
            .lock()
            .map_err(|_| RepositoryError::StateUnavailable)
    }
}

fn get_work_details(
    connection: &Connection,
    work_id: &str,
) -> RepositoryResult<Option<LibraryWork>> {
    let sql = format!("{LIBRARY_WORK_SELECT} WHERE w.id = ?1");
    let raw = connection
        .query_row(&sql, [work_id], RawLibraryWork::from_row)
        .optional()?;
    raw.map(RawLibraryWork::decode).transpose()
}

fn get_collection(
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

fn collection_entry_ids(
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

fn encode_optional<T: serde::Serialize>(value: &Option<T>) -> RepositoryResult<Option<String>> {
    value
        .as_ref()
        .map(serde_json::to_string)
        .transpose()
        .map_err(RepositoryError::from)
}

fn insert_activity(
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

fn entry_exists(connection: &Connection, entry_id: &str) -> RepositoryResult<bool> {
    Ok(connection.query_row(
        "SELECT EXISTS(SELECT 1 FROM library_entries WHERE id = ?1)",
        [entry_id],
        |row| row.get(0),
    )?)
}

fn create_unique_id(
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

fn validate_library_input(input: &AddLibraryEntryInput) -> RepositoryResult<()> {
    if input.title.trim().is_empty() {
        return Err(RepositoryError::Validation("Title is required.".into()));
    }
    if input.creator.trim().is_empty() {
        return Err(RepositoryError::Validation("Creator is required.".into()));
    }
    if !matches!(
        input.kind.as_str(),
        "album" | "book" | "game" | "manga" | "movie" | "series"
    ) {
        return Err(RepositoryError::Validation(
            "Unsupported media type.".into(),
        ));
    }
    validate_status(&input.status)?;
    validate_rating(input.rating)
}

fn validate_status(status: &str) -> RepositoryResult<()> {
    if matches!(status, "completed" | "in-progress" | "planned") {
        Ok(())
    } else {
        Err(RepositoryError::Validation(
            "Unsupported library status.".into(),
        ))
    }
}

fn validate_rating(rating: Option<f64>) -> RepositoryResult<()> {
    if rating.is_some_and(|value| !(0.0..=10.0).contains(&value)) {
        Err(RepositoryError::Validation(
            "Ratings must be between 0 and 10.".into(),
        ))
    } else {
        Ok(())
    }
}

fn seed_activity_for(work: &LibraryWork) -> (&'static str, &'static str) {
    match work.status.as_str() {
        "completed" => ("completed", "Completed"),
        "in-progress" => ("progress", "Made progress"),
        _ => ("added", "Added to library"),
    }
}

fn seed_activity_day_offset(index: usize) -> i64 {
    [3, 1, 0, 6, 1, 92, 150, 14]
        .get(index)
        .copied()
        .unwrap_or(index as i64 * 3)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::{WorkDetail, WorkProgress};

    fn entry_input(title: &str) -> AddLibraryEntryInput {
        AddLibraryEntryInput {
            artwork_index: Some(0),
            creator: "Test Creator".into(),
            description: Some("A persisted work.".into()),
            edition: Some(crate::models::EditionInput {
                details: vec![WorkDetail {
                    label: "Pages".into(),
                    value: "240".into(),
                }],
                label: "Hardcover".into(),
                provider: None,
            }),
            genres: vec!["Essays".into()],
            kind: "book".into(),
            progress: Some(WorkProgress {
                current: 20.0,
                total: 240.0,
                unit: "pages".into(),
            }),
            rating: Some(9.0),
            status: "in-progress".into(),
            suggested_id: None,
            title: title.into(),
            year: Some(2026),
        }
    }

    #[test]
    fn persists_library_updates_and_activity() {
        let database = Database::open_in_memory().expect("database");
        let created = database
            .add_library_entry(entry_input("A Test Book"))
            .expect("create entry");
        assert_eq!(created.id, "a-test-book");

        let updated = database
            .update_library_entry(
                &created.id,
                UpdateLibraryEntryInput {
                    favorite: Some(true),
                    progress: None,
                    rating: None,
                    status: Some("completed".into()),
                },
            )
            .expect("update entry");
        assert_eq!(updated.status, "completed");
        assert_eq!(updated.progress.expect("progress").current, 240.0);
        assert_eq!(database.list_activity().expect("activity").len(), 2);
    }

    #[test]
    fn persists_collection_membership_in_order() {
        let database = Database::open_in_memory().expect("database");
        let first = database
            .add_library_entry(entry_input("First"))
            .expect("first entry");
        let second = database
            .add_library_entry(entry_input("Second"))
            .expect("second entry");
        let collection = database
            .add_collection(AddCollectionInput {
                description: Some("Two works".into()),
                entry_ids: vec![
                    second.entry_id.expect("second id"),
                    first.entry_id.expect("first id"),
                ],
                name: "Test shelf".into(),
            })
            .expect("collection");
        assert_eq!(collection.entry_ids.len(), 2);
        assert!(
            database
                .get_collection(&collection.id)
                .expect("get collection")
                .is_some()
        );
    }

    #[test]
    fn updates_and_deletes_collections_without_deleting_library_entries() {
        let database = Database::open_in_memory().expect("database");
        let created = database
            .add_library_entry(entry_input("Collection Work"))
            .expect("entry");
        let collection = database
            .add_collection(AddCollectionInput {
                description: Some("Initial".into()),
                entry_ids: vec![created.entry_id.clone().expect("entry id")],
                name: "Original shelf".into(),
            })
            .expect("collection");

        let updated = database
            .update_collection(
                &collection.id,
                UpdateCollectionInput {
                    description: Some("Updated".into()),
                    entry_ids: Some(vec![]),
                    name: Some("Renamed shelf".into()),
                },
            )
            .expect("update collection");
        assert_eq!(updated.name, "Renamed shelf");
        assert_eq!(updated.description, "Updated");
        assert!(updated.entry_ids.is_empty());

        database
            .delete_collection(&collection.id)
            .expect("delete collection");
        assert!(
            database
                .get_collection(&collection.id)
                .expect("collection lookup")
                .is_none()
        );
        assert!(
            database
                .get_work_details(&created.id)
                .expect("work lookup")
                .is_some()
        );
    }

    #[test]
    fn deleting_a_work_cascades_its_personal_data() {
        let database = Database::open_in_memory().expect("database");
        let created = database
            .add_library_entry(entry_input("Disposable Work"))
            .expect("entry");
        let entry_id = created.entry_id.clone().expect("entry id");
        let collection = database
            .add_collection(AddCollectionInput {
                description: None,
                entry_ids: vec![entry_id.clone()],
                name: "Temporary shelf".into(),
            })
            .expect("collection");

        database
            .delete_library_entry(&created.id)
            .expect("delete entry");

        assert!(
            database
                .get_work_details(&created.id)
                .expect("work lookup")
                .is_none()
        );
        assert!(
            database
                .get_collection(&collection.id)
                .expect("collection lookup")
                .expect("collection")
                .entry_ids
                .is_empty()
        );
        assert!(
            database
                .list_activity()
                .expect("activity")
                .iter()
                .all(|event| event.entry_id != entry_id)
        );
    }

    #[test]
    fn keeps_library_data_after_reopening_the_database_file() {
        let directory = tempfile::tempdir().expect("temporary directory");
        let path = directory.path().join("atlas.sqlite3");

        {
            let database = Database::open(&path).expect("open database");
            database
                .add_library_entry(entry_input("Persistent Book"))
                .expect("create entry");
        }

        let reopened = Database::open(&path).expect("reopen database");
        let works = reopened.list_library_works().expect("list works");
        assert_eq!(works.len(), 1);
        assert_eq!(works[0].title, "Persistent Book");
        assert_eq!(reopened.list_activity().expect("activity").len(), 1);
    }
}
