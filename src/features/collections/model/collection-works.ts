import type { Collection, LibraryWork } from "../../../domain/work";

export function resolveCollectionWorks(
  collection: Collection,
  works: LibraryWork[],
): LibraryWork[] {
  const worksByEntryId = new Map(
    works.flatMap((work) => (work.entryId ? [[work.entryId, work] as const] : [])),
  );

  return collection.entryIds.flatMap((entryId) => {
    const work = worksByEntryId.get(entryId);
    return work ? [work] : [];
  });
}

export function collectionMatchesQuery(
  collection: Collection,
  works: LibraryWork[],
  query: string,
): boolean {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  if (!normalizedQuery) return true;

  const searchableValues = [
    collection.name,
    collection.description,
    ...resolveCollectionWorks(collection, works).flatMap((work) => [work.title, work.creator]),
  ];
  return searchableValues.some((value) => value.toLocaleLowerCase().includes(normalizedQuery));
}

export function formatCollectionUpdated(value: string, now = new Date()): string {
  const date = new Date(value);
  const days = Math.max(
    0,
    Math.round(
      (new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() -
        new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()) /
        86_400_000,
    ),
  );

  if (days === 0) return "Updated today";
  if (days === 1) return "Updated yesterday";
  if (days < 14) return `Updated ${days} days ago`;
  return `Updated ${date.toLocaleDateString("en-US", { month: "short", year: "numeric" })}`;
}
