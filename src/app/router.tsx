import { createRootRoute, createRoute, createRouter, useNavigate } from "@tanstack/react-router";
import { AppShell } from "../components/layout/app-shell";
import { CollectionDetailsScreen } from "../features/collections/collection-details-screen";
import { CollectionsScreen } from "../features/collections/collections-screen";
import { InsightsScreen } from "../features/insights/insights-screen";
import { LibraryScreen } from "../features/library/library-screen";
import { NowScreen } from "../features/now/now-screen";
import { TimelineScreen } from "../features/timeline/timeline-screen";
import { WorkDetailsScreen } from "../features/work-details/work-details-screen";

const rootRoute = createRootRoute({
  component: AppShell,
});

const libraryRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: LibraryScreen,
});

const nowRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/now",
  component: NowScreen,
});

const timelineRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/timeline",
  component: TimelineScreen,
});

const collectionsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/collections",
  component: CollectionsScreen,
});

const collectionDetailsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/collections/$collectionId",
  component: CollectionDetailsRoute,
});

const insightsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/insights",
  component: InsightsScreen,
});

function CollectionDetailsRoute() {
  const { collectionId } = collectionDetailsRoute.useParams();
  return <CollectionDetailsScreen collectionId={collectionId} />;
}

const workDetailsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/works/$workId",
  component: WorkDetailsRoute,
  validateSearch: (
    search: Record<string, unknown>,
  ): { collectionId?: string; from?: "collection" | "insights" | "now" | "timeline" } => {
    const from =
      search.from === "collection" ||
      search.from === "insights" ||
      search.from === "now" ||
      search.from === "timeline"
        ? search.from
        : undefined;
    return {
      collectionId:
        from === "collection" && typeof search.collectionId === "string"
          ? search.collectionId
          : undefined,
      from,
    };
  },
});

function WorkDetailsRoute() {
  const navigate = useNavigate();
  const { workId } = workDetailsRoute.useParams();
  const { collectionId, from } = workDetailsRoute.useSearch();
  const returnToOrigin = () => {
    if (from === "collection" && collectionId) {
      return navigate({ params: { collectionId }, to: "/collections/$collectionId" });
    }
    if (from === "now") return navigate({ to: "/now" });
    if (from === "timeline") return navigate({ to: "/timeline" });
    if (from === "insights") return navigate({ to: "/insights" });
    return navigate({ to: "/" });
  };
  const backLabel =
    from === "collection"
      ? "Collection"
      : from === "insights"
        ? "Insights"
        : from === "now"
          ? "Now"
          : from === "timeline"
            ? "Timeline"
            : "Library";

  return <WorkDetailsScreen backLabel={backLabel} onBack={returnToOrigin} workId={workId} />;
}

const routeTree = rootRoute.addChildren([
  libraryRoute,
  nowRoute,
  timelineRoute,
  collectionsRoute,
  collectionDetailsRoute,
  insightsRoute,
  workDetailsRoute,
]);

export const createAppRouter = () => createRouter({ routeTree });

export const router = createAppRouter();

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
