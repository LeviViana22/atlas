CREATE TABLE works_with_anime (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  alternate_title TEXT,
  creator TEXT NOT NULL,
  media_kind TEXT NOT NULL CHECK (
    media_kind IN ('album', 'anime', 'book', 'game', 'manga', 'movie', 'series')
  ),
  genres_json TEXT NOT NULL DEFAULT '[]',
  release_year INTEGER,
  artwork_index INTEGER NOT NULL DEFAULT 0,
  description TEXT NOT NULL DEFAULT '',
  artwork_file TEXT,
  artwork_source_url TEXT,
  provider_artwork_asset_id TEXT REFERENCES artwork_assets(id) ON DELETE SET NULL,
  manual_artwork_asset_id TEXT REFERENCES artwork_assets(id) ON DELETE SET NULL,
  metadata_edited_at TEXT
);

INSERT INTO works_with_anime (
  id,
  title,
  alternate_title,
  creator,
  media_kind,
  genres_json,
  release_year,
  artwork_index,
  description,
  artwork_file,
  artwork_source_url,
  provider_artwork_asset_id,
  manual_artwork_asset_id,
  metadata_edited_at
)
SELECT
  id,
  title,
  alternate_title,
  creator,
  media_kind,
  genres_json,
  release_year,
  artwork_index,
  description,
  artwork_file,
  artwork_source_url,
  provider_artwork_asset_id,
  manual_artwork_asset_id,
  metadata_edited_at
FROM works;

DROP TABLE works;
ALTER TABLE works_with_anime RENAME TO works;

CREATE INDEX works_identity_idx ON works(title COLLATE NOCASE, creator COLLATE NOCASE);
CREATE INDEX works_provider_artwork_asset_idx ON works(provider_artwork_asset_id);
CREATE INDEX works_manual_artwork_asset_idx ON works(manual_artwork_asset_id);
