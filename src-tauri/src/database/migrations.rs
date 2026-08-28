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
];

pub(super) fn apply(connection: &mut Connection) -> RepositoryResult<()> {
    let current_version: i64 = connection.query_row("PRAGMA user_version", [], |row| row.get(0))?;

    for (version, sql) in MIGRATIONS {
        if *version <= current_version {
            continue;
        }

        let transaction = connection.transaction()?;
        transaction.execute_batch(sql)?;
        transaction.pragma_update(None, "user_version", version)?;
        transaction.commit()?;
    }

    Ok(())
}
