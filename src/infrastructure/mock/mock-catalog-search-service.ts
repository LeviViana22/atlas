import type {
  CatalogEditionCandidate,
  CatalogProvider,
  CatalogSearchOptions,
  CatalogSearchPage,
  CatalogSearchRequest,
  CatalogSearchResult,
  CatalogSearchService,
} from "../../application/catalog-search";
import type { MediaKind } from "../../domain/work";
import { mockCatalogProviders, mockCatalogResults } from "./catalog-search-fixtures";

function abortIfRequested(options?: CatalogSearchOptions) {
  if (options?.signal?.aborted) {
    throw options.signal.reason ?? new DOMException("Catalog search was cancelled.", "AbortError");
  }
}

function cloneProvider(provider: CatalogProvider): CatalogProvider {
  return { ...provider, supportedKinds: [...provider.supportedKinds] };
}

function cloneEdition(edition: CatalogEditionCandidate): CatalogEditionCandidate {
  return {
    ...edition,
    artwork: edition.artwork ? { ...edition.artwork } : undefined,
    contents: edition.contents
      ? {
          ...edition.contents,
          items: edition.contents.items.map((item) => ({ ...item })),
        }
      : undefined,
    details: edition.details.map((detail) => ({ ...detail })),
    metadata: {
      ...edition.metadata,
      identifiers: Object.fromEntries(
        Object.entries(edition.metadata.identifiers).map(([kind, values]) => [kind, [...values]]),
      ),
      catalogNumbers: [...edition.metadata.catalogNumbers],
      countries: [...edition.metadata.countries],
      labels: [...edition.metadata.labels],
      languages: [...edition.metadata.languages],
      publishers: [...edition.metadata.publishers],
    },
    provider: edition.provider ? { ...edition.provider } : undefined,
  };
}

function cloneResult(result: CatalogSearchResult): CatalogSearchResult {
  return {
    ...result,
    artwork: result.artwork ? { ...result.artwork } : undefined,
    details: result.details.map((detail) => ({ ...detail })),
    editions: result.editions.map(cloneEdition),
    genres: [...result.genres],
    languages: [...result.languages],
    provider: { ...result.provider },
  };
}

function includesText(result: CatalogSearchResult, normalizedText: string): boolean {
  if (!normalizedText) return true;

  const searchable = [
    result.title,
    result.creator,
    result.provider.externalId,
    ...result.genres,
    ...result.details.flatMap((detail) => [detail.label, detail.value]),
  ]
    .join(" ")
    .toLocaleLowerCase();

  return searchable.includes(normalizedText);
}

export class MockCatalogSearchService implements CatalogSearchService {
  constructor(
    private readonly providers: CatalogProvider[] = mockCatalogProviders,
    private readonly results: CatalogSearchResult[] = mockCatalogResults,
  ) {}

  async hydrateResult(
    result: CatalogSearchResult,
    options?: CatalogSearchOptions,
  ): Promise<CatalogSearchResult> {
    abortIfRequested(options);
    const stored = this.results.find((candidate) => candidate.key === result.key) ?? result;
    return cloneResult({ ...stored, needsHydration: false });
  }

  async hydrateEdition(
    edition: CatalogEditionCandidate,
    options?: CatalogSearchOptions,
  ): Promise<CatalogEditionCandidate> {
    abortIfRequested(options);
    const stored = this.results
      .flatMap((result) => result.editions)
      .find((candidate) => candidate.id === edition.id);
    return cloneEdition({ ...(stored ?? edition), isHydrated: true });
  }

  async listProviders(options?: CatalogSearchOptions): Promise<CatalogProvider[]> {
    abortIfRequested(options);
    return this.providers.map(cloneProvider);
  }

  async search(
    request: CatalogSearchRequest,
    options?: CatalogSearchOptions,
  ): Promise<CatalogSearchPage> {
    abortIfRequested(options);

    const normalizedText = request.text.trim().toLocaleLowerCase();
    const baseMatches = this.results.filter(
      (result) =>
        includesText(result, normalizedText) &&
        (!request.language || result.languages.includes(request.language)),
    );
    const kindCounts: Partial<Record<MediaKind, number>> = {};
    const providerCounts: Record<string, number> = {};

    for (const result of baseMatches) {
      kindCounts[result.kind] = (kindCounts[result.kind] ?? 0) + 1;
      providerCounts[result.provider.providerId] =
        (providerCounts[result.provider.providerId] ?? 0) + 1;
    }

    const filtered = baseMatches.filter(
      (result) =>
        (!request.kinds || request.kinds.includes(result.kind)) &&
        (!request.providerIds || request.providerIds.includes(result.provider.providerId)),
    );
    const parsedOffset = Number.parseInt(request.cursor ?? "0", 10);
    const offset = Number.isFinite(parsedOffset) && parsedOffset > 0 ? parsedOffset : 0;
    const limit = Math.max(1, request.limit ?? filtered.length);
    const nextOffset = offset + limit;

    abortIfRequested(options);
    return {
      facets: { kindCounts, providerCounts, total: baseMatches.length },
      items: filtered.slice(offset, nextOffset).map(cloneResult),
      nextCursor: nextOffset < filtered.length ? String(nextOffset) : undefined,
      total: filtered.length,
    };
  }
}
