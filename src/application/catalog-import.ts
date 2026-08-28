import type { LibraryStatus, LibraryWork } from "../domain/work";
import type { CatalogEditionCandidate, CatalogSearchResult } from "./catalog-search";
import type { AddLibraryEntryInput } from "./library-repository";

function normalizeIdentity(value: string): string {
  return value.trim().toLocaleLowerCase();
}

function distinctTitle(left: string | undefined, right: string): string | undefined {
  const value = left?.trim();
  return value && normalizeIdentity(value) !== normalizeIdentity(right) ? value : undefined;
}

export function isCatalogResultInLibrary(
  result: CatalogSearchResult,
  libraryWorks: LibraryWork[],
): boolean {
  const title = normalizeIdentity(result.title);
  const creator = normalizeIdentity(result.creator);
  const editionTitles = result.editions
    .map((edition) => edition.metadata.title)
    .filter((value): value is string => Boolean(value?.trim()))
    .map(normalizeIdentity);

  return libraryWorks.some(
    (work) =>
      normalizeIdentity(work.creator) === creator &&
      [normalizeIdentity(work.title), normalizeIdentity(work.alternateTitle ?? "")].some(
        (localTitle) => localTitle === title || editionTitles.includes(localTitle),
      ),
  );
}

export function catalogResultToLibraryInput(
  result: CatalogSearchResult,
  edition: CatalogEditionCandidate,
  status: LibraryStatus,
): AddLibraryEntryInput {
  const title = edition.metadata.title?.trim() || result.title;
  const alternateTitle = distinctTitle(result.title, title);

  return {
    alternateTitle,
    artworkSourceUrl:
      edition.artwork?.sourceUrl ??
      edition.artwork?.previewUrl ??
      result.artwork?.sourceUrl ??
      result.artwork?.previewUrl,
    creator: result.creator,
    contents: edition.contents
      ? {
          ...edition.contents,
          items: edition.contents.items.map((item) => ({
            ...item,
            state: status === "completed" ? "completed" : item.state,
          })),
        }
      : undefined,
    description: result.description,
    edition: {
      details: [
        { label: "Edition", value: edition.label },
        ...result.details.filter((item) => item.label !== "Edition"),
        ...edition.details.filter((item) => item.label !== "Edition"),
      ],
      label: edition.label,
      metadata: edition.metadata,
      provider: edition.provider ?? result.provider,
    },
    genres: result.genres,
    kind: result.kind,
    status,
    title,
    year: result.year,
  };
}
