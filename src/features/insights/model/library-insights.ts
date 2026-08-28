import type { ActivityEvent, LibraryStatus, LibraryWork, MediaKind } from "../../../domain/work";
import { mediaKindLabels, statusLabels } from "../../../domain/work";

export interface InsightBreakdownItem<T extends string> {
  count: number;
  key: T;
  label: string;
  percentage: number;
}

export interface InsightMonth {
  count: number;
  key: string;
  label: string;
}

export interface LibraryInsights {
  activityMonths: InsightMonth[];
  averageRating: number | null;
  favoriteCount: number;
  media: InsightBreakdownItem<MediaKind>[];
  ratedCount: number;
  recentEventCount: number;
  statuses: InsightBreakdownItem<LibraryStatus>[];
  topRated: LibraryWork[];
  totalWorks: number;
}

const mediaKinds: MediaKind[] = ["book", "manga", "anime", "movie", "series", "album", "game"];
const statuses: LibraryStatus[] = ["completed", "in-progress", "planned"];

function percentage(count: number, total: number): number {
  return total ? Math.round((count / total) * 100) : 0;
}

function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function createActivityMonths(events: ActivityEvent[], now: Date): InsightMonth[] {
  const eventCounts = new Map<string, number>();
  for (const event of events) {
    const key = monthKey(new Date(event.occurredAt));
    eventCounts.set(key, (eventCounts.get(key) ?? 0) + 1);
  }

  return Array.from({ length: 6 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (5 - index), 1);
    const key = monthKey(date);
    return {
      count: eventCounts.get(key) ?? 0,
      key,
      label: date.toLocaleDateString("en-US", { month: "short" }),
    };
  });
}

export function createLibraryInsights(
  works: LibraryWork[],
  events: ActivityEvent[],
  now = new Date(),
): LibraryInsights {
  const ratings = works.flatMap((work) => (work.rating ? [work.rating] : []));
  const thirtyDaysAgo = new Date(now);
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const media = mediaKinds
    .map((kind) => {
      const count = works.filter((work) => work.kind === kind).length;
      return {
        count,
        key: kind,
        label: mediaKindLabels[kind],
        percentage: percentage(count, works.length),
      };
    })
    .filter((item) => item.count)
    .sort((first, second) => second.count - first.count || first.label.localeCompare(second.label));

  return {
    activityMonths: createActivityMonths(events, now),
    averageRating: ratings.length
      ? ratings.reduce((total, rating) => total + rating, 0) / ratings.length
      : null,
    favoriteCount: works.filter((work) => work.favorite).length,
    media,
    ratedCount: ratings.length,
    recentEventCount: events.filter((event) => new Date(event.occurredAt) >= thirtyDaysAgo).length,
    statuses: statuses.map((status) => {
      const count = works.filter((work) => work.status === status).length;
      return {
        count,
        key: status,
        label: statusLabels[status],
        percentage: percentage(count, works.length),
      };
    }),
    topRated: [...works]
      .filter((work) => work.rating)
      .sort(
        (first, second) =>
          (second.rating ?? 0) - (first.rating ?? 0) || first.title.localeCompare(second.title),
      )
      .slice(0, 4),
    totalWorks: works.length,
  };
}
