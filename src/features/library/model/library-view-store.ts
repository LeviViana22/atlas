import { create } from "zustand";
import type { LibraryStatus, MediaKind } from "../../../domain/work";

export type MediaFilter = "all" | MediaKind;
export type LibrarySort = "recent" | "title" | "year";
export type LibraryView = "grid" | "list";
export type StatusFilter = "all" | LibraryStatus;
export type ReleaseFilter = "all" | "2020s" | "2010s" | "classic";
export type RatingFilter = 0 | 8 | 9;

interface LibraryViewState {
  filter: MediaFilter;
  minimumRating: RatingFilter;
  query: string;
  release: ReleaseFilter;
  sort: LibrarySort;
  status: StatusFilter;
  view: LibraryView;
  setFilter: (filter: MediaFilter) => void;
  setMinimumRating: (minimumRating: RatingFilter) => void;
  setQuery: (query: string) => void;
  setRelease: (release: ReleaseFilter) => void;
  setSort: (sort: LibrarySort) => void;
  setStatus: (status: StatusFilter) => void;
  setView: (view: LibraryView) => void;
}

export const useLibraryViewStore = create<LibraryViewState>((set) => ({
  filter: "all",
  minimumRating: 0,
  query: "",
  release: "all",
  sort: "recent",
  status: "all",
  view: "grid",
  setFilter: (filter) => set({ filter }),
  setMinimumRating: (minimumRating) => set({ minimumRating }),
  setQuery: (query) => set({ query }),
  setRelease: (release) => set({ release }),
  setSort: (sort) => set({ sort }),
  setStatus: (status) => set({ status }),
  setView: (view) => set({ view }),
}));
