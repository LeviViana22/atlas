import type {
  CatalogEditionCandidate,
  CatalogProvider,
  CatalogSearchResult,
} from "../../application/catalog-search";
import type { EditionMetadata, WorkContents } from "../../domain/work";

function edition(
  id: string,
  label: string,
  metadata: Partial<EditionMetadata> = {},
  contents?: WorkContents,
): CatalogEditionCandidate {
  return {
    contents,
    details: [],
    id,
    isHydrated: true,
    label,
    metadata: {
      catalogNumbers: [],
      countries: [],
      identifiers: {},
      labels: [],
      languages: [],
      publishers: [],
      ...metadata,
    },
  };
}

export const mockCatalogProviders: CatalogProvider[] = [
  { id: "open-library", label: "Open Library", supportedKinds: ["book"] },
  { id: "google-books", label: "Google Books", supportedKinds: ["book", "manga"] },
  { id: "mangadex", label: "MangaDex", supportedKinds: ["manga"] },
  { id: "tmdb", label: "TMDB", supportedKinds: ["movie", "series"] },
  { id: "igdb", label: "IGDB", supportedKinds: ["game"] },
  { id: "musicbrainz", label: "MusicBrainz", supportedKinds: ["album"] },
];

export const mockCatalogResults: CatalogSearchResult[] = [
  {
    artwork: { placeholderIndex: 7 },
    creator: "Mina Calder",
    description:
      "A collection of essays on private rooms, public buildings, and the quiet rituals that give them meaning.",
    details: [
      { label: "Pages", value: "288" },
      { label: "Publisher", value: "Orchard House" },
      { label: "Language", value: "English" },
      { label: "ISBN", value: "978-1-7362-4108-4" },
    ],
    editions: [
      edition("hardcover-2025", "Hardcover · 2025", {
        identifiers: { "ISBN-13": ["9781736241084"] },
        languages: ["en"],
        pageCount: 288,
        physicalFormat: "Hardcover",
        publishers: ["Orchard House"],
        releaseDate: "2025",
        title: "The Quiet Geometry",
      }),
      edition("paperback-2026", "Paperback · 2026"),
      edition("digital", "Digital edition"),
    ],
    genres: ["Essays", "Architecture", "Culture"],
    key: "open-library:quiet-geometry",
    kind: "book",
    languages: ["en"],
    provider: { externalId: "quiet-geometry", providerId: "open-library" },
    title: "The Quiet Geometry",
    year: 2025,
  },
  {
    artwork: { placeholderIndex: 4 },
    creator: "Sora Fujimoto",
    description:
      "A quiet night-time story about returning home, told through empty streets and small acts of care.",
    details: [
      { label: "Volumes", value: "12" },
      { label: "Publication", value: "Complete" },
      { label: "Language", value: "Japanese" },
      { label: "Original title", value: "雨上がり" },
    ],
    editions: [
      edition("collected-volume", "Collected volume"),
      edition("digital-chapters", "Digital chapters"),
    ],
    genres: ["Slice of life", "Drama"],
    key: "mangadex:after-rain",
    kind: "manga",
    languages: ["ja", "en"],
    provider: { externalId: "after-rain", providerId: "mangadex" },
    title: "After the Rain",
    year: 2022,
  },
  {
    artwork: { placeholderIndex: 3 },
    creator: "Bright Static",
    description:
      "A nocturnal strategy game about rebuilding food systems beneath an artificial city sky.",
    details: [
      { label: "Platform", value: "Windows" },
      { label: "Mode", value: "Single-player" },
      { label: "Developer", value: "Bright Static" },
      { label: "Release", value: "18 October 2025" },
    ],
    editions: [
      edition("windows-standard", "Windows · Standard"),
      edition("windows-field", "Windows · Field edition"),
    ],
    genres: ["Strategy", "Simulation", "Science fiction"],
    key: "igdb:neon-harvest",
    kind: "game",
    languages: ["en"],
    provider: { externalId: "neon-harvest", providerId: "igdb" },
    title: "Neon Harvest",
    year: 2025,
  },
  {
    artwork: { placeholderIndex: 1 },
    creator: "Amara Vale Ensemble",
    description: "Six slow-burning pieces recorded live in an empty conservatory after midnight.",
    details: [
      { label: "Tracks", value: "6" },
      { label: "Length", value: "47 minutes" },
      { label: "Label", value: "Night Window" },
      { label: "Release type", value: "Album" },
    ],
    editions: [
      edition(
        "digital-album",
        "Digital album",
        {
          catalogNumbers: ["NW-024"],
          countries: ["US"],
          identifiers: { Barcode: ["012345678905"] },
          labels: ["Night Window"],
          physicalFormat: "Digital Media",
          releaseDate: "2024-11-08",
          releaseStatus: "Official",
          title: "Black Glass Sonata",
          trackCount: 6,
        },
        {
          heading: "Track list",
          items: [
            {
              id: "black-glass-track-1",
              index: "01",
              length: "7:42",
              state: "upcoming",
              title: "Conservatory at Midnight",
            },
          ],
          summary: "6 tracks · 47:00",
        },
      ),
      edition("vinyl-180g", "Vinyl · 180g"),
      edition("compact-disc", "Compact disc"),
    ],
    genres: ["Contemporary jazz", "Ambient"],
    key: "musicbrainz:black-glass-sonata",
    kind: "album",
    languages: ["en"],
    provider: { externalId: "black-glass-sonata", providerId: "musicbrainz" },
    title: "Black Glass Sonata",
    year: 2024,
  },
  {
    artwork: { placeholderIndex: 0 },
    creator: "Leonie Hart",
    description:
      "A family returns to a tidal home where each room remembers a different version of their past.",
    details: [
      { label: "Runtime", value: "1h 56m" },
      { label: "Director", value: "Leonie Hart" },
      { label: "Country", value: "Ireland" },
      { label: "Language", value: "English" },
    ],
    editions: [
      edition("theatrical", "Theatrical release"),
      edition("directors-cut", "Director’s cut"),
    ],
    genres: ["Drama", "Mystery"],
    key: "tmdb:house-of-the-current",
    kind: "movie",
    languages: ["en"],
    provider: { externalId: "house-of-the-current", providerId: "tmdb" },
    title: "House of the Current",
    year: 2023,
  },
  {
    artwork: { placeholderIndex: 5 },
    creator: "Morrow Unit",
    description:
      "An eight-part documentary tracing the observatories that changed how people understood the night sky.",
    details: [
      { label: "Episodes", value: "8" },
      { label: "Network", value: "Meridian" },
      { label: "Status", value: "Ended" },
      { label: "Language", value: "English" },
    ],
    editions: [
      edition("season-1-streaming", "Season 1 · Streaming"),
      edition("season-1-bluray", "Season 1 · Blu-ray"),
    ],
    genres: ["Documentary", "Science", "History"],
    key: "tmdb:small-constellations",
    kind: "series",
    languages: ["en"],
    provider: { externalId: "small-constellations", providerId: "tmdb" },
    title: "Small Constellations",
    year: 2024,
  },
  {
    artwork: { placeholderIndex: 6 },
    creator: "Kei Morita",
    description:
      "A botanist documents a town where abandoned gardens begin growing into the shape of old memories.",
    details: [
      { label: "Volumes", value: "4" },
      { label: "Publication", value: "Ongoing" },
      { label: "Language", value: "Japanese" },
      { label: "Demographic", value: "Seinen" },
    ],
    editions: [
      edition("volume-1-print", "Volume 1 · Print"),
      edition("digital-chapters", "Digital chapters"),
    ],
    genres: ["Drama", "Mystery", "Botany"],
    key: "mangadex:stillwater-almanac",
    kind: "manga",
    languages: ["ja"],
    provider: { externalId: "stillwater-almanac", providerId: "mangadex" },
    title: "Stillwater Almanac",
    year: 2026,
  },
];
