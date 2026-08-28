use chrono::Utc;
use rusqlite::{OptionalExtension, Transaction, params};

use super::{Database, support::get_work_details};
use crate::{
    artwork::{ArtworkAsset, ArtworkFiles},
    error::{RepositoryError, RepositoryResult},
    models::LibraryWork,
};

impl Database {
    pub fn list_managed_artwork_files(&self) -> RepositoryResult<Vec<String>> {
        let connection = self.lock()?;
        let mut statement = connection.prepare(
            "SELECT card_file FROM artwork_assets UNION SELECT detail_file FROM artwork_assets",
        )?;
        let files = statement
            .query_map([], |row| row.get(0))?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(files)
    }

    pub fn list_legacy_artwork_files(&self) -> RepositoryResult<Vec<(String, String)>> {
        let connection = self.lock()?;
        let mut statement = connection.prepare(
            r#"SELECT id, artwork_file FROM works
               WHERE artwork_file IS NOT NULL AND provider_artwork_asset_id IS NULL"#,
        )?;
        let rows = statement
            .query_map([], |row| Ok((row.get(0)?, row.get(1)?)))?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(rows)
    }

    pub fn list_missing_provider_artwork_sources(&self) -> RepositoryResult<Vec<(String, String)>> {
        let connection = self.lock()?;
        let mut statement = connection.prepare(
            r#"SELECT w.id,
                      COALESCE(
                        w.artwork_source_url,
                        'https://covers.openlibrary.org/b/olid/' || e.external_id || '-L.jpg?default=false'
                      )
               FROM works w
               JOIN library_entries le ON le.work_id = w.id
               LEFT JOIN editions e ON e.id = le.edition_id
               WHERE w.provider_artwork_asset_id IS NULL
                 AND (
                   w.artwork_source_url IS NOT NULL
                   OR (e.provider_id = 'open-library' AND e.external_id IS NOT NULL)
                 )"#,
        )?;
        let sources = statement
            .query_map([], |row| Ok((row.get(0)?, row.get(1)?)))?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(sources)
    }

    pub fn attach_provider_artwork(
        &self,
        work_id: &str,
        asset: &ArtworkAsset,
    ) -> RepositoryResult<bool> {
        let mut connection = self.lock()?;
        let transaction = connection.transaction()?;
        insert_asset(&transaction, asset)?;
        let updated = transaction.execute(
            r#"UPDATE works SET provider_artwork_asset_id = ?1
               WHERE id = ?2 AND provider_artwork_asset_id IS NULL"#,
            params![asset.id, work_id],
        )?;
        transaction.commit()?;
        Ok(updated > 0)
    }

    pub fn adopt_legacy_provider_artwork(
        &self,
        work_id: &str,
        asset: &ArtworkAsset,
    ) -> RepositoryResult<Option<String>> {
        let mut connection = self.lock()?;
        let transaction = connection.transaction()?;
        let filename = transaction
            .query_row(
                r#"SELECT artwork_file FROM works
                   WHERE id = ?1 AND artwork_file IS NOT NULL AND provider_artwork_asset_id IS NULL"#,
                [work_id],
                |row| row.get::<_, String>(0),
            )
            .optional()?;
        let Some(filename) = filename else {
            return Ok(None);
        };
        insert_asset(&transaction, asset)?;
        transaction.execute(
            r#"UPDATE works
               SET provider_artwork_asset_id = ?1, artwork_file = NULL
               WHERE id = ?2"#,
            params![asset.id, work_id],
        )?;
        transaction.commit()?;
        Ok(Some(filename))
    }

    pub fn replace_work_artwork(
        &self,
        work_id: &str,
        asset: &ArtworkAsset,
    ) -> RepositoryResult<(LibraryWork, Vec<ArtworkFiles>)> {
        let mut connection = self.lock()?;
        let transaction = connection.transaction()?;
        ensure_work_exists(&transaction, work_id)?;
        insert_asset(&transaction, asset)?;
        transaction.execute(
            "UPDATE works SET manual_artwork_asset_id = ?1 WHERE id = ?2",
            params![asset.id, work_id],
        )?;
        let unused = remove_unreferenced_assets(&transaction)?;
        transaction.commit()?;

        let work = get_work_details(&connection, work_id, &self.artwork_directory)?
            .ok_or_else(|| RepositoryError::Validation("Library entry not found.".into()))?;
        Ok((work, unused))
    }

    pub fn restore_provider_artwork(
        &self,
        work_id: &str,
    ) -> RepositoryResult<(LibraryWork, Vec<ArtworkFiles>)> {
        let mut connection = self.lock()?;
        let transaction = connection.transaction()?;
        ensure_work_exists(&transaction, work_id)?;
        transaction.execute(
            "UPDATE works SET manual_artwork_asset_id = NULL WHERE id = ?1",
            [work_id],
        )?;
        let unused = remove_unreferenced_assets(&transaction)?;
        transaction.commit()?;

        let work = get_work_details(&connection, work_id, &self.artwork_directory)?
            .ok_or_else(|| RepositoryError::Validation("Library entry not found.".into()))?;
        Ok((work, unused))
    }
}

pub(super) fn insert_asset(
    transaction: &Transaction<'_>,
    asset: &ArtworkAsset,
) -> RepositoryResult<()> {
    transaction.execute(
        r#"INSERT INTO artwork_assets
           (id, card_file, detail_file, width, height, card_bytes, detail_bytes, created_at)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
           ON CONFLICT(id) DO NOTHING"#,
        params![
            asset.id,
            asset.card_file,
            asset.detail_file,
            asset.width,
            asset.height,
            asset.card_bytes,
            asset.detail_bytes,
            Utc::now().to_rfc3339(),
        ],
    )?;
    Ok(())
}

pub(super) fn remove_unreferenced_assets(
    transaction: &Transaction<'_>,
) -> RepositoryResult<Vec<ArtworkFiles>> {
    let mut statement = transaction.prepare(
        r#"SELECT id, card_file, detail_file
           FROM artwork_assets asset
           WHERE NOT EXISTS (
             SELECT 1 FROM works
             WHERE provider_artwork_asset_id = asset.id OR manual_artwork_asset_id = asset.id
           )"#,
    )?;
    let unused = statement
        .query_map([], |row| {
            Ok((
                row.get::<_, String>(0)?,
                ArtworkFiles {
                    card_file: row.get(1)?,
                    detail_file: row.get(2)?,
                },
            ))
        })?
        .collect::<Result<Vec<_>, _>>()?;
    drop(statement);

    for (id, _) in &unused {
        transaction.execute("DELETE FROM artwork_assets WHERE id = ?1", [id])?;
    }
    Ok(unused.into_iter().map(|(_, files)| files).collect())
}

fn ensure_work_exists(transaction: &Transaction<'_>, work_id: &str) -> RepositoryResult<()> {
    let exists: bool = transaction.query_row(
        "SELECT EXISTS(SELECT 1 FROM works WHERE id = ?1)",
        [work_id],
        |row| row.get(0),
    )?;
    if exists {
        Ok(())
    } else {
        Err(RepositoryError::Validation(
            "Library entry not found.".into(),
        ))
    }
}
