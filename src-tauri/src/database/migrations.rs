use rusqlite::Connection;

use crate::error::RepositoryResult;

const MIGRATIONS: &[(i64, &str)] = &[
    (1, include_str!("../../migrations/0001_initial.sql")),
    (2, include_str!("../../migrations/0002_artwork_files.sql")),
    (3, include_str!("../../migrations/0003_artwork_assets.sql")),
    (
        4,
        include_str!("../../migrations/0004_metadata_overrides.sql"),
    ),
    (
        5,
        include_str!("../../migrations/0005_edition_metadata.sql"),
    ),
    (6, include_str!("../../migrations/0006_album_metadata.sql")),
    (
        7,
        include_str!("../../migrations/0007_anime_media_kind.sql"),
    ),
];

pub(super) fn apply(connection: &mut Connection) -> RepositoryResult<()> {
    apply_through(connection, i64::MAX)
}

fn apply_through(connection: &mut Connection, target_version: i64) -> RepositoryResult<()> {
    let current_version: i64 = connection.query_row("PRAGMA user_version", [], |row| row.get(0))?;

    for (version, sql) in MIGRATIONS {
        if *version <= current_version || *version > target_version {
            continue;
        }

        if *version == 7 {
            apply_with_foreign_keys_disabled(connection, *version, sql)?;
        } else {
            apply_migration(connection, *version, sql)?;
        }
    }

    Ok(())
}

fn apply_migration(connection: &mut Connection, version: i64, sql: &str) -> RepositoryResult<()> {
    let transaction = connection.transaction()?;
    transaction.execute_batch(sql)?;
    transaction.pragma_update(None, "user_version", version)?;
    transaction.commit()?;
    Ok(())
}

fn apply_with_foreign_keys_disabled(
    connection: &mut Connection,
    version: i64,
    sql: &str,
) -> RepositoryResult<()> {
    let foreign_keys_enabled: bool =
        connection.query_row("PRAGMA foreign_keys", [], |row| row.get(0))?;
    connection.pragma_update(None, "foreign_keys", false)?;

    let migration_result = (|| {
        let transaction = connection.transaction()?;
        transaction.execute_batch(sql)?;
        let has_foreign_key_violation = {
            let mut statement = transaction.prepare("PRAGMA foreign_key_check")?;
            statement.exists([])?
        };
        if has_foreign_key_violation {
            return Err(crate::error::RepositoryError::Migration(
                "foreign-key validation failed while adding Anime support".into(),
            ));
        }
        transaction.pragma_update(None, "user_version", version)?;
        transaction.commit()?;
        Ok(())
    })();

    let restore_result = connection
        .pragma_update(None, "foreign_keys", foreign_keys_enabled)
        .map_err(crate::error::RepositoryError::from);
    migration_result?;
    restore_result?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn anime_migration_preserves_existing_relations() {
        let mut connection = Connection::open_in_memory().expect("database");
        connection
            .execute_batch("PRAGMA foreign_keys = ON;")
            .expect("foreign keys");
        apply_through(&mut connection, 6).expect("legacy migrations");
        connection
            .execute_batch(
                "
                INSERT INTO works
                  (id, title, creator, media_kind, genres_json, artwork_index, description)
                VALUES ('existing-work', 'Existing work', 'Creator', 'book', '[]', 0, '');
                INSERT INTO editions
                  (id, work_id, label, details_json)
                VALUES ('existing-edition', 'existing-work', 'Default edition', '[]');
                INSERT INTO library_entries
                  (id, work_id, edition_id, last_activity, status)
                VALUES (
                  'existing-entry', 'existing-work', 'existing-edition', 'Added earlier', 'planned'
                );
                INSERT INTO work_contents
                  (work_id, heading, summary, items_json)
                VALUES ('existing-work', 'Contents', '1 item', '[]');
                ",
            )
            .expect("legacy data");

        apply(&mut connection).expect("anime migration");

        let preserved: i64 = connection
            .query_row(
                "SELECT COUNT(*)
                 FROM works w
                 JOIN editions e ON e.work_id = w.id
                 JOIN library_entries l ON l.work_id = w.id AND l.edition_id = e.id
                 JOIN work_contents c ON c.work_id = w.id
                 WHERE w.id = 'existing-work'",
                [],
                |row| row.get(0),
            )
            .expect("preserved relations");
        assert_eq!(preserved, 1);
        connection
            .execute(
                "INSERT INTO works
                   (id, title, creator, media_kind, genres_json, artwork_index, description)
                 VALUES ('anime-work', 'Anime work', 'Studio', 'anime', '[]', 0, '')",
                [],
            )
            .expect("anime kind");
        let has_violation = connection
            .prepare("PRAGMA foreign_key_check")
            .expect("foreign key check")
            .exists([])
            .expect("foreign key result");
        assert!(!has_violation);
    }
}
