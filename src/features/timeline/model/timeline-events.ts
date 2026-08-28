import type { ActivityEvent, ActivityEventType } from "../../../domain/work";

export type TimelineFilter = "added" | "all" | "completed" | "favorites" | "progress";

export interface TimelineGroup {
  dateKey: string;
  events: ActivityEvent[];
  label: string;
}

function matchesFilter(type: ActivityEventType, filter: TimelineFilter): boolean {
  if (filter === "all") return true;
  if (filter === "favorites") return type === "favorited" || type === "unfavorited";
  if (filter === "progress") return type === "progress" || type === "started";
  return type === filter;
}

function getLocalDateKey(value: string): string {
  const date = new Date(value);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

export function formatTimelineDate(value: string, now = new Date()): string {
  const date = new Date(value);
  const dayDifference = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000);

  if (dayDifference === 0) return "Today";
  if (dayDifference === 1) return "Yesterday";

  return date.toLocaleDateString("en-US", {
    day: "numeric",
    month: "long",
    weekday: "long",
    year: date.getFullYear() === now.getFullYear() ? undefined : "numeric",
  });
}

export function formatTimelineTime(value: string): string {
  return new Date(value).toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function filterTimelineEvents(
  events: ActivityEvent[],
  filter: TimelineFilter,
): ActivityEvent[] {
  return events.filter((event) => matchesFilter(event.type, filter));
}

export function groupTimelineEvents(events: ActivityEvent[], now = new Date()): TimelineGroup[] {
  const groups = new Map<string, ActivityEvent[]>();

  for (const event of events) {
    const key = getLocalDateKey(event.occurredAt);
    groups.set(key, [...(groups.get(key) ?? []), event]);
  }

  return [...groups.entries()]
    .sort(([first], [second]) => second.localeCompare(first))
    .map(([dateKey, groupedEvents]) => ({
      dateKey,
      events: [...groupedEvents].sort(
        (first, second) => Date.parse(second.occurredAt) - Date.parse(first.occurredAt),
      ),
      label: formatTimelineDate(groupedEvents[0].occurredAt, now),
    }));
}

export function countTimelineEvents(events: ActivityEvent[], filter: TimelineFilter): number {
  return filterTimelineEvents(events, filter).length;
}
