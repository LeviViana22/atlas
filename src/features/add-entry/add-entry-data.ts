import type { MediaKind } from "../../domain/work";

export type CatalogSource =
  | "google-books"
  | "igdb"
  | "mangadex"
  | "musicbrainz"
  | "open-library"
  | "tmdb";

export interface CatalogResult {
  artworkIndex: number;
  creator: string;
  description: string;
  editions: string[];
  genres: string[];
  id: string;
  inLibrary?: boolean;
  kind: MediaKind;
  metadata: Array<{ label: string; value: string }>;
  source: CatalogSource;
  title: string;
  year: number;
}

export interface ManualFieldDefinition {
  label: string;
  name: string;
  placeholder: string;
  type?: "number" | "text";
}

export const catalogSourceLabels: Record<CatalogSource, string> = {
  "google-books": "Google Books",
  igdb: "IGDB",
  mangadex: "MangaDex",
  musicbrainz: "MusicBrainz",
  "open-library": "Open Library",
  tmdb: "TMDB",
};

export const catalogSources: Array<{
  id: CatalogSource;
  kinds: MediaKind[];
  label: string;
}> = [
  { id: "open-library", kinds: ["book"], label: "Open Library" },
  { id: "google-books", kinds: ["book", "manga"], label: "Google Books" },
  { id: "mangadex", kinds: ["manga"], label: "MangaDex" },
  { id: "tmdb", kinds: ["movie", "series"], label: "TMDB" },
  { id: "igdb", kinds: ["game"], label: "IGDB" },
  { id: "musicbrainz", kinds: ["album"], label: "MusicBrainz" },
];

export const catalogResults: CatalogResult[] = [
  {
    artworkIndex: 7,
    creator: "Mina Calder",
    description:
      "A collection of essays on private rooms, public buildings, and the quiet rituals that give them meaning.",
    editions: ["Hardcover · 2025", "Paperback · 2026", "Digital edition"],
    genres: ["Essays", "Architecture", "Culture"],
    id: "quiet-geometry",
    kind: "book",
    metadata: [
      { label: "Pages", value: "288" },
      { label: "Publisher", value: "Orchard House" },
      { label: "Language", value: "English" },
      { label: "ISBN", value: "978-1-7362-4108-4" },
    ],
    source: "open-library",
    title: "The Quiet Geometry",
    year: 2025,
  },
  {
    artworkIndex: 4,
    creator: "Sora Fujimoto",
    description:
      "A quiet night-time story about returning home, told through empty streets and small acts of care.",
    editions: ["Collected volume", "Digital chapters"],
    genres: ["Slice of life", "Drama"],
    id: "after-rain-catalog",
    inLibrary: true,
    kind: "manga",
    metadata: [
      { label: "Volumes", value: "12" },
      { label: "Publication", value: "Complete" },
      { label: "Language", value: "Japanese" },
      { label: "Original title", value: "雨上がり" },
    ],
    source: "mangadex",
    title: "After the Rain",
    year: 2022,
  },
  {
    artworkIndex: 3,
    creator: "Bright Static",
    description:
      "A nocturnal strategy game about rebuilding food systems beneath an artificial city sky.",
    editions: ["Windows · Standard", "Windows · Field edition"],
    genres: ["Strategy", "Simulation", "Science fiction"],
    id: "neon-harvest",
    kind: "game",
    metadata: [
      { label: "Platform", value: "Windows" },
      { label: "Mode", value: "Single-player" },
      { label: "Developer", value: "Bright Static" },
      { label: "Release", value: "18 October 2025" },
    ],
    source: "igdb",
    title: "Neon Harvest",
    year: 2025,
  },
  {
    artworkIndex: 1,
    creator: "Amara Vale Ensemble",
    description: "Six slow-burning pieces recorded live in an empty conservatory after midnight.",
    editions: ["Digital album", "Vinyl · 180g", "Compact disc"],
    genres: ["Contemporary jazz", "Ambient"],
    id: "black-glass-sonata",
    kind: "album",
    metadata: [
      { label: "Tracks", value: "6" },
      { label: "Length", value: "47 minutes" },
      { label: "Label", value: "Night Window" },
      { label: "Release type", value: "Album" },
    ],
    source: "musicbrainz",
    title: "Black Glass Sonata",
    year: 2024,
  },
  {
    artworkIndex: 0,
    creator: "Leonie Hart",
    description:
      "A family returns to a tidal home where each room remembers a different version of their past.",
    editions: ["Theatrical release", "Director’s cut"],
    genres: ["Drama", "Mystery"],
    id: "house-of-the-current",
    kind: "movie",
    metadata: [
      { label: "Runtime", value: "1h 56m" },
      { label: "Director", value: "Leonie Hart" },
      { label: "Country", value: "Ireland" },
      { label: "Language", value: "English" },
    ],
    source: "tmdb",
    title: "House of the Current",
    year: 2023,
  },
  {
    artworkIndex: 5,
    creator: "Morrow Unit",
    description:
      "An eight-part documentary tracing the observatories that changed how people understood the night sky.",
    editions: ["Season 1 · Streaming", "Season 1 · Blu-ray"],
    genres: ["Documentary", "Science", "History"],
    id: "small-constellations",
    kind: "series",
    metadata: [
      { label: "Episodes", value: "8" },
      { label: "Network", value: "Meridian" },
      { label: "Status", value: "Ended" },
      { label: "Language", value: "English" },
    ],
    source: "tmdb",
    title: "Small Constellations",
    year: 2024,
  },
  {
    artworkIndex: 6,
    creator: "Kei Morita",
    description:
      "A botanist documents a town where abandoned gardens begin growing into the shape of old memories.",
    editions: ["Volume 1 · Print", "Digital chapters"],
    genres: ["Drama", "Mystery", "Botany"],
    id: "stillwater-almanac",
    kind: "manga",
    metadata: [
      { label: "Volumes", value: "4" },
      { label: "Publication", value: "Ongoing" },
      { label: "Language", value: "Japanese" },
      { label: "Demographic", value: "Seinen" },
    ],
    source: "mangadex",
    title: "Stillwater Almanac",
    year: 2026,
  },
];

