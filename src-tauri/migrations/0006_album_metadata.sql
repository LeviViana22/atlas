ALTER TABLE editions ADD COLUMN labels_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE editions ADD COLUMN catalog_numbers_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE editions ADD COLUMN countries_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE editions ADD COLUMN release_status TEXT;
ALTER TABLE editions ADD COLUMN track_count INTEGER;
