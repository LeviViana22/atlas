CREATE TABLE works (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  alternate_title TEXT,
  creator TEXT NOT NULL,
  media_kind TEXT NOT NULL CHECK (media_kind IN ('album', 'book', 'game', 'manga', 'movie', 'series')),
  genres_json TEXT NOT NULL DEFAULT '[]',
  release_year INTEGER,
  artwork_index INTEGER NOT NULL DEFAULT 0,
  description TEXT NOT NULL DEFAULT ''
);

CREATE INDEX works_identity_idx ON works(title COLLATE NOCASE, creator COLLATE NOCASE);

CREATE TABLE editions (
  id TEXT PRIMARY KEY NOT NULL,
  work_id TEXT NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  details_json TEXT NOT NULL DEFAULT '[]',
  provider_id TEXT,
  external_id TEXT
);

CREATE INDEX editions_work_idx ON editions(work_id);

CREATE TABLE library_entries (
  id TEXT PRIMARY KEY NOT NULL,
  work_id TEXT NOT NULL UNIQUE REFERENCES works(id) ON DELETE CASCADE,
  edition_id TEXT REFERENCES editions(id) ON DELETE SET NULL,
  favorite INTEGER NOT NULL DEFAULT 0 CHECK (favorite IN (0, 1)),
  last_activity TEXT NOT NULL,
  progress_json TEXT,
  rating REAL CHECK (rating IS NULL OR (rating >= 0 AND rating <= 10)),
  status TEXT NOT NULL CHECK (status IN ('completed', 'in-progress', 'planned')),
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX library_entries_order_idx ON library_entries(sort_order, id);

CREATE TABLE activity_events (
  id TEXT PRIMARY KEY NOT NULL,
  entry_id TEXT NOT NULL REFERENCES library_entries(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  occurred_at TEXT NOT NULL,
  event_type TEXT NOT NULL CHECK (
    event_type IN ('added', 'completed', 'favorited', 'progress', 'rated', 'started', 'unfavorited', 'updated')
  )
);

CREATE INDEX activity_events_time_idx ON activity_events(occurred_at DESC, id DESC);

CREATE TABLE work_contents (
  work_id TEXT PRIMARY KEY NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  heading TEXT NOT NULL,
  summary TEXT NOT NULL,
  items_json TEXT NOT NULL DEFAULT '[]'
);

CREATE TABLE collections (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  description TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX collections_order_idx ON collections(sort_order, id);

CREATE TABLE collection_entries (
  collection_id TEXT NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
  entry_id TEXT NOT NULL REFERENCES library_entries(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  PRIMARY KEY (collection_id, entry_id)
);

CREATE INDEX collection_entries_order_idx ON collection_entries(collection_id, position);
