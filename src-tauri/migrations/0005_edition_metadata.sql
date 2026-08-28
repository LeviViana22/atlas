ALTER TABLE editions ADD COLUMN title TEXT;
ALTER TABLE editions ADD COLUMN subtitle TEXT;
ALTER TABLE editions ADD COLUMN publishers_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE editions ADD COLUMN release_date TEXT;
ALTER TABLE editions ADD COLUMN identifiers_json TEXT NOT NULL DEFAULT '{}';
ALTER TABLE editions ADD COLUMN physical_format TEXT;
ALTER TABLE editions ADD COLUMN page_count INTEGER;
ALTER TABLE editions ADD COLUMN languages_json TEXT NOT NULL DEFAULT '[]';
