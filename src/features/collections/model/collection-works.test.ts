import { describe, expect, it } from "vitest";
import type { Collection, LibraryWork } from "../../../domain/work";
import {
  collectionMatchesQuery,
  formatCollectionUpdated,
  resolveCollectionWorks,
} from "./collection-works";

const collection: Collection = {
  createdAt: "2026-08-20T12:00:00.000Z",
  description: "Slow evenings and quiet rooms.",
  entryIds: ["second:entry", "missing:entry", "first:entry"],
  id: "quiet-hours",
  name: "Quiet hours",
  updatedAt: "2026-08-27T12:00:00.000Z",
};

const works = [
  {
    artworkIndex: 0,
    creator: "First Creator",
    description: "",
    details: [],
    entryId: "first:entry",
    genres: [],
    id: "first",
    kind: "book",
    lastActivity: "Added today",
    status: "planned",
    title: "First Work",
  },
  {
    artworkIndex: 1,
    creator: "Second Creator",
    description: "",
    details: [],
    entryId: "second:entry",
    genres: [],
    id: "second",
    kind: "album",
    lastActivity: "Played today",
    status: "in-progress",
    title: "Second Work",
  },
] satisfies LibraryWork[];

describe("collection works", () => {
  it("resolves collection entries in their curated order", () => {
    expect(resolveCollectionWorks(collection, works).map((work) => work.id)).toEqual([
      "second",
      "first",
    ]);
  });

  it("matches collection metadata and included works", () => {
    expect(collectionMatchesQuery(collection, works, "quiet")).toBe(true);
    expect(collectionMatchesQuery(collection, works, "Second Creator")).toBe(true);
    expect(collectionMatchesQuery(collection, works, "documentary")).toBe(false);
  });

  it("formats recent collection changes conversationally", () => {
    expect(
      formatCollectionUpdated(collection.updatedAt, new Date("2026-08-28T20:00:00.000Z")),
    ).toBe("Updated yesterday");
  });
});
