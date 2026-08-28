import type { AddLibraryEntryInput } from "../../../application/library-repository";
import type { LibraryStatus } from "../../../domain/work";
import type { CatalogResult } from "../add-entry-data";

export function catalogResultToLibraryInput(
  result: CatalogResult,
  edition: string,
  status: LibraryStatus,
): AddLibraryEntryInput {
  return {
    artworkIndex: result.artworkIndex,
    creator: result.creator,
    description: result.description,
    edition: {
      details: [
        { label: "Edition", value: edition },
        ...result.metadata.filter((item) => item.label !== "Edition"),
      ],
      label: edition,
      provider: {
        externalId: result.id,
        providerId: result.source,
      },
    },
    genres: result.genres,
    kind: result.kind,
    status,
    suggestedId: result.id.replace(/-catalog$/, ""),
    title: result.title,
    year: result.year,
  };
}
