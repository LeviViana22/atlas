import * as Tooltip from "@radix-ui/react-tooltip";
import { Link, Outlet, useLocation } from "@tanstack/react-router";
import {
  BookMarked,
  Bookmark,
  ChartNoAxesColumnIncreasing,
  Clock3,
  History,
  LibraryBig,
  type LucideIcon,
  Search,
  Settings,
} from "lucide-react";
import { useCallback, useEffect } from "react";
import { useLibraryViewStore } from "../../features/library/model/library-view-store";
import { IconButton } from "../ui/icon-button";
import { WindowControls } from "./window-controls";
import "./app-shell.css";

interface NavigationItem {
  label: string;
  icon: LucideIcon;
  to?: "/" | "/collections" | "/insights" | "/now" | "/timeline";
}

const navigationItems: NavigationItem[] = [
  { label: "Now", icon: Clock3, to: "/now" },
  { label: "Library", icon: LibraryBig, to: "/" },
  { label: "Timeline", icon: History, to: "/timeline" },
  { label: "Collections", icon: Bookmark, to: "/collections" },
  { label: "Insights", icon: ChartNoAxesColumnIncreasing, to: "/insights" },
] as const;

export function AppShell() {
  const pathname = useLocation({ select: (location) => location.pathname });
  const routeSearch = useLocation({ select: (location) => location.search }) as {
    from?: "collection" | "insights" | "now" | "timeline";
  };
  const query = useLibraryViewStore((state) => state.query);
  const setQuery = useLibraryViewStore((state) => state.setQuery);

  const focusSearch = useCallback(() => {
    document.querySelector<HTMLInputElement>("#atlas-search")?.focus();
  }, []);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLocaleLowerCase() === "k") {
        event.preventDefault();
        focusSearch();
      }
    };

    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [focusSearch]);

  return (
    <div className="app-shell">
      <aside className="navigation-rail" aria-label="Primary navigation">
        <div className="atlas-mark" aria-label="Atlas" role="img">
          <BookMarked aria-hidden="true" size={22} strokeWidth={1.7} />
        </div>

        <div className="navigation-rail__panel">
          <nav className="navigation-rail__items">
            {navigationItems.map(({ label, icon: Icon, to }) => {
              const selected =
                to === "/now"
                  ? pathname === "/now" ||
                    (pathname.startsWith("/works/") && routeSearch.from === "now")
                  : to === "/timeline"
                    ? pathname === "/timeline" ||
                      (pathname.startsWith("/works/") && routeSearch.from === "timeline")
                    : to === "/collections"
                      ? pathname.startsWith("/collections") ||
                        (pathname.startsWith("/works/") && routeSearch.from === "collection")
                      : to === "/insights"
                        ? pathname === "/insights" ||
                          (pathname.startsWith("/works/") && routeSearch.from === "insights")
                        : to === "/"
                          ? pathname === "/" ||
                            (pathname.startsWith("/works/") && !routeSearch.from)
                          : false;

              return (
                <Tooltip.Root delayDuration={180} key={label}>
                  <Tooltip.Trigger asChild>
                    {to ? (
                      <Link
                        aria-current={selected ? "page" : undefined}
                        aria-label={label}
                        className="icon-button navigation-rail__button navigation-rail__link"
                        to={to}
                      >
                        <Icon aria-hidden="true" size={19} strokeWidth={1.7} />
                      </Link>
                    ) : (
                      <IconButton aria-disabled className="navigation-rail__button" label={label}>
                        <Icon aria-hidden="true" size={19} strokeWidth={1.7} />
                      </IconButton>
                    )}
                  </Tooltip.Trigger>
                  <Tooltip.Portal>
                    <Tooltip.Content className="tooltip-content" side="right" sideOffset={10}>
                      {label}
                      <Tooltip.Arrow className="tooltip-arrow" />
                    </Tooltip.Content>
                  </Tooltip.Portal>
                </Tooltip.Root>
              );
            })}
          </nav>

          <Tooltip.Root delayDuration={180}>
            <Tooltip.Trigger asChild>
              <IconButton aria-disabled className="navigation-rail__button" label="Settings">
                <Settings aria-hidden="true" size={19} strokeWidth={1.7} />
              </IconButton>
            </Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Content className="tooltip-content" side="right" sideOffset={10}>
                Settings
                <Tooltip.Arrow className="tooltip-arrow" />
              </Tooltip.Content>
            </Tooltip.Portal>
          </Tooltip.Root>
        </div>
      </aside>

      <div className="app-shell__workspace">
        <header className="app-topbar" data-tauri-drag-region>
          <label className="global-search" htmlFor="atlas-search">
            <Search aria-hidden="true" size={17} strokeWidth={1.7} />
            <input
              autoComplete="off"
              id="atlas-search"
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search your library"
              type="search"
              value={query}
            />
            <kbd>Ctrl K</kbd>
          </label>

          <div className="app-topbar__right">
            <WindowControls />
          </div>
        </header>

        <Outlet />
      </div>
    </div>
  );
}
