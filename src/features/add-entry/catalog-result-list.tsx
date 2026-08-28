import { Search } from "lucide-react";
import type { CatalogSearchResult } from "../../application/catalog-search";
import { mediaKindLabels } from "../../domain/work";
import { CatalogCoverArtwork } from "./catalog-cover-artwork";

interface CatalogResultListProps {
  error?: Error | null;
  isDuplicate: (result: CatalogSearchResult) => boolean;
  isPending: boolean;
  onRetry: () => void;
  onSelect: (key: string) => void;
  onSwitchToManual: (title?: string) => void;
  providerLabels: Record<string, string>;
  query: string;
  results: CatalogSearchResult[];
  selectedKey?: string;
}

export function CatalogResultList({
  error,
  isDuplicate,
  isPending,
  onRetry,
  onSelect,
  onSwitchToManual,
  providerLabels,
  query,
  results,
  selectedKey,
}: CatalogResultListProps) {
  if (isPending) {
    return (
      <div className="catalog-empty" aria-live="polite">
        <Search aria-hidden="true" size={22} />
        <strong>Searching catalogs…</strong>
      </div>
    );
  }

  if (error) {
    return (
      <div className="catalog-empty" role="alert">
        <strong>Catalog search unavailable</strong>
        <span>{error.message}</span>
        <button onClick={onRetry} type="button">
          Try again
        </button>
      </div>
    );
  }

  if (!results.length) {
    if (!query.trim()) {
      return (
        <div className="catalog-empty">
          <Search aria-hidden="true" size={22} />
          <strong>Search connected catalogs</strong>
          <span>Use a title, creator, ISBN, or catalog ID.</span>
        </div>
      );
    }

    return (
      <div className="catalog-empty">
        <Search aria-hidden="true" size={22} />
        <strong>No catalog matches</strong>
        <span>Try another query, media type, or source.</span>
        <button onClick={() => onSwitchToManual(query)} type="button">
          Create “{query || "Untitled entry"}” manually
        </button>
      </div>
    );
  }

  return results.map((result) => {
    const coverShape = result.kind === "album" ? "square" : "portrait";
    const matchingEdition = result.editions[0];
    const displayTitle = matchingEdition?.metadata.title?.trim() || result.title;
    const artwork = matchingEdition?.artwork ?? result.artwork;
    const displayYear = matchingEdition?.metadata.releaseDate ?? result.year;
    return (
      <button
        aria-pressed={selectedKey === result.key}
        className="catalog-result"
        key={result.key}
        onClick={() => onSelect(result.key)}
        type="button"
      >
        <div className="catalog-result__art" data-cover-shape={coverShape}>
          <CatalogCoverArtwork artwork={artwork} title={displayTitle} variant={coverShape} />
        </div>
        <div className="catalog-result__copy">
          <div className="catalog-result__title-row">
            <strong>{displayTitle}</strong>
            <span>{displayYear}</span>
          </div>
          <span>{result.creator}</span>
          <div className="catalog-result__tags">
            <small>{mediaKindLabels[result.kind]}</small>
            <small>
              {providerLabels[result.provider.providerId] ?? result.provider.providerId}
            </small>
            {isDuplicate(result) ? <small data-duplicate>In your library</small> : null}
          </div>
          {result.description ? <p>{result.description}</p> : null}
        </div>
      </button>
    );
  });
}
