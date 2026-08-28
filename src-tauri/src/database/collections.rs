use std::collections::HashSet;

use chrono::Utc;
use rusqlite::{OptionalExtension, params};

use super::{Database, support::*};
use crate::{
    error::{RepositoryError, RepositoryResult},
    models::{AddCollectionInput, Collection, UpdateCollectionInput},
};

impl Database {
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
}
