import type { ActivityEventType, Collection, LibraryWork, WorkContents } from "../../domain/work";

export function cloneLibraryWork(work: LibraryWork): LibraryWork {
  return {
    ...work,
    details: work.details.map((detail) => ({ ...detail })),
    editionMetadata: work.editionMetadata
      ? {
          ...work.editionMetadata,
          catalogNumbers: [...work.editionMetadata.catalogNumbers],
          countries: [...work.editionMetadata.countries],
          identifiers: Object.fromEntries(
            Object.entries(work.editionMetadata.identifiers).map(([kind, values]) => [
              kind,
              [...values],
            ]),
          ),
          labels: [...work.editionMetadata.labels],
          languages: [...work.editionMetadata.languages],
          publishers: [...work.editionMetadata.publishers],
        }
      : undefined,
    genres: [...work.genres],
    progress: work.progress ? { ...work.progress } : undefined,
  };
}

export function cloneWorkContents(contents: WorkContents): WorkContents {
  return {
    ...contents,
    items: contents.items.map((item) => ({ ...item })),
  };
}

export function cloneCollection(collection: Collection): Collection {
  return { ...collection, entryIds: [...collection.entryIds] };
}

export function normalizeIdentity(value: string): string {
  return value.trim().toLocaleLowerCase();
}

export function slugify(value: string): string {
  const slug = value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return slug || "untitled-work";
}

const seedActivityDayOffsets = [3, 1, 0, 6, 1, 92, 150, 14] as const;

export function createSeedActivityDate(index: number): string {
  const date = new Date();
  date.setDate(date.getDate() - (seedActivityDayOffsets[index] ?? index * 3));
  date.setHours(Math.max(9, 19 - index), index % 2 === 0 ? 18 : 42, 0, 0);
  return date.toISOString();
}

export function getSeedActivity(work: LibraryWork): { label: string; type: ActivityEventType } {
  if (work.status === "completed") return { label: "Completed", type: "completed" };
  if (work.status === "in-progress") return { label: "Made progress", type: "progress" };
  return { label: "Added to library", type: "added" };
}
