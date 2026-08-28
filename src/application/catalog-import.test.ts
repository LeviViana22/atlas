import { describe, expect, it } from "vitest";
import type { LibraryWork } from "../domain/work";
import { catalogResultToLibraryInput, isCatalogResultInLibrary } from "./catalog-import";
import type { CatalogSearchResult } from "./catalog-search";

const catalogResult: CatalogSearchResult = {
  artwork: {
    placeholderIndex: 2,
    sourceUrl: "https://covers.openlibrary.org/b/id/42-L.jpg?default=false",
  },
  creator: "Mina Calder",
  description: "Essays about private spaces.",
  details: [{ label: "Pages", value: "288" }],
  editions: [
    {
      details: [{ label: "Language", value: "English" }],
      id: "hardcover",
      isHydrated: true,
      label: "Hardcover",
      metadata: {
        catalogNumbers: [],
        countries: [],
        identifiers: {},
        labels: [],
        languages: ["en"],
        publishers: [],
      },
    },
  ],
  genres: ["Essays"],
  key: "open-library:quiet-geometry",
  kind: "book",
  languages: ["en"],
  provider: { externalId: "quiet-geometry", providerId: "open-library" },
  title: "The Quiet Geometry",
  year: 2025,
};

describe("catalog import", () => {
  it("maps a normalized result without leaking provider response shapes", () => {
    const input = catalogResultToLibraryInput(catalogResult, catalogResult.editions[0], "planned");

    expect(input).toMatchObject({
      artworkSourceUrl: "https://covers.openlibrary.org/b/id/42-L.jpg?default=false",
      creator: "Mina Calder",
      edition: {
        details: [
          { label: "Edition", value: "Hardcover" },
          { label: "Pages", value: "288" },
          { label: "Language", value: "English" },
        ],
        label: "Hardcover",
        metadata: { identifiers: {}, languages: ["en"], publishers: [] },
        provider: { externalId: "quiet-geometry", providerId: "open-library" },
      },
      kind: "book",
      status: "planned",
      title: "The Quiet Geometry",
    });
  });

  it("prefers a localized edition title and cover while retaining the canonical title", () => {
    const localized = {
      ...catalogResult,
      title: "騎士団長殺し",
      editions: [
        {
          artwork: {
            sourceUrl: "https://covers.openlibrary.org/b/id/12498354-L.jpg?default=false",
          },
          details: [],
          id: "OL35887141M",
          isHydrated: true,
          label: "Killing Commendatore · English",
          metadata: {
            catalogNumbers: [],
            countries: [],
            identifiers: { "ISBN-13": ["9780525520047"] },
            labels: [],
            languages: ["en"],
            publishers: ["Alfred A. Knopf"],
            title: "Killing Commendatore",
          },
        },
      ],
    } satisfies CatalogSearchResult;

    const input = catalogResultToLibraryInput(localized, localized.editions[0], "planned");

    expect(input.title).toBe("Killing Commendatore");
    expect(input.alternateTitle).toBe("騎士団長殺し");
    expect(input.artworkSourceUrl).toContain("12498354-L.jpg");
    expect(input.edition?.metadata.identifiers["ISBN-13"]).toEqual(["9780525520047"]);
  });

  it("detects a local duplicate without a catalog-owned in-library flag", () => {
    const work = {
      creator: "  MINA CALDER ",
      title: "the quiet geometry",
    } as LibraryWork;

    expect(isCatalogResultInLibrary(catalogResult, [work])).toBe(true);
    expect(isCatalogResultInLibrary({ ...catalogResult, title: "Another Book" }, [work])).toBe(
      false,
    );
  });

  it("carries a hydrated album tracklist into the local import", () => {
    const album = {
      ...catalogResult,
      creator: "Miles Davis",
      kind: "album" as const,
      title: "Kind of Blue",
      editions: [
        {
          ...catalogResult.editions[0],
          contents: {
            heading: "Track list",
            summary: "1 track · 9:22",
            items: [
              {
                id: "recording-so-what",
                index: "A1",
                length: "9:22",
                state: "upcoming" as const,
                title: "So What",
              },
            ],
          },
        },
      ],
    } satisfies CatalogSearchResult;

    const input = catalogResultToLibraryInput(album, album.editions[0], "completed");

    expect(input.contents?.heading).toBe("Track list");
    expect(input.contents?.items[0].title).toBe("So What");
    expect(input.contents?.items[0].state).toBe("completed");
  });
});
