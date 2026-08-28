import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  BookOpenText,
  Check,
  ChevronDown,
  Clapperboard,
  Disc3,
  Gamepad2,
  Grid2X2,
  LibraryBig,
  List,
  type LucideIcon,
  MonitorPlay,
  PanelsTopLeft,
  SlidersHorizontal,
  Tv,
} from "lucide-react";
import { IconButton } from "../../../components/ui/icon-button";
import type { LibraryWork, MediaKind } from "../../../domain/work";
import { AddEntryDialog } from "../../add-entry";
import {
  type LibrarySort,
  type MediaFilter,
  type RatingFilter,
  type ReleaseFilter,
  type StatusFilter,
  useLibraryViewStore,
} from "../model/library-view-store";

interface MediaTab {
  icon: LucideIcon;
  label: string;
  value: MediaFilter;
}

interface MenuOption {
  label: string;
  value: string;
}

interface FilterMenuProps {
  label: string;
  onValueChange: (value: string) => void;
  options: MenuOption[];
  value: string;
}

const mediaTabs: MediaTab[] = [
  { icon: LibraryBig, label: "All media", value: "all" },
  { icon: BookOpenText, label: "Books", value: "book" },
  { icon: PanelsTopLeft, label: "Manga", value: "manga" },
  { icon: MonitorPlay, label: "Anime", value: "anime" },
  { icon: Clapperboard, label: "Films", value: "movie" },
  { icon: Tv, label: "Series", value: "series" },
  { icon: Gamepad2, label: "Games", value: "game" },
  { icon: Disc3, label: "Music", value: "album" },
];

const statusOptions: MenuOption[] = [
  { label: "Any status", value: "all" },
  { label: "In progress", value: "in-progress" },
  { label: "Completed", value: "completed" },
  { label: "Saved for later", value: "planned" },
];

const releaseOptions: MenuOption[] = [
  { label: "Any year", value: "all" },
  { label: "2020 — now", value: "2020s" },
  { label: "2010 — 2019", value: "2010s" },
  { label: "Before 2010", value: "classic" },
];

const ratingOptions: MenuOption[] = [
  { label: "Any rating", value: "0" },
  { label: "8+ stars", value: "8" },
  { label: "9+ stars", value: "9" },
];

const sortOptions: Array<{ label: string; value: LibrarySort }> = [
  { label: "Recently active", value: "recent" },
  { label: "Title", value: "title" },
  { label: "Release year", value: "year" },
];

function FilterMenu({ label, onValueChange, options, value }: FilterMenuProps) {
  const selectedOption = options.find((option) => option.value === value) ?? options[0];

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button className="filter-trigger" type="button">
          <span>{label}</span>
          <strong>{selectedOption.label}</strong>
          <ChevronDown aria-hidden="true" size={14} />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="start"
          className="menu-content"
          collisionPadding={12}
          sideOffset={8}
        >
          <DropdownMenu.Label className="menu-label">
            Filter by {label.toLowerCase()}
          </DropdownMenu.Label>
          <DropdownMenu.RadioGroup onValueChange={onValueChange} value={value}>
            {options.map((option) => (
              <DropdownMenu.RadioItem className="menu-item" key={option.value} value={option.value}>
                {option.label}
                <DropdownMenu.ItemIndicator>
                  <Check aria-hidden="true" size={14} />
                </DropdownMenu.ItemIndicator>
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

interface LibraryToolbarProps {
  works: LibraryWork[];
}

export function LibraryToolbar({ works }: LibraryToolbarProps) {
  const filter = useLibraryViewStore((state) => state.filter);
  const minimumRating = useLibraryViewStore((state) => state.minimumRating);
  const release = useLibraryViewStore((state) => state.release);
  const sort = useLibraryViewStore((state) => state.sort);
  const status = useLibraryViewStore((state) => state.status);
  const view = useLibraryViewStore((state) => state.view);
  const setFilter = useLibraryViewStore((state) => state.setFilter);
  const setMinimumRating = useLibraryViewStore((state) => state.setMinimumRating);
  const setRelease = useLibraryViewStore((state) => state.setRelease);
  const setSort = useLibraryViewStore((state) => state.setSort);
  const setStatus = useLibraryViewStore((state) => state.setStatus);
  const setView = useLibraryViewStore((state) => state.setView);
  const selectedSort = sortOptions.find((option) => option.value === sort);
  const hasRefinements = status !== "all" || release !== "all" || minimumRating !== 0;

  const clearRefinements = () => {
    setStatus("all");
    setRelease("all");
    setMinimumRating(0);
  };

  return (
    <section className="library-toolbar" aria-label="Library controls">
      <div className="library-toolbar__top">
        <fieldset className="library-tabs">
          <legend className="sr-only">Filter by media type</legend>
          {mediaTabs.map(({ icon: Icon, label, value }) => {
            const count =
              value === "all" ? works.length : works.filter((work) => work.kind === value).length;

            return (
              <button
                aria-label={label}
                aria-pressed={filter === value}
                className="library-tab"
                key={value}
                onClick={() => setFilter(value as "all" | MediaKind)}
                type="button"
              >
                <Icon aria-hidden="true" size={16} strokeWidth={1.8} />
                <span>{label}</span>
                <small>{count}</small>
              </button>
            );
          })}
        </fieldset>
        <AddEntryDialog />
      </div>

      <div className="library-toolbar__lower">
        <div className="library-refinements">
          <span className="library-refinements__label">
            <SlidersHorizontal aria-hidden="true" size={15} />
            Filters
          </span>
          <FilterMenu
            label="Status"
            onValueChange={(value) => setStatus(value as StatusFilter)}
            options={statusOptions}
            value={status}
          />
          <FilterMenu
            label="Released"
            onValueChange={(value) => setRelease(value as ReleaseFilter)}
            options={releaseOptions}
            value={release}
          />
          <FilterMenu
            label="Rating"
            onValueChange={(value) => setMinimumRating(Number(value) as RatingFilter)}
            options={ratingOptions}
            value={String(minimumRating)}
          />
          {hasRefinements ? (
            <button className="clear-filters" onClick={clearRefinements} type="button">
              Clear
            </button>
          ) : null}
        </div>

        <div className="library-toolbar__actions">
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <button className="sort-trigger" type="button">
                {selectedSort?.label}
                <ChevronDown aria-hidden="true" size={14} />
              </button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content align="end" className="menu-content" sideOffset={8}>
                <DropdownMenu.Label className="menu-label">Sort library</DropdownMenu.Label>
                <DropdownMenu.RadioGroup
                  onValueChange={(value) => setSort(value as LibrarySort)}
                  value={sort}
                >
                  {sortOptions.map((option) => (
                    <DropdownMenu.RadioItem
                      className="menu-item"
                      key={option.value}
                      value={option.value}
                    >
                      {option.label}
                      <DropdownMenu.ItemIndicator>
                        <Check aria-hidden="true" size={14} />
                      </DropdownMenu.ItemIndicator>
                    </DropdownMenu.RadioItem>
                  ))}
                </DropdownMenu.RadioGroup>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>

          <fieldset className="view-switcher">
            <legend className="sr-only">Library layout</legend>
            <IconButton
              label="Grid view"
              onClick={() => setView("grid")}
              selected={view === "grid"}
            >
              <Grid2X2 aria-hidden="true" size={16} />
            </IconButton>
            <IconButton
              label="List view"
              onClick={() => setView("list")}
              selected={view === "list"}
            >
              <List aria-hidden="true" size={17} />
            </IconButton>
          </fieldset>
        </div>
      </div>
    </section>
  );
}
