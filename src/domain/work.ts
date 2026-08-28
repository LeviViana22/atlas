export type MediaKind = "album" | "anime" | "book" | "game" | "manga" | "movie" | "series";

export type LibraryStatus = "completed" | "in-progress" | "planned";

export type ArtworkOrigin = "manual" | "none" | "provider";

export interface WorkProgress {
  current: number;
  total: number;
  unit: "chapters" | "episodes" | "hours" | "pages" | "tracks";
}

export interface WorkDetail {
  label: string;
  value: string;
}

export interface EditionMetadata {
  catalogNumbers: string[];
  countries: string[];
  identifiers: Record<string, string[]>;
  labels: string[];
  languages: string[];
  pageCount?: number;
  physicalFormat?: string;
  publishers: string[];
  releaseDate?: string;
  releaseStatus?: string;
  subtitle?: string;
  title?: string;
  trackCount?: number;
}

export interface Work {
  id: string;
  title: string;
  alternateTitle?: string;
  creator: string;
  kind: MediaKind;
  genres: string[];
  year?: number;
  artworkIndex: number;
  artworkCardPath?: string;
  artworkPath?: string;
  artworkUrl?: string;
  artworkOrigin?: ArtworkOrigin;
  providerArtworkAvailable?: boolean;
  description: string;
}

export interface ProviderReference {
  providerId: string;
  externalId: string;
}

export interface Edition {
  id: string;
  workId: string;
  label: string;
  details: WorkDetail[];
  metadata: EditionMetadata;
  provider?: ProviderReference;
}

export interface LibraryEntry {
  id: string;
  workId: string;
  editionId?: string;
  favorite: boolean;
  lastActivity: string;
  progress?: WorkProgress;
  rating?: number;
  status: LibraryStatus;
}

export type ActivityEventType =
  | "added"
  | "completed"
  | "favorited"
  | "progress"
  | "rated"
  | "started"
  | "unfavorited"
  | "updated";

export interface ActivityEvent {
  id: string;
  entryId: string;
  label: string;
  occurredAt: string;
  type: ActivityEventType;
}

export interface Collection {
  id: string;
  name: string;
  description: string;
  entryIds: string[];
  createdAt: string;
  updatedAt: string;
}

export type WorkContentState = "completed" | "current" | "upcoming";

export interface WorkContentItem {
  id: string;
  index: string;
  title: string;
  length?: string;
  state: WorkContentState;
}

export interface WorkContents {
  heading: string;
  summary: string;
  items: WorkContentItem[];
}

/**
 * Provider-neutral read model used by the current UI. Repositories compose it
 * from a work, an optional edition, and the user's library entry.
 */
export interface LibraryWork extends Work {
  details: WorkDetail[];
  editionLabel?: string;
  editionId?: string;
  editionMetadata?: EditionMetadata;
  entryId?: string;
  favorite?: boolean;
  lastActivity: string;
  progress?: WorkProgress;
  rating?: number;
  status: LibraryStatus;
}

export const mediaKindLabels: Record<MediaKind, string> = {
  album: "Album",
  anime: "Anime",
  book: "Book",
  game: "Game",
  manga: "Manga",
  movie: "Film",
  series: "Series",
};

export const statusLabels: Record<LibraryStatus, string> = {
  completed: "Completed",
  "in-progress": "In progress",
  planned: "Saved for later",
};
