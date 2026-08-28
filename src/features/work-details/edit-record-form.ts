import type { EditLibraryRecordInput } from "../../application/library-repository";
import type {
  LibraryStatus,
  LibraryWork,
  MediaKind,
  WorkDetail,
  WorkProgress,
} from "../../domain/work";

export type EditRecordSection = "work" | "edition" | "personal";

export interface EditRecordDetail extends WorkDetail {
  id: string;
}

export interface EditRecordFormState {
  alternateTitle: string;
  creator: string;
  description: string;
  details: EditRecordDetail[];
  editionCatalogNumbers: string;
  editionCountries: string;
  editionIdentifiers: Record<string, string[]>;
  editionLabel: string;
  editionLabels: string;
  editionLanguages: string;
  editionPageCount: string;
  editionPhysicalFormat: string;
  editionPublishers: string;
  editionReleaseDate: string;
  editionReleaseStatus: string;
  editionSubtitle: string;
  editionTitle: string;
  editionTrackCount: string;
  favorite: boolean;
  genres: string;
  isbn10: string;
  isbn13: string;
  barcode: string;
  kind: MediaKind;
  progressCurrent: string;
  progressTotal: string;
  progressUnit: WorkProgress["unit"];
  rating: string;
  status: LibraryStatus;
  title: string;
  year: string;
}

export type EditRecordChange = <Key extends keyof EditRecordFormState>(
  key: Key,
  value: EditRecordFormState[Key],
) => void;

export function createEditRecordForm(work: LibraryWork): EditRecordFormState {
  const edition = work.editionMetadata;
  return {
    alternateTitle: work.alternateTitle ?? "",
    creator: work.creator,
    description: work.description,
    details: work.details
      .filter((detail) => detail.label.toLocaleLowerCase() !== "edition")
      .map((detail) => ({ ...detail, id: createDetailId() })),
    editionCatalogNumbers: edition?.catalogNumbers.join(", ") ?? "",
    editionCountries: edition?.countries.join(", ") ?? "",
    editionIdentifiers: structuredClone(edition?.identifiers ?? {}),
    editionLabel: work.editionLabel ?? "Default edition",
    editionLabels: edition?.labels.join(", ") ?? "",
    editionLanguages: edition?.languages.join(", ") ?? "",
    editionPageCount: String(edition?.pageCount ?? ""),
    editionPhysicalFormat: edition?.physicalFormat ?? "",
    editionPublishers: edition?.publishers.join(", ") ?? "",
    editionReleaseDate: edition?.releaseDate ?? "",
    editionReleaseStatus: edition?.releaseStatus ?? "",
    editionSubtitle: edition?.subtitle ?? "",
    editionTitle: edition?.title ?? "",
    editionTrackCount: String(edition?.trackCount ?? ""),
    favorite: work.favorite ?? false,
    genres: work.genres.join(", "),
    isbn10: edition?.identifiers["ISBN-10"]?.join(", ") ?? "",
    isbn13: edition?.identifiers["ISBN-13"]?.join(", ") ?? "",
    barcode: edition?.identifiers.Barcode?.join(", ") ?? "",
    kind: work.kind,
    progressCurrent: String(work.progress?.current ?? ""),
    progressTotal: String(work.progress?.total ?? ""),
    progressUnit: work.progress?.unit ?? defaultProgressUnit(work.kind),
    rating: String(work.rating ?? ""),
    status: work.status,
    title: work.title,
    year: String(work.year ?? ""),
  };
}

