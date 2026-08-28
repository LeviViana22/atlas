import { describe, expect, it } from "vitest";
import type { ActivityEvent, LibraryWork } from "../../../domain/work";
import { createLibraryInsights } from "./library-insights";

const works = [
  {
    artworkIndex: 0,
    creator: "Author One",
    description: "",
    details: [],
    favorite: true,
    genres: [],
    id: "one",
    kind: "book",
    lastActivity: "Finished today",
    rating: 10,
    status: "completed",
    title: "One",
  },
  {
    artworkIndex: 1,
    creator: "Author Two",
    description: "",
    details: [],
    genres: [],
    id: "two",
    kind: "book",
    lastActivity: "Read today",
    rating: 8,
    status: "in-progress",
    title: "Two",
  },
  {
    artworkIndex: 2,
    creator: "Director",
    description: "",
    details: [],
    genres: [],
    id: "three",
    kind: "movie",
    lastActivity: "Added today",
    status: "planned",
    title: "Three",
  },
] satisfies LibraryWork[];

const events: ActivityEvent[] = [
  {
    entryId: "one:entry",
    id: "recent",
    label: "Completed",
    occurredAt: "2026-08-20T12:00:00.000Z",
    type: "completed",
  },
  {
    entryId: "two:entry",
    id: "older",
    label: "Made progress",
    occurredAt: "2026-05-10T12:00:00.000Z",
    type: "progress",
  },
];

describe("library insights", () => {
  it("summarizes ratings, statuses, favorites, and media balance", () => {
    const insights = createLibraryInsights(works, events, new Date("2026-08-28T20:00:00.000Z"));

    expect(insights.averageRating).toBe(9);
    expect(insights.ratedCount).toBe(2);
    expect(insights.favoriteCount).toBe(1);
    expect(insights.media[0]).toMatchObject({ count: 2, key: "book", percentage: 67 });
    expect(insights.statuses.map((item) => item.count)).toEqual([1, 1, 1]);
  });

  it("creates a six-month activity rhythm and ranked shelf", () => {
    const insights = createLibraryInsights(works, events, new Date("2026-08-28T20:00:00.000Z"));

    expect(insights.activityMonths.map((month) => month.label)).toEqual([
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
    ]);
    expect(insights.activityMonths.map((month) => month.count)).toEqual([0, 0, 1, 0, 0, 1]);
    expect(insights.recentEventCount).toBe(1);
    expect(insights.topRated.map((work) => work.id)).toEqual(["one", "two"]);
  });
});
