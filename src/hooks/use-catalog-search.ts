import { useQuery } from "@tanstack/react-query";
import type {
  CatalogEditionCandidate,
  CatalogSearchRequest,
  CatalogSearchResult,
} from "../application/catalog-search";
import { useCatalogSearchService } from "./use-catalog-search-service";

export const catalogQueryKeys = {
  all: ["catalog"] as const,
  providers: ["catalog", "providers"] as const,
  result: (result: CatalogSearchResult) =>
    ["catalog", "result", result.provider.providerId, result.provider.externalId] as const,
  edition: (edition: CatalogEditionCandidate) =>
    ["catalog", "edition", edition.provider?.providerId, edition.provider?.externalId] as const,
  search: (request: CatalogSearchRequest) => ["catalog", "search", request] as const,
};

export function useCatalogResult(result?: CatalogSearchResult) {
  const service = useCatalogSearchService();
  return useQuery({
    enabled: Boolean(result?.needsHydration),
    queryFn: ({ signal }) => {
      if (!result) throw new Error("Catalog result is missing.");
      return service.hydrateResult(result, { signal });
    },
    queryKey: result ? catalogQueryKeys.result(result) : [...catalogQueryKeys.all, "result"],
    retry: false,
    staleTime: Number.POSITIVE_INFINITY,
  });
}

export function useCatalogEdition(edition?: CatalogEditionCandidate) {
  const service = useCatalogSearchService();
  return useQuery({
    enabled: Boolean(edition?.provider && !edition.isHydrated),
    queryFn: ({ signal }) => {
      if (!edition) throw new Error("Catalog edition is missing.");
      return service.hydrateEdition(edition, { signal });
    },
    queryKey: edition ? catalogQueryKeys.edition(edition) : [...catalogQueryKeys.all, "edition"],
    retry: false,
    staleTime: Number.POSITIVE_INFINITY,
  });
}

export function useCatalogProviders() {
  const service = useCatalogSearchService();
  return useQuery({
    queryFn: ({ signal }) => service.listProviders({ signal }),
    queryKey: catalogQueryKeys.providers,
    retry: false,
    staleTime: Number.POSITIVE_INFINITY,
  });
}

export function useCatalogSearch(request: CatalogSearchRequest) {
  const service = useCatalogSearchService();
  return useQuery({
    enabled: Boolean(request.text.trim()),
    queryFn: ({ signal }) => service.search(request, { signal }),
    queryKey: catalogQueryKeys.search(request),
    retry: false,
    staleTime: 60_000,
  });
}
