import { useNavigate } from "@tanstack/react-router";
import { ArrowRight, Clock3 } from "lucide-react";
import { motion } from "motion/react";
import { CoverArtwork } from "../../components/media/cover-artwork";
import { WorkCard } from "../../components/media/work-card";
import { pageTransition } from "../../design-system/motion";
import type { LibraryWork } from "../../domain/work";
import { mediaKindLabels, statusLabels } from "../../domain/work";
import { useLibraryWorks } from "../../hooks/use-library-data";
import "./now-screen.css";

function getProgressPercentage(work: LibraryWork): number | null {
  if (!work.progress) return null;
  return Math.round((work.progress.current / work.progress.total) * 100);
}

export function NowScreen() {
  const navigate = useNavigate();
  const libraryQuery = useLibraryWorks();
  const works = libraryQuery.data ?? [];
  const activeWorks = works.filter((work) => work.status === "in-progress");
  const featuredWork = activeWorks[0];
  const activeShelf = activeWorks.slice(1);
  const recentWorks = works.slice(0, 6);
  const openWork = (workId: string) =>
    navigate({ params: { workId }, search: { from: "now" }, to: "/works/$workId" });

  return (
    <motion.main
      animate={{ opacity: 1, y: 0 }}
      className="now-screen"
      initial={{ opacity: 0, y: 18 }}
      transition={pageTransition}
    >
      <div className="now-screen__canvas">
        <header className="now-heading">
          <div>
            <span className="eyebrow">Now</span>
            <h1>Your active shelf</h1>
          </div>
          <span className="now-heading__count">
            {activeWorks.length} {activeWorks.length === 1 ? "work" : "works"} in progress
          </span>
        </header>

        {libraryQuery.isPending ? (
          <div className="now-state">
            <h2>Loading your shelf</h2>
          </div>
        ) : libraryQuery.isError ? (
          <div className="now-state">
            <h2>Your shelf is unavailable</h2>
            <p>Atlas could not load your active media.</p>
          </div>
        ) : featuredWork ? (
          <>
            <button
              aria-label={`Open ${featuredWork.title} details`}
              className="now-featured"
              onClick={() => openWork(featuredWork.id)}
              type="button"
            >
              <CoverArtwork
                artworkIndex={featuredWork.artworkIndex}
                artworkPath={featuredWork.artworkPath}
                artworkUrl={featuredWork.artworkUrl}
                className="now-featured__art"
                title={featuredWork.title}
                variant="landscape"
              />
              <div className="now-featured__content">
                <span className="now-featured__kind">
                  Current {mediaKindLabels[featuredWork.kind].toLocaleLowerCase()}
                </span>
                <h2>{featuredWork.title}</h2>
                <p>{featuredWork.creator}</p>
                <span className="now-featured__activity">{featuredWork.lastActivity}</span>

                {featuredWork.progress ? (
                  <div className="now-featured__progress-group">
                    <div>
                      <span>
                        {featuredWork.progress.current} of {featuredWork.progress.total}{" "}
                        {featuredWork.progress.unit}
                      </span>
                      <strong>{getProgressPercentage(featuredWork)}%</strong>
                    </div>
                    <div
                      aria-label={`${featuredWork.title} progress: ${getProgressPercentage(featuredWork)}%`}
                      aria-valuemax={100}
                      aria-valuemin={0}
                      aria-valuenow={getProgressPercentage(featuredWork) ?? 0}
                      className="now-featured__progress"
                      role="progressbar"
                    >
                      <span style={{ width: `${getProgressPercentage(featuredWork)}%` }} />
                    </div>
                  </div>
                ) : null}

                <span className="now-featured__open">
                  Open details
                  <ArrowRight aria-hidden="true" size={16} />
                </span>
              </div>
            </button>

            <div className="now-sections">
              <section className="now-active" aria-labelledby="active-heading">
                <header className="now-section-heading">
                  <h2 id="active-heading">In progress</h2>
                  <span>{activeShelf.length} remaining</span>
                </header>
                <div className="now-active__grid">
                  {activeShelf.map((work) => (
                    <WorkCard key={work.id} onOpen={openWork} view="grid" work={work} />
                  ))}
                </div>
              </section>

              <aside className="now-recent" aria-labelledby="recent-heading">
                <header className="now-section-heading">
                  <h2 id="recent-heading">Recent activity</h2>
                </header>
                <div className="now-recent__list">
                  {recentWorks.map((work) => (
                    <button key={work.id} onClick={() => openWork(work.id)} type="button">
                      <span
                        className="now-recent__art"
                        data-cover-shape={work.kind === "album" ? "square" : "portrait"}
                      >
                        <CoverArtwork
                          artworkIndex={work.artworkIndex}
                          artworkPath={work.artworkCardPath ?? work.artworkPath}
                          artworkUrl={work.artworkUrl}
                          title={work.title}
                          variant={work.kind === "album" ? "square" : "portrait"}
                        />
                      </span>
                      <span className="now-recent__copy">
                        <strong>{work.title}</strong>
                        <small>{work.lastActivity}</small>
                      </span>
                      <span className="now-recent__status" data-status={work.status}>
                        {statusLabels[work.status]}
                      </span>
                    </button>
                  ))}
                </div>
              </aside>
            </div>
          </>
        ) : (
          <div className="now-state">
            <Clock3 aria-hidden="true" size={24} />
            <h2>Nothing in progress</h2>
            <p>Start a work from your library and it will appear here.</p>
          </div>
        )}
      </div>
    </motion.main>
  );
}
