import type { LibraryWork } from "../../../domain/work";
import type {
  LibrarySort,
  MediaFilter,
  RatingFilter,
  ReleaseFilter,
  StatusFilter,
} from "./library-view-store";

interface LibraryViewOptions {
  filter: MediaFilter;
  minimumRating: RatingFilter;
  query: string;
  release: ReleaseFilter;
  sort: LibrarySort;
  status: StatusFilter;
}

export function filterLibraryWorks(
  works: LibraryWork[],
  { filter, minimumRating, query, release, sort, status }: LibraryViewOptions,
): LibraryWork[] {
  const normalizedQuery = query.trim().toLocaleLowerCase();

  const matchingWorks = works.filter((work) => {
    const matchesKind = filter === "all" || work.kind === filter;
    const matchesRating = minimumRating === 0 || (work.rating ?? 0) >= minimumRating;
    const matchesRelease =
      release === "all" ||
      (work.year !== undefined && release === "2020s" && work.year >= 2020) ||
      (work.year !== undefined && release === "2010s" && work.year >= 2010 && work.year < 2020) ||
      (work.year !== undefined && release === "classic" && work.year < 2010);
    const matchesStatus = status === "all" || work.status === status;
    const searchableText =
      `${work.title} ${work.creator} ${work.genres.join(" ")}`.toLocaleLowerCase();

    return (
      matchesKind &&
      matchesRating &&
      matchesRelease &&
      matchesStatus &&
      (!normalizedQuery || searchableText.includes(normalizedQuery))
    );
  });

  return [...matchingWorks].sort((first, second) => {
    if (sort === "title") return first.title.localeCompare(second.title);
    if (sort === "year") return (second.year ?? 0) - (first.year ?? 0);
    return works.indexOf(first) - works.indexOf(second);
  });
}
