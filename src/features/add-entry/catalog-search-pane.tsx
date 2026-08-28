import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import {
  catalogResultToLibraryInput,
  isCatalogResultInLibrary,
} from "../../application/catalog-import";
import type { CatalogEditionCandidate } from "../../application/catalog-search";
import type { LibraryStatus } from "../../domain/work";
import {
  useCatalogEdition,
  useCatalogProviders,
  useCatalogResult,
  useCatalogSearch,
} from "../../hooks/use-catalog-search";
import { useAddLibraryEntry, useLibraryWorks } from "../../hooks/use-library-data";
import { CatalogFilterSidebar, type SearchMediaFilter } from "./catalog-filter-sidebar";
import { CatalogResultList } from "./catalog-result-list";
import { CatalogResultPreview } from "./catalog-result-preview";

interface CatalogSearchPaneProps {
  onSwitchToManual: (title?: string) => void;
}

export function CatalogSearchPane({ onSwitchToManual }: CatalogSearchPaneProps) {
  const addEntry = useAddLibraryEntry();
  const libraryQuery = useLibraryWorks();
  const providersQuery = useCatalogProviders();
  const [addedKeys, setAddedKeys] = useState<string[]>([]);
  const [disabledProviderIds, setDisabledProviderIds] = useState<string[]>([]);
  const [language, setLanguage] = useState("any");
  const [mediaFilter, setMediaFilter] = useState<SearchMediaFilter>("all");
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [selectedEditionIds, setSelectedEditionIds] = useState<Record<string, string>>({});
  const [selectedKey, setSelectedKey] = useState<string>();
  const [status, setStatus] = useState<LibraryStatus>("planned");
  const providers = providersQuery.data ?? [];
  const compatibleProviders = useMemo(
    () =>
      providers.filter(
        (provider) => mediaFilter === "all" || provider.supportedKinds.includes(mediaFilter),
      ),
    [mediaFilter, providers],
  );
  const enabledProviderIds = useMemo(
    () =>
      compatibleProviders
        .filter((provider) => !disabledProviderIds.includes(provider.id))
        .map((provider) => provider.id),
    [compatibleProviders, disabledProviderIds],
  );
  const hasDisabledCompatibleProvider = compatibleProviders.some((provider) =>
    disabledProviderIds.includes(provider.id),
  );
  const searchRequest = useMemo(
    () => ({
      kinds: mediaFilter === "all" ? undefined : [mediaFilter],
      language: language === "any" ? undefined : language,
      limit: 50,
      providerIds: hasDisabledCompatibleProvider ? enabledProviderIds : undefined,
      text: submittedQuery,
    }),
    [enabledProviderIds, hasDisabledCompatibleProvider, language, mediaFilter, submittedQuery],
  );
  const searchQuery = useCatalogSearch(searchRequest);
  const results = searchQuery.data?.items ?? [];
  const selectedSearchResult = results.find((result) => result.key === selectedKey) ?? results[0];
  const resultQuery = useCatalogResult(selectedSearchResult);
  const selectedResult = resultQuery.data ?? selectedSearchResult;
  const selectedEditionCandidate = selectedResult
    ? (selectedResult.editions.find(
        (edition) => edition.id === selectedEditionIds[selectedResult.key],
      ) ?? selectedResult.editions[0])
    : undefined;
  const editionQuery = useCatalogEdition(selectedEditionCandidate);
  const selectedEdition = editionQuery.data ?? selectedEditionCandidate;
  const providerLabels = useMemo(
    () => Object.fromEntries(providers.map((provider) => [provider.id, provider.label])),
    [providers],
  );
  const libraryWorks = libraryQuery.data ?? [];
  const isDuplicate = selectedResult
    ? isCatalogResultInLibrary(selectedResult, libraryWorks)
    : false;
  const normalizedQuery = query.trim();
  const canSubmit =
    Boolean(normalizedQuery) && normalizedQuery !== submittedQuery && !searchQuery.isFetching;

  const submitSearch = () => {
    if (!canSubmit) return;
    addEntry.reset();
    setSelectedEditionIds({});
    setSelectedKey(undefined);
    setSubmittedQuery(normalizedQuery);
  };

  const toggleProvider = (providerId: string) => {
    setDisabledProviderIds((current) =>
      current.includes(providerId)
        ? current.filter((item) => item !== providerId)
        : [...current, providerId],
    );
  };

  const selectResult = (key: string) => {
    addEntry.reset();
    setSelectedKey(key);
  };

  const selectEdition = (edition: CatalogEditionCandidate) => {
    if (!selectedResult) return;
    setSelectedEditionIds((current) => ({ ...current, [selectedResult.key]: edition.id }));
  };

  const addSelectedResult = () => {
    if (!selectedResult || !selectedEdition) return;

    addEntry.mutate(catalogResultToLibraryInput(selectedResult, selectedEdition, status), {
      onSuccess: () =>
        setAddedKeys((current) =>
          current.includes(selectedResult.key) ? current : [...current, selectedResult.key],
        ),
    });
  };

  return (
    <div className="catalog-workspace">
      <CatalogFilterSidebar
        enabledProviderIds={enabledProviderIds}
        facets={searchQuery.data?.facets}
        language={language}
        mediaFilter={mediaFilter}
        onLanguageChange={setLanguage}
        onMediaFilterChange={setMediaFilter}
        onProviderToggle={toggleProvider}
        providers={providers}
      />

      <section className="catalog-results" aria-label="Search results">
        <form
          aria-label="Catalog search"
          className="catalog-searchbar"
          onSubmit={(event) => {
            event.preventDefault();
            submitSearch();
          }}
        >
          <Search aria-hidden="true" size={18} />
          <input
            aria-label="Search external catalogs"
            autoComplete="off"
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search titles, creators, ISBNs, or IDs"
            value={query}
          />
          <button disabled={!canSubmit} type="submit">
            Search
          </button>
        </form>

        <div className="catalog-results__heading">
          <div>
            <strong>{submittedQuery ? "Catalog matches" : "Catalog search"}</strong>
            <span>
              {enabledProviderIds.length} connected{" "}
              {enabledProviderIds.length === 1 ? "source" : "sources"}
            </span>
          </div>
          <small>{searchQuery.data?.total ?? 0} results</small>
        </div>

        <div className="catalog-result-list">
          <CatalogResultList
            error={searchQuery.error}
            isDuplicate={(result) => isCatalogResultInLibrary(result, libraryWorks)}
            isPending={Boolean(submittedQuery) && searchQuery.isPending}
            onRetry={() => void searchQuery.refetch()}
            onSelect={selectResult}
            onSwitchToManual={onSwitchToManual}
            providerLabels={providerLabels}
            query={submittedQuery}
            results={results}
            selectedKey={selectedResult?.key}
          />
        </div>
      </section>

      <CatalogResultPreview
        addError={addEntry.error}
        isAdded={selectedResult ? addedKeys.includes(selectedResult.key) : false}
        isAdding={addEntry.isPending}
        isPreparingEdition={editionQuery.isPending && editionQuery.fetchStatus === "fetching"}
        isPreparingResult={resultQuery.isPending && resultQuery.fetchStatus === "fetching"}
        isDuplicate={isDuplicate}
        onAdd={addSelectedResult}
        onEditionChange={selectEdition}
        onStatusChange={setStatus}
        onSwitchToManual={onSwitchToManual}
        providerLabel={
          selectedResult
            ? (providerLabels[selectedResult.provider.providerId] ??
              selectedResult.provider.providerId)
            : ""
        }
        result={selectedResult}
        preparationError={resultQuery.error ?? editionQuery.error}
        selectedEdition={selectedEdition}
        status={status}
      />
    </div>
  );
}
