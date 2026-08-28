import type { MediaKind } from "../../domain/work";

export interface ManualFieldDefinition {
  label: string;
  name: string;
  placeholder: string;
  type?: "number" | "text";
}

export const creatorLabels: Record<MediaKind, string> = {
  album: "Primary artist",
  anime: "Studio",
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
  anime: [
    { label: "Episodes", name: "episodes", placeholder: "0", type: "number" },
    { label: "Format", name: "format", placeholder: "TV, movie, OVA…" },
    { label: "Season", name: "season", placeholder: "Spring 2026" },
    { label: "Airing status", name: "airingStatus", placeholder: "Finished or releasing" },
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
