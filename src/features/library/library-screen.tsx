import { useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion } from "motion/react";
import { WorkCard } from "../../components/media/work-card";
import { pageTransition, tabTransition } from "../../design-system/motion";
import { useLibraryWorks } from "../../hooks/use-library-data";
import { LibraryToolbar } from "./components/library-toolbar";
import { filterLibraryWorks } from "./model/filter-library-works";
import { useLibraryViewStore } from "./model/library-view-store";
import "./library-screen.css";

export function LibraryScreen() {
  const navigate = useNavigate();
  const libraryQuery = useLibraryWorks();
  const filter = useLibraryViewStore((state) => state.filter);
  const minimumRating = useLibraryViewStore((state) => state.minimumRating);
  const query = useLibraryViewStore((state) => state.query);
  const release = useLibraryViewStore((state) => state.release);
  const sort = useLibraryViewStore((state) => state.sort);
  const status = useLibraryViewStore((state) => state.status);
  const view = useLibraryViewStore((state) => state.view);
  const libraryWorks = libraryQuery.data ?? [];

  const visibleWorks = filterLibraryWorks(libraryWorks, {
    filter,
    minimumRating,
    query,
    release,
    sort,
    status,
  });

  return (
    <motion.main
      animate={{ opacity: 1, y: 0 }}
      className="library-screen"
      initial={{ opacity: 0, y: 18 }}
      transition={pageTransition}
    >
      <section className="library-screen__canvas">
        <LibraryToolbar works={libraryWorks} />

        <div className="library-results-header">
          <span aria-live="polite">
            {visibleWorks.length} {visibleWorks.length === 1 ? "work" : "works"}
          </span>
          <small>
            Showing {visibleWorks.length} of {libraryWorks.length}
          </small>
        </div>

        <div className="library-results-stage">
          <AnimatePresence initial={false}>
            {libraryQuery.isPending ? (
              <motion.div
                animate={{ opacity: 1 }}
                className="library-empty"
                initial={{ opacity: 0 }}
                key="loading-library"
                transition={tabTransition}
              >
                <h2>Loading library</h2>
              </motion.div>
            ) : libraryQuery.isError ? (
              <motion.div
                animate={{ opacity: 1, y: 0 }}
                className="library-empty"
                initial={{ opacity: 0, y: 14 }}
                key="library-error"
                transition={tabTransition}
              >
                <h2>Library unavailable</h2>
                <p>Atlas could not load your library.</p>
              </motion.div>
            ) : visibleWorks.length ? (
              <motion.div
                animate={{ opacity: 1, y: 0 }}
                className="library-grid"
                data-view={view}
                exit={{ opacity: 0, y: -8 }}
                initial={{ opacity: 0, y: 14 }}
                key={`${filter}-${status}-${release}-${minimumRating}-${view}`}
                transition={tabTransition}
              >
                {visibleWorks.map((work) => (
                  <WorkCard
                    key={work.id}
                    onOpen={(workId) => navigate({ to: "/works/$workId", params: { workId } })}
                    view={view}
                    work={work}
                  />
                ))}
              </motion.div>
            ) : (
              <motion.div
                animate={{ opacity: 1, y: 0 }}
                className="library-empty"
                exit={{ opacity: 0, y: -8 }}
                initial={{ opacity: 0, y: 14 }}
                key={`empty-${filter}-${status}-${release}-${minimumRating}-${view}`}
                transition={tabTransition}
              >
                <h2>No works found</h2>
                <p>Try another title, creator, or media type.</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>
    </motion.main>
  );
}
