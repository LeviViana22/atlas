import { describe, expect, it } from "vitest";
import type { ActivityEvent } from "../../../domain/work";
import { filterTimelineEvents, formatTimelineDate, groupTimelineEvents } from "./timeline-events";

const events: ActivityEvent[] = [
  {
    entryId: "one",
    id: "one",
    label: "Made progress",
    occurredAt: "2026-08-28T15:00:00.000Z",
    type: "progress",
  },
  {
    entryId: "two",
    id: "two",
    label: "Completed",
    occurredAt: "2026-08-27T18:00:00.000Z",
    type: "completed",
  },
  {
    entryId: "three",
    id: "three",
    label: "Added to favorites",
    occurredAt: "2026-08-27T10:00:00.000Z",
    type: "favorited",
  },
];

describe("timeline events", () => {
  it("groups events by local day in reverse chronological order", () => {
    const groups = groupTimelineEvents(events, new Date("2026-08-28T20:00:00.000Z"));

    expect(groups).toHaveLength(2);
    expect(groups[0].label).toBe("Today");
    expect(groups[1].label).toBe("Yesterday");
    expect(groups[1].events.map((event) => event.id)).toEqual(["two", "three"]);
  });

  it("combines favorite and progress event families", () => {
    expect(filterTimelineEvents(events, "favorites").map((event) => event.id)).toEqual(["three"]);
    expect(filterTimelineEvents(events, "progress").map((event) => event.id)).toEqual(["one"]);
  });

  it("formats older dates without repeating the current year", () => {
    const label = formatTimelineDate(
      "2026-08-24T12:00:00.000Z",
      new Date("2026-08-28T20:00:00.000Z"),
    );

    expect(label).toContain("August");
    expect(label).not.toContain("2026");
  });
});
