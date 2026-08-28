mod artwork;
mod collections;
mod library;
mod migrations;
mod support;

#[cfg(test)]
mod tests;

use std::{
    path::{Path, PathBuf},
    sync::Mutex,
};

use rusqlite::Connection;

use crate::error::{RepositoryError, RepositoryResult};

pub struct Database {
    artwork_directory: PathBuf,
    connection: Mutex<Connection>,
}

impl Database {
    pub fn open(path: &Path) -> RepositoryResult<Self> {
        let mut connection = Connection::open(path)?;
        connection.execute_batch(
            "PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;",
        )?;
        migrations::apply(&mut connection)?;

        Ok(Self {
            artwork_directory: path
                .parent()
                .unwrap_or_else(|| Path::new("."))
                .join("artwork"),
            connection: Mutex::new(connection),
        })
    }

    #[cfg(test)]
    pub fn open_in_memory() -> RepositoryResult<Self> {
        let mut connection = Connection::open_in_memory()?;
        connection.execute_batch("PRAGMA foreign_keys = ON;")?;
        migrations::apply(&mut connection)?;
        Ok(Self {
            artwork_directory: PathBuf::new(),
            connection: Mutex::new(connection),
        })
    }

    fn lock(&self) -> RepositoryResult<std::sync::MutexGuard<'_, Connection>> {
        self.connection
            .lock()
            .map_err(|_| RepositoryError::StateUnavailable)
    }

    pub fn artwork_path(&self, filename: &str) -> PathBuf {
        self.artwork_directory.join(filename)
    }
}
