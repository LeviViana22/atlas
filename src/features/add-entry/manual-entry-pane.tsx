import { isTauri } from "@tauri-apps/api/core";
import { BadgeCheck, FilePlus2, ImagePlus, Link2, Search, Sparkles } from "lucide-react";
import { useState } from "react";
import { CoverArtwork } from "../../components/media/cover-artwork";
import type { EditionMetadata, LibraryStatus, MediaKind } from "../../domain/work";
import { mediaKindLabels, statusLabels } from "../../domain/work";
import { useAddLibraryEntry } from "../../hooks/use-library-data";
import { selectCoverFile } from "../../infrastructure/tauri/select-cover-file";
import { creatorLabels, manualFieldSets } from "./manual-entry-data";
import { mediaOptions } from "./media-options";

interface ManualEntryPaneProps {
  initialTitle: string;
  onSwitchToSearch: () => void;
}

export function ManualEntryPane({ initialTitle, onSwitchToSearch }: ManualEntryPaneProps) {
  const createEntry = useAddLibraryEntry();
  const [coverError, setCoverError] = useState<string | null>(null);
  const [coverPath, setCoverPath] = useState<string | null>(null);
  const [created, setCreated] = useState(false);
  const [creator, setCreator] = useState("");
  const [description, setDescription] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [genres, setGenres] = useState("");
  const [kind, setKind] = useState<MediaKind>("book");
  const [status, setStatus] = useState<LibraryStatus>("planned");
  const [title, setTitle] = useState(initialTitle);
  const [year, setYear] = useState("");
  const canCreate = Boolean(title.trim() && creator.trim());
  const completedCoreFields = [title, creator, year, genres, description].filter((value) =>
    value.trim(),
  ).length;
  const desktop = isTauri();

  const chooseCover = async () => {
    if (!desktop) return;
    setCoverError(null);
    try {
      const selected = await selectCoverFile();
      if (selected) {
        setCoverPath(selected);
        setCreated(false);
      }
    } catch (cause) {
      setCoverError(cause instanceof Error ? cause.message : "Atlas could not open this image.");
    }
  };

  const setDetailField = (name: string, value: string) => {
    setFields((current) => ({ ...current, [name]: value }));
    setCreated(false);
  };

  return (
    <div className="manual-workspace">
      <aside className="manual-media-rail" aria-label="Choose media type">
        <span>Media type</span>
        {mediaOptions.map(({ icon: Icon, label, value }) => (
          <button
            aria-pressed={kind === value}
            key={value}
            onClick={() => {
              setKind(value);
              setCreated(false);
            }}
            type="button"
          >
            <Icon aria-hidden="true" size={17} />
            {label}
          </button>
        ))}
      </aside>

      <form
        className="manual-entry-form"
        id="manual-entry-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (!canCreate) return;

          const details = [
            { label: creatorLabels[kind], value: creator.trim() },
            ...manualFieldSets[kind].flatMap((field) => {
              const value = fields[`${kind}-${field.name}`]?.trim();
              return value ? [{ label: field.label, value }] : [];
            }),
          ];
          const editionLabel =
            fields[`${kind}-edition`]?.trim() ||
            fields[`${kind}-releaseType`]?.trim() ||
            "Manual entry";

          createEntry.mutate(
            {
              artworkSourcePath: coverPath ?? undefined,
              creator,
              description,
              edition: {
                details,
                label: editionLabel,
                metadata: createManualEditionMetadata(kind, fields, year),
              },
              genres: genres
                .split(",")
                .map((genre) => genre.trim())
                .filter(Boolean),
              kind,
              status,
              suggestedId: title,
              title,
              year: year ? Number(year) : undefined,
            },
            { onSuccess: () => setCreated(true) },
          );
        }}
      >
        <section className="manual-form-section manual-form-section--intro">
          <div>
            <span className="eyebrow">New {mediaKindLabels[kind]}</span>
            <h2>Core information</h2>
            <p>Start with what identifies this work. Everything else can be refined later.</p>
          </div>
          <button className="manual-search-return" onClick={onSwitchToSearch} type="button">
            <Search aria-hidden="true" size={15} />
            Search catalogs instead
          </button>
        </section>

        <section className="manual-form-section manual-basics-grid">
          <button
            className="manual-cover-upload"
            disabled={!desktop}
            onClick={chooseCover}
            type="button"
          >
            {coverPath ? (
              <CoverArtwork
                artworkPath={coverPath}
                className="manual-cover-upload__preview"
                title={title}
                variant={kind === "album" ? "square" : "portrait"}
              />
            ) : (
              <>
                <ImagePlus aria-hidden="true" size={24} />
                <strong>Add cover</strong>
                <span>JPG, PNG, or WebP</span>
              </>
            )}
          </button>
          {coverError ? (
            <span className="manual-cover-error" role="alert">
              {coverError}
            </span>
          ) : null}

          <div className="manual-core-fields">
            <label className="add-entry-field add-entry-field--wide">
              <span>Title *</span>
              <input
                onChange={(event) => {
                  setTitle(event.target.value);
                  setCreated(false);
                }}
                placeholder="Work title"
                required
                value={title}
              />
            </label>
            <label className="add-entry-field">
              <span>{creatorLabels[kind]} *</span>
              <input
                onChange={(event) => {
                  setCreator(event.target.value);
                  setCreated(false);
                }}
                placeholder={creatorLabels[kind]}
                required
                value={creator}
              />
            </label>
            <label className="add-entry-field">
              <span>Release year</span>
              <input
                inputMode="numeric"
                max="2100"
                min="1000"
                onChange={(event) => {
                  setYear(event.target.value);
                  setCreated(false);
                }}
                placeholder="2026"
                type="number"
                value={year}
              />
            </label>
            <label className="add-entry-field add-entry-field--wide">
              <span>Genres</span>
              <input
                onChange={(event) => {
                  setGenres(event.target.value);
                  setCreated(false);
                }}
                placeholder="Separate genres with commas"
                value={genres}
              />
            </label>
          </div>
        </section>

        <section className="manual-form-section">
          <div className="manual-section-heading">
            <div>
              <span className="eyebrow">Media details</span>
              <h2>{mediaKindLabels[kind]} metadata</h2>
            </div>
            <small>Fields adapt to the selected media type</small>
          </div>
          <div className="manual-detail-grid">
            {manualFieldSets[kind].map((field) => (
              <label className="add-entry-field" key={field.name}>
                <span>{field.label}</span>
                <input
                  min={field.type === "number" ? "0" : undefined}
                  onChange={(event) => setDetailField(`${kind}-${field.name}`, event.target.value)}
                  placeholder={field.placeholder}
                  type={field.type ?? "text"}
                  value={fields[`${kind}-${field.name}`] ?? ""}
                />
              </label>
            ))}
          </div>
        </section>

        <section className="manual-form-section">
          <label className="add-entry-field">
            <span>Description</span>
            <textarea
              onChange={(event) => {
                setDescription(event.target.value);
                setCreated(false);
              }}
              placeholder="A concise summary or your own description…"
              rows={5}
              value={description}
            />
          </label>
        </section>

        <section className="manual-form-section manual-identifiers">
          <div>
            <Link2 aria-hidden="true" size={18} />
            <div>
              <strong>External identifiers</strong>
              <span>Link provider IDs later to enrich or refresh metadata.</span>
            </div>
          </div>
          <button type="button">Add identifier</button>
        </section>
      </form>

      <aside className="manual-summary" aria-label="Entry summary">
        <div>
          <span className="eyebrow">Entry summary</span>
          <h2>{title.trim() || "Untitled entry"}</h2>
          <p>
            {creator.trim() || creatorLabels[kind]} · {year || "Year unknown"}
          </p>
        </div>

        <div className="manual-completeness">
          <div>
            <span>Core metadata</span>
            <strong>{completedCoreFields}/5</strong>
          </div>
          <div
            aria-label={`Core metadata completeness: ${completedCoreFields} of 5`}
            role="progressbar"
          >
            <span style={{ width: `${completedCoreFields * 20}%` }} />
          </div>
        </div>

        <fieldset className="manual-status-picker">
          <legend>Library status</legend>
          {(["planned", "in-progress", "completed"] as LibraryStatus[]).map((value) => (
            <button
              aria-pressed={status === value}
              key={value}
              onClick={() => setStatus(value)}
              type="button"
            >
              {statusLabels[value]}
            </button>
          ))}
        </fieldset>

        <div className="manual-local-files">
          <FilePlus2 aria-hidden="true" size={18} />
          <div>
            <strong>Local content</strong>
            <span>Attach files after creating the entry.</span>
          </div>
          <small>Coming later</small>
        </div>

        <div className="manual-summary__note">
          <Sparkles aria-hidden="true" size={16} />
          <span>Only the title and {creatorLabels[kind].toLowerCase()} are required.</span>
        </div>

        <button
          className="button button--primary manual-create-button"
          disabled={!canCreate || createEntry.isPending}
          form="manual-entry-form"
          type="submit"
        >
          {createEntry.isPending ? (
            "Creating…"
          ) : created ? (
            <>
              <BadgeCheck aria-hidden="true" size={16} />
              Entry created
            </>
          ) : (
            "Create entry"
          )}
        </button>
        {createEntry.isError ? (
          <span className="catalog-preview__error" role="alert">
            {createEntry.error.message}
          </span>
        ) : null}
      </aside>
    </div>
  );
}

function createManualEditionMetadata(
  kind: MediaKind,
  fields: Record<string, string>,
  year: string,
): EditionMetadata {
  if (kind !== "book") {
    return {
      catalogNumbers: [],
      countries: [],
      identifiers: {},
      labels: [],
      languages: [],
      publishers: [],
    };
  }

  const isbn = fields["book-isbn"]?.replace(/[-\s]/g, "").toUpperCase();
  const identifiers: Record<string, string[]> = {};
  if (isbn?.length === 10) identifiers["ISBN-10"] = [isbn];
  if (isbn?.length === 13) identifiers["ISBN-13"] = [isbn];
  const pages = Number(fields["book-pages"]);
  const publisher = fields["book-publisher"]?.trim();

  return {
    catalogNumbers: [],
    countries: [],
    identifiers,
    labels: [],
    languages: [],
    pageCount: Number.isFinite(pages) && pages > 0 ? pages : undefined,
    physicalFormat: fields["book-edition"]?.trim() || undefined,
    publishers: publisher ? [publisher] : [],
    releaseDate: year.trim() || undefined,
  };
}