export function toEditLibraryRecordInput(
  form: EditRecordFormState,
  work: LibraryWork,
): EditLibraryRecordInput {
  const title = form.title.trim();
  const creator = form.creator.trim();
  if (!title) throw new Error("Title is required.");
  if (!creator) throw new Error("Creator is required.");

  const year = parseOptionalNumber(form.year, "Release year");
  if (year !== undefined && (!Number.isInteger(year) || year < 0 || year > 9999)) {
    throw new Error("Release year must be between 0 and 9999.");
  }

  const rating = parseOptionalNumber(form.rating, "Rating");
  if (rating !== undefined && (rating < 0 || rating > 10)) {
    throw new Error("Rating must be between 0 and 10.");
  }

  const current = parseOptionalNumber(form.progressCurrent, "Current progress");
  const total = parseOptionalNumber(form.progressTotal, "Total progress");
  if ((current === undefined) !== (total === undefined)) {
    throw new Error("Enter both current and total progress, or leave both empty.");
  }
  if (current !== undefined && total !== undefined && (current < 0 || total <= 0)) {
    throw new Error("Progress must have a positive total and a current value of zero or more.");
  }
  if (current !== undefined && total !== undefined && current > total) {
    throw new Error("Current progress cannot be greater than the total.");
  }

  const details = form.details
    .map((detail) => ({ label: detail.label.trim(), value: detail.value.trim() }))
    .filter((detail) => detail.label || detail.value);
  if (details.some((detail) => !detail.label || !detail.value)) {
    throw new Error("Every edition detail needs both a label and a value.");
  }

  const pageCount = parseOptionalNumber(form.editionPageCount, "Page count");
  if (pageCount !== undefined && (!Number.isInteger(pageCount) || pageCount <= 0)) {
    throw new Error("Page count must be a positive whole number.");
  }
  const trackCount = parseOptionalNumber(form.editionTrackCount, "Track count");
  if (trackCount !== undefined && (!Number.isInteger(trackCount) || trackCount <= 0)) {
    throw new Error("Track count must be a positive whole number.");
  }
  const identifiers = { ...form.editionIdentifiers };
  setIdentifierValues(identifiers, "ISBN-10", form.isbn10);
  setIdentifierValues(identifiers, "ISBN-13", form.isbn13);
  setIdentifierValues(identifiers, "Barcode", form.barcode, false);

  return {
    metadata: {
      alternateTitle: form.alternateTitle.trim() || undefined,
      creator,
      description: form.description.trim(),
      edition: {
        details,
        label: form.editionLabel.trim() || "Default edition",
        metadata: {
          catalogNumbers: normalizeList(form.editionCatalogNumbers),
          countries: normalizeList(form.editionCountries),
          identifiers,
          labels: normalizeList(form.editionLabels),
          languages: normalizeList(form.editionLanguages),
          pageCount,
          physicalFormat: form.editionPhysicalFormat.trim() || undefined,
          publishers: normalizeList(form.editionPublishers),
          releaseDate: form.editionReleaseDate.trim() || undefined,
          releaseStatus: form.editionReleaseStatus.trim() || undefined,
          subtitle: form.editionSubtitle.trim() || undefined,
          title: form.editionTitle.trim() || undefined,
          trackCount,
        },
      },
      genres: normalizeGenres(form.genres),
      kind: form.kind,
      title,
      year,
    },
    personal: {
      clearProgress: current === undefined && Boolean(work.progress),
      clearRating: rating === undefined && work.rating !== undefined,
      favorite: form.favorite,
      progress:
        current !== undefined && total !== undefined
          ? { current, total, unit: form.progressUnit }
          : undefined,
      rating,
      status: form.status,
    },
  };
}

function parseOptionalNumber(value: string, label: string): number | undefined {
  if (!value.trim()) return undefined;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) throw new Error(`${label} must be a number.`);
  return parsed;
}

function normalizeGenres(value: string): string[] {
  return normalizeList(value);
}

function normalizeList(value: string): string[] {
  const seen = new Set<string>();
  return value
    .split(/[,\n]/)
    .map((genre) => genre.trim())
    .filter((genre) => {
      const identity = genre.toLocaleLowerCase();
      if (!identity || seen.has(identity)) return false;
      seen.add(identity);
      return true;
    });
}

function setIdentifierValues(
  identifiers: Record<string, string[]>,
  kind: string,
  input: string,
  normalize = true,
) {
  const values = normalizeList(input).map((value) =>
    normalize ? value.replace(/[-\s]/g, "").toUpperCase() : value,
  );
  if (values.length) identifiers[kind] = values;
  else delete identifiers[kind];
}

function defaultProgressUnit(kind: MediaKind): WorkProgress["unit"] {
  if (kind === "album") return "tracks";
  if (kind === "book") return "pages";
  if (kind === "manga") return "chapters";
  if (kind === "anime" || kind === "series") return "episodes";
  return "hours";
}

let detailSequence = 0;

export function createDetailId(): string {
  detailSequence += 1;
  return `record-detail-${detailSequence}`;
}
