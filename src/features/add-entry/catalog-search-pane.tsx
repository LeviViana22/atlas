import { BadgeCheck, CircleAlert, Database, Plus, Search, SlidersHorizontal } from "lucide-react";
import { useMemo, useState } from "react";
import { CoverArtwork } from "../../components/media/cover-artwork";
import type { LibraryStatus } from "../../domain/work";
import { mediaKindLabels } from "../../domain/work";
import { useAddLibraryEntry, useLibraryWorks } from "../../hooks/use-library-data";
import {
  type CatalogSource,
  catalogResults,
  catalogSourceLabels,
  catalogSources,
} from "./add-entry-data";
import { mediaOptions } from "./media-options";
import { catalogResultToLibraryInput } from "./model/catalog-entry-mapper";

interface CatalogSearchPaneProps {
  onSwitchToManual: (title?: string) => void;
}

type SearchMediaFilter = "all" | (typeof mediaOptions)[number]["value"];

export function CatalogSearchPane({ onSwitchToManual }: CatalogSearchPaneProps) {
  const addEntry = useAddLibraryEntry();
  const libraryQuery = useLibraryWorks();
  const [addedIds, setAddedIds] = useState<string[]>([]);
  const [enabledSources, setEnabledSources] = useState<CatalogSource[]>(
    catalogSources.map((source) => source.id),
  );
  const [mediaFilter, setMediaFilter] = useState<SearchMediaFilter>("all");
  const [query, setQuery] = useState("");
  const [selectedEditions, setSelectedEditions] = useState<Record<string, string>>({});
  const [selectedId, setSelectedId] = useState(catalogResults[0].id);
  const [status, setStatus] = useState<LibraryStatus>("planned");

  const visibleResults = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();

    return catalogResults.filter((result) => {
      const searchableText =
        `${result.title} ${result.creator} ${result.genres.join(" ")}`.toLocaleLowerCase();
      const matchesQuery = !normalizedQuery || searchableText.includes(normalizedQuery);
      const matchesKind = mediaFilter === "all" || result.kind === mediaFilter;
      return matchesQuery && matchesKind && enabledSources.includes(result.source);
    });
  }, [enabledSources, mediaFilter, query]);

  const selectedResult =
    visibleResults.find((result) => result.id === selectedId) ?? visibleResults[0];
  const selectedEdition = selectedResult
    ? (selectedEditions[selectedResult.id] ?? selectedResult.editions[0])
    : undefined;

  const isResultInLibrary = (result: (typeof catalogResults)[number]) =>
    Boolean(
      result.inLibrary ||
        libraryQuery.data?.some(
          (work) =>
            work.title.toLocaleLowerCase() === result.title.toLocaleLowerCase() &&
            work.creator.toLocaleLowerCase() === result.creator.toLocaleLowerCase(),
        ),
    );
  const selectedResultInLibrary = selectedResult ? isResultInLibrary(selectedResult) : false;

  const toggleSource = (source: CatalogSource) => {
    setEnabledSources((current) =>
      current.includes(source) ? current.filter((item) => item !== source) : [...current, source],
    );
  };

  const addSelectedResult = () => {
    if (!selectedResult || !selectedEdition) return;

    addEntry.mutate(catalogResultToLibraryInput(selectedResult, selectedEdition, status), {
      onSuccess: () =>
        setAddedIds((current) =>
          current.includes(selectedResult.id) ? current : [...current, selectedResult.id],
        ),
    });
  };

  return (
    <div className="catalog-workspace">
      <aside className="add-entry-sidebar" aria-label="Catalog filters">
        <div className="add-entry-sidebar__heading">
          <SlidersHorizontal aria-hidden="true" size={15} />
          Filters
        </div>

        <fieldset className="catalog-filter-group">
          <legend>Media type</legend>
          <button
            aria-pressed={mediaFilter === "all"}
            className="catalog-filter-button"
            onClick={() => setMediaFilter("all")}
            type="button"
          >
            <Database aria-hidden="true" size={16} />
            <span>All media</span>
            <small>{catalogResults.length}</small>
          </button>
          {mediaOptions.map(({ icon: Icon, label, value }) => (
            <button
              aria-pressed={mediaFilter === value}
              className="catalog-filter-button"
              key={value}
              onClick={() => setMediaFilter(value)}
              type="button"
            >
              <Icon aria-hidden="true" size={16} />
              <span>{label}</span>
              <small>{catalogResults.filter((result) => result.kind === value).length}</small>
            </button>
          ))}
        </fieldset>

        <fieldset className="catalog-filter-group catalog-source-filters">
          <legend>Sources</legend>
          {catalogSources.map((source) => (
            <label key={source.id}>
              <input
                checked={enabledSources.includes(source.id)}
                onChange={() => toggleSource(source.id)}
                type="checkbox"
              />
              <span>{source.label}</span>
              <small>{source.kinds.map((kind) => mediaKindLabels[kind]).join(" · ")}</small>
            </label>
          ))}
        </fieldset>

        <label className="catalog-language">
          <span>Language</span>
          <select defaultValue="any">
            <option value="any">Any language</option>
            <option value="en">English</option>
            <option value="ja">Japanese</option>
            <option value="pt">Portuguese</option>
          </select>
        </label>
      </aside>

      <section className="catalog-results" aria-label="Search results">
        <div className="catalog-searchbar">
          <Search aria-hidden="true" size={18} />
          <input
            aria-label="Search external catalogs"
            autoComplete="off"
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search titles, creators, ISBNs, or IDs"
            value={query}
          />
          <kbd>Enter</kbd>
        </div>

        <div className="catalog-results__heading">
          <div>
            <strong>{query ? "Catalog matches" : "Recommended matches"}</strong>
            <span>Mock results from {enabledSources.length} connected sources</span>
          </div>
          <small>{visibleResults.length} results</small>
        </div>

        <div className="catalog-result-list">
          {visibleResults.length ? (
            visibleResults.map((result) => {
              const coverShape = result.kind === "album" ? "square" : "portrait";
              return (
                <button
                  aria-pressed={selectedResult?.id === result.id}
                  className="catalog-result"
                  key={result.id}
                  onClick={() => setSelectedId(result.id)}
                  type="button"
                >
                  <div className="catalog-result__art" data-cover-shape={coverShape}>
                    <CoverArtwork artworkIndex={result.artworkIndex} variant={coverShape} />
                  </div>
                  <div className="catalog-result__copy">
                    <div className="catalog-result__title-row">
                      <strong>{result.title}</strong>
                      <span>{result.year}</span>
                    </div>
                    <span>{result.creator}</span>
                    <div className="catalog-result__tags">
                      <small>{mediaKindLabels[result.kind]}</small>
                      <small>{catalogSourceLabels[result.source]}</small>
                      {isResultInLibrary(result) ? (
                        <small data-duplicate>In your library</small>
                      ) : null}
                    </div>
                    <p>{result.description}</p>
                  </div>
                </button>
              );
            })
          ) : (
            <div className="catalog-empty">
              <Search aria-hidden="true" size={22} />
              <strong>No catalog matches</strong>
              <span>Try another query, media type, or source.</span>
              <button onClick={() => onSwitchToManual(query)} type="button">
                Create “{query || "Untitled entry"}” manually
              </button>
            </div>
          )}
        </div>
      </section>

      <aside className="catalog-preview" aria-label="Import preview">
        {selectedResult ? (
          <>
            <div className="catalog-preview__topline">
              <span>Import preview</span>
              <span className="catalog-preview__source">
                {catalogSourceLabels[selectedResult.source]}
              </span>
            </div>

            <div
              className="catalog-preview__art"
              data-cover-shape={selectedResult.kind === "album" ? "square" : "portrait"}
            >
              <CoverArtwork
                artworkIndex={selectedResult.artworkIndex}
                variant={selectedResult.kind === "album" ? "square" : "portrait"}
              />
            </div>

            <span className="catalog-preview__kind">{mediaKindLabels[selectedResult.kind]}</span>
            <h2>{selectedResult.title}</h2>
            <p className="catalog-preview__creator">
              {selectedResult.creator} · {selectedResult.year}
            </p>

            {selectedResultInLibrary && !addedIds.includes(selectedResult.id) ? (
              <div className="catalog-duplicate-notice">
                <CircleAlert aria-hidden="true" size={16} />
                <div>
                  <strong>Possible duplicate</strong>
                  <span>This title already exists in your library.</span>
                </div>
              </div>
            ) : null}

            <p className="catalog-preview__description">{selectedResult.description}</p>

            <dl className="catalog-preview__metadata">
              {selectedResult.metadata.map((item) => (
                <div key={item.label}>
                  <dt>{item.label}</dt>
                  <dd>{item.value}</dd>
                </div>
              ))}
            </dl>

            <label className="add-entry-field">
              <span>Edition</span>
              <select
                onChange={(event) =>
                  setSelectedEditions((current) => ({
                    ...current,
                    [selectedResult.id]: event.target.value,
                  }))
                }
                value={selectedEdition}
              >
                {selectedResult.editions.map((edition) => (
                  <option key={edition}>{edition}</option>
                ))}
              </select>
            </label>

            <fieldset className="catalog-status-picker">
              <legend>Add as</legend>
              {(
                [
                  ["planned", "Later"],
                  ["in-progress", "In progress"],
                  ["completed", "Complete"],
                ] as Array<[LibraryStatus, string]>
              ).map(([value, label]) => (
                <button
                  aria-pressed={status === value}
                  key={value}
                  onClick={() => setStatus(value)}
                  type="button"
                >
                  {label}
                </button>
              ))}
            </fieldset>

            <div className="catalog-preview__actions">
              <button
                className="button button--primary"
                disabled={
                  selectedResultInLibrary ||
                  addedIds.includes(selectedResult.id) ||
                  addEntry.isPending
                }
                onClick={addSelectedResult}
                type="button"
              >
                {addEntry.isPending ? (
                  "Adding…"
                ) : addedIds.includes(selectedResult.id) ? (
                  <>
                    <BadgeCheck aria-hidden="true" size={16} />
                    Added to library
                  </>
                ) : (
                  <>
                    <Plus aria-hidden="true" size={16} />
                    {selectedResultInLibrary ? "Already in library" : "Add to library"}
                  </>
                )}
              </button>
              {addEntry.isError ? (
                <span className="catalog-preview__error" role="alert">
                  {addEntry.error.message}
                </span>
              ) : null}
              <button
                className="catalog-manual-link"
                onClick={() => onSwitchToManual(query)}
                type="button"
              >
                Enter different metadata manually
              </button>
            </div>
          </>
        ) : null}
      </aside>
    </div>
  );
}
