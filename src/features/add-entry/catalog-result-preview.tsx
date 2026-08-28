import { BadgeCheck, CircleAlert, Plus } from "lucide-react";
import type {
  CatalogEditionCandidate,
  CatalogSearchResult,
} from "../../application/catalog-search";
import { SelectField } from "../../components/ui/select-field";
import { editionMetadataDetails } from "../../domain/edition-metadata";
import type { LibraryStatus } from "../../domain/work";
import { mediaKindLabels } from "../../domain/work";
import { CatalogCoverArtwork } from "./catalog-cover-artwork";

interface CatalogResultPreviewProps {
  addError?: Error | null;
  isAdded: boolean;
  isAdding: boolean;
  isDuplicate: boolean;
  isPreparingEdition: boolean;
  isPreparingResult: boolean;
  onAdd: () => void;
  onEditionChange: (edition: CatalogEditionCandidate) => void;
  onStatusChange: (status: LibraryStatus) => void;
  onSwitchToManual: (title?: string) => void;
  providerLabel: string;
  preparationError?: Error | null;
  result?: CatalogSearchResult;
  selectedEdition?: CatalogEditionCandidate;
  status: LibraryStatus;
}

const statusOptions: Array<[LibraryStatus, string]> = [
  ["planned", "Later"],
  ["in-progress", "In progress"],
  ["completed", "Complete"],
];

export function CatalogResultPreview({
  addError,
  isAdded,
  isAdding,
  isDuplicate,
  isPreparingEdition,
  isPreparingResult,
  onAdd,
  onEditionChange,
  onStatusChange,
  onSwitchToManual,
  providerLabel,
  preparationError,
  result,
  selectedEdition,
  status,
}: CatalogResultPreviewProps) {
  if (!result || !selectedEdition) {
    return <aside className="catalog-preview" aria-label="Import preview" />;
  }

  const coverShape = result.kind === "album" ? "square" : "portrait";
  const displayTitle = selectedEdition.metadata.title?.trim() || result.title;
  const artwork = selectedEdition.artwork ?? result.artwork;
  const editionMetadata = editionMetadataDetails(selectedEdition.metadata, result.kind);
  const structuredLabels = new Set(editionMetadata.map((item) => item.label.toLocaleLowerCase()));
  if (Object.keys(selectedEdition.metadata.identifiers).length) structuredLabels.add("isbn");
  const visibleDetails = [
    ...result.details.filter((item) => !structuredLabels.has(item.label.toLocaleLowerCase())),
    ...editionMetadata,
  ];

  return (
    <aside className="catalog-preview" aria-label="Import preview">
      <div className="catalog-preview__topline">
        <span>Import preview</span>
        <span className="catalog-preview__source">{providerLabel}</span>
      </div>

      <div className="catalog-preview__art" data-cover-shape={coverShape}>
        <CatalogCoverArtwork artwork={artwork} title={displayTitle} variant={coverShape} />
      </div>

      <span className="catalog-preview__kind">{mediaKindLabels[result.kind]}</span>
      <h2>{displayTitle}</h2>
      {selectedEdition.metadata.subtitle ? (
        <p className="catalog-preview__subtitle">{selectedEdition.metadata.subtitle}</p>
      ) : null}
      <p className="catalog-preview__creator">
        {result.creator} · {result.year}
      </p>

      {isDuplicate && !isAdded ? (
        <div className="catalog-duplicate-notice">
          <CircleAlert aria-hidden="true" size={16} />
          <div>
            <strong>Possible duplicate</strong>
            <span>This title already exists in your library.</span>
          </div>
        </div>
      ) : null}

      {result.description ? (
        <p className="catalog-preview__description">{result.description}</p>
      ) : null}

      <dl className="catalog-preview__metadata">
        {visibleDetails.map((item) => (
          <div key={item.label}>
            <dt>{item.label}</dt>
            <dd>{item.value}</dd>
          </div>
        ))}
      </dl>

      <SelectField
        className="add-entry-field"
        label="Edition"
        onValueChange={(editionId) => {
          const edition = result.editions.find((item) => item.id === editionId);
          if (edition) onEditionChange(edition);
        }}
        options={result.editions.map((edition) => ({
          label: edition.label,
          value: edition.id,
        }))}
        value={selectedEdition.id}
      />

      <fieldset className="catalog-status-picker">
        <legend>Add as</legend>
        {statusOptions.map(([value, label]) => (
          <button
            aria-pressed={status === value}
            key={value}
            onClick={() => onStatusChange(value)}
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
            isDuplicate ||
            isAdded ||
            isAdding ||
            isPreparingEdition ||
            isPreparingResult ||
            Boolean(preparationError)
          }
          onClick={onAdd}
          type="button"
        >
          {isPreparingResult ? (
            "Loading releases…"
          ) : isPreparingEdition ? (
            "Loading edition…"
          ) : isAdding ? (
            "Adding…"
          ) : isAdded ? (
            <>
              <BadgeCheck aria-hidden="true" size={16} />
              Added to library
            </>
          ) : (
            <>
              <Plus aria-hidden="true" size={16} />
              {isDuplicate ? "Already in library" : "Add to library"}
            </>
          )}
        </button>
        {addError ? (
          <span className="catalog-preview__error" role="alert">
            {addError.message}
          </span>
        ) : null}
        {preparationError ? (
          <span className="catalog-preview__error" role="alert">
            {preparationError.message}
          </span>
        ) : null}
        <button
          className="catalog-manual-link"
          onClick={() => onSwitchToManual(displayTitle)}
          type="button"
        >
          Enter different metadata manually
        </button>
      </div>
    </aside>
  );
}
