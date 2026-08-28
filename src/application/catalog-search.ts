import type {
  EditionMetadata,
  MediaKind,
  ProviderReference,
  WorkContents,
  WorkDetail,
} from "../domain/work";

export interface CatalogProvider {
  id: string;
  label: string;
  supportedKinds: MediaKind[];
}

export interface CatalogArtwork {
  placeholderIndex?: number;
  previewUrl?: string;
  sourceUrl?: string;
}

export interface CatalogEditionCandidate {
  artwork?: CatalogArtwork;
  contents?: WorkContents;
  details: WorkDetail[];
  id: string;
  isHydrated: boolean;
  label: string;
  metadata: EditionMetadata;
  provider?: ProviderReference;
}

export interface CatalogSearchResult {
  artwork?: CatalogArtwork;
  creator: string;
  description: string;
  details: WorkDetail[];
  editions: CatalogEditionCandidate[];
  genres: string[];
  key: string;
  kind: MediaKind;
  languages: string[];
  needsHydration?: boolean;
  provider: ProviderReference;
  title: string;
  year?: number;
}

export interface CatalogSearchRequest {
  cursor?: string;
  kinds?: MediaKind[];
  language?: string;
  limit?: number;
  providerIds?: string[];
  text: string;
}

export interface CatalogSearchFacets {
  kindCounts: Partial<Record<MediaKind, number>>;
  providerCounts: Record<string, number>;
  total: number;
}

export interface CatalogSearchPage {
  facets: CatalogSearchFacets;
  items: CatalogSearchResult[];
  nextCursor?: string;
  total: number;
}

export interface CatalogSearchOptions {
  signal?: AbortSignal;
}

export interface CatalogSearchService {
  hydrateResult(
    result: CatalogSearchResult,
    options?: CatalogSearchOptions,
  ): Promise<CatalogSearchResult>;
  hydrateEdition(
    edition: CatalogEditionCandidate,
    options?: CatalogSearchOptions,
  ): Promise<CatalogEditionCandidate>;
  listProviders(options?: CatalogSearchOptions): Promise<CatalogProvider[]>;
  search(request: CatalogSearchRequest, options?: CatalogSearchOptions): Promise<CatalogSearchPage>;
}