export const creatorLabels: Record<MediaKind, string> = {
  album: "Primary artist",
  book: "Author",
  game: "Developer or studio",
  manga: "Author",
  movie: "Director",
  series: "Creator",
};

export const manualFieldSets: Record<MediaKind, ManualFieldDefinition[]> = {
  album: [
    { label: "Record label", name: "label", placeholder: "Label name" },
    { label: "Tracks", name: "tracks", placeholder: "0", type: "number" },
    { label: "Duration", name: "duration", placeholder: "42 minutes" },
    { label: "Release type", name: "releaseType", placeholder: "Album, EP, single…" },
  ],
  book: [
    { label: "Publisher", name: "publisher", placeholder: "Publisher name" },
    { label: "ISBN", name: "isbn", placeholder: "ISBN-10 or ISBN-13" },
    { label: "Pages", name: "pages", placeholder: "0", type: "number" },
    { label: "Edition", name: "edition", placeholder: "Hardcover, paperback…" },
  ],
  game: [
    { label: "Publisher", name: "publisher", placeholder: "Publisher name" },
    { label: "Platform", name: "platform", placeholder: "Windows" },
    { label: "Play mode", name: "playMode", placeholder: "Single-player, multiplayer…" },
    { label: "Store ID", name: "storeId", placeholder: "Steam, GOG, Epic…" },
  ],
  manga: [
    { label: "Artist", name: "artist", placeholder: "Artist name" },
    { label: "Volumes", name: "volumes", placeholder: "0", type: "number" },
    { label: "Chapters", name: "chapters", placeholder: "0", type: "number" },
    { label: "Publication", name: "publication", placeholder: "Ongoing or complete" },
  ],
  movie: [
    { label: "Studio", name: "studio", placeholder: "Studio name" },
    { label: "Runtime", name: "runtime", placeholder: "1h 45m" },
    { label: "Country", name: "country", placeholder: "Country of origin" },
    { label: "Catalog ID", name: "catalogId", placeholder: "TMDB, IMDb…" },
  ],
  series: [
    { label: "Network", name: "network", placeholder: "Network or service" },
    { label: "Seasons", name: "seasons", placeholder: "0", type: "number" },
    { label: "Episodes", name: "episodes", placeholder: "0", type: "number" },
    { label: "Publication", name: "publication", placeholder: "Ongoing or ended" },
  ],
};
