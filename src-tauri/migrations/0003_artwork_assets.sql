CREATE TABLE artwork_assets (
  id TEXT PRIMARY KEY NOT NULL,
  card_file TEXT NOT NULL,
  detail_file TEXT NOT NULL,
  width INTEGER NOT NULL,
  height INTEGER NOT NULL,
  card_bytes INTEGER NOT NULL,
  detail_bytes INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

ALTER TABLE works ADD COLUMN provider_artwork_asset_id TEXT REFERENCES artwork_assets(id) ON DELETE SET NULL;
ALTER TABLE works ADD COLUMN manual_artwork_asset_id TEXT REFERENCES artwork_assets(id) ON DELETE SET NULL;

CREATE INDEX works_provider_artwork_asset_idx ON works(provider_artwork_asset_id);
CREATE INDEX works_manual_artwork_asset_idx ON works(manual_artwork_asset_id);
