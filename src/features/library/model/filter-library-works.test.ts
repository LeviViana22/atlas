import { describe, expect, it } from "vitest";
import { libraryWorks } from "../../../fixtures/library-works";
import { filterLibraryWorks } from "./filter-library-works";

describe("filterLibraryWorks", () => {
  it("matches titles and creators without regard to case", () => {
    const results = filterLibraryWorks(libraryWorks, {
      filter: "all",
      minimumRating: 0,
      query: "ELIAS NORTH",
      release: "all",
      sort: "recent",
      status: "all",
    });

    expect(results.map((work) => work.id)).toEqual(["nocturne-sessions"]);
  });

  it("combines media filtering with release-year sorting", () => {
    const results = filterLibraryWorks(libraryWorks, {
      filter: "book",
      minimumRating: 0,
      query: "",
      release: "all",
      sort: "year",
      status: "all",
    });

    expect(results.map((work) => work.id)).toEqual([
      "rooms-of-light",
      "northbound-line",
      "herbalists-archive",
    ]);
  });

  it("combines status, release, and rating refinements", () => {
    const results = filterLibraryWorks(libraryWorks, {
      filter: "all",
      minimumRating: 9,
      query: "",
      release: "2020s",
      sort: "recent",
      status: "completed",
    });

    expect(results.map((work) => work.id)).toEqual(["tidal-monuments", "blue-planetary"]);
  });
});
