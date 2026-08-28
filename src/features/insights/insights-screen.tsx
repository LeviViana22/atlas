import { useNavigate } from "@tanstack/react-router";
import { ArrowRight, BookOpen, Check, Clock3, LibraryBig, Star } from "lucide-react";
import { motion } from "motion/react";
import { useMemo } from "react";
import { CoverArtwork } from "../../components/media/cover-artwork";
import { pageTransition } from "../../design-system/motion";
import type { MediaKind } from "../../domain/work";
import { mediaKindLabels } from "../../domain/work";
import { useLibraryActivity, useLibraryWorks } from "../../hooks/use-library-data";
import { createLibraryInsights } from "./model/library-insights";
import "./insights-balance.css";
import "./insights-screen.css";
import "./insights-snapshot.css";
import "./insights-responsive.css";

const mediaPluralLabels: Record<MediaKind, string> = {
  album: "Albums",
  anime: "Anime",
  book: "Books",
  game: "Games",
  manga: "Manga",
  movie: "Films",
  series: "Series",
};

export function InsightsScreen() {
  const navigate = useNavigate();
  const activityQuery = useLibraryActivity();
  const libraryQuery = useLibraryWorks();
  const works = libraryQuery.data ?? [];
  const events = activityQuery.data ?? [];
  const insights = useMemo(() => createLibraryInsights(works, events), [events, works]);
  const leadingMedium = insights.media[0];
  const completed = insights.statuses.find((item) => item.key === "completed")?.count ?? 0;
  const active = insights.statuses.find((item) => item.key === "in-progress")?.count ?? 0;
  const maxActivity = Math.max(1, ...insights.activityMonths.map((month) => month.count));
  const isPending = libraryQuery.isPending || activityQuery.isPending;
  const isError = libraryQuery.isError || activityQuery.isError;
  const openWork = (workId: string) =>
    navigate({ params: { workId }, search: { from: "insights" }, to: "/works/$workId" });

  return (
    <motion.main
      animate={{ opacity: 1, y: 0 }}
      className="insights-screen"
      initial={{ opacity: 0, y: 18 }}
      transition={pageTransition}
    >
      <div className="insights-screen__canvas">
        <header className="insights-heading">
          <div>
            <span className="eyebrow">Insights</span>
            <h1>A quieter view of your library</h1>
            <p>Patterns worth noticing, without turning your time into a competition.</p>
          </div>
          <span>
            Based on {insights.totalWorks} {insights.totalWorks === 1 ? "work" : "works"}
          </span>
        </header>

        {isPending ? (
          <div className="insights-state">
            <h2>Reading your library</h2>
          </div>
        ) : isError ? (
          <div className="insights-state">
            <h2>Insights are unavailable</h2>
            <p>Atlas could not summarize your library.</p>
          </div>
        ) : insights.totalWorks ? (
          <>
            <section className="insight-snapshot" aria-label="Library snapshot">
              <article aria-label="Library size">
                <span className="insight-snapshot__icon">
                  <LibraryBig aria-hidden="true" size={17} />
                </span>
                <div className="insight-snapshot__copy">
                  <span>Library size</span>
                  <strong>{insights.totalWorks}</strong>
                  <small>works across {insights.media.length} media</small>
                </div>
              </article>
              <article aria-label="Completed">
                <span className="insight-snapshot__icon">
                  <Check aria-hidden="true" size={17} />
                </span>
                <div className="insight-snapshot__copy">
                  <span>Completed</span>
                  <strong>{completed}</strong>
                  <small>{active} currently in progress</small>
                </div>
              </article>
              <article aria-label="Average rating">
                <span className="insight-snapshot__icon insight-snapshot__icon--rating">
                  <Star aria-hidden="true" fill="currentColor" size={16} />
                </span>
                <div className="insight-snapshot__copy">
                  <span>Average rating</span>
                  <strong>{insights.averageRating?.toFixed(1) ?? "—"}</strong>
                  <small>from {insights.ratedCount} rated works</small>
                </div>
              </article>
              <article aria-label="Recent activity">
                <span className="insight-snapshot__icon">
                  <Clock3 aria-hidden="true" size={17} />
                </span>
                <div className="insight-snapshot__copy">
                  <span>Recent activity</span>
                  <strong>{insights.recentEventCount}</strong>
                  <small>changes in the last 30 days</small>
                </div>
              </article>
            </section>

            <section className="insight-balance" aria-labelledby="media-balance-heading">
              <div className="insight-section-intro">
                <span className="eyebrow">Library shape</span>
                <h2 id="media-balance-heading">
                  {leadingMedium
                    ? `${mediaPluralLabels[leadingMedium.key]} lead your shelves`
                    : "Your media balance"}
                </h2>
                <p>
                  {leadingMedium
                    ? `${leadingMedium.count} of your ${insights.totalWorks} works are ${mediaPluralLabels[leadingMedium.key].toLocaleLowerCase()}. The rest of the library stays deliberately mixed.`
                    : "Add a few works and Atlas will start noticing the shape of your collection."}
                </p>
              </div>

              <div className="insight-media-bars">
                {insights.media.map((item) => (
                  <div className="insight-media-row" key={item.key}>
                    <span>{item.label}</span>
                    <div
                      className="insight-media-row__track"
                      aria-label={`${item.label}: ${item.percentage}% of library`}
                      aria-valuemax={100}
                      aria-valuemin={0}
                      aria-valuenow={item.percentage}
                      role="progressbar"
                    >
                      <span style={{ width: `${item.percentage}%` }} />
                    </div>
                    <strong>{item.count}</strong>
                  </div>
                ))}
              </div>
            </section>

            <div className="insights-lower-grid">
              <section className="insight-rhythm" aria-labelledby="activity-rhythm-heading">
                <header>
                  <div>
                    <span className="eyebrow">Last six months</span>
                    <h2 id="activity-rhythm-heading">A record, not a streak</h2>
                  </div>
                  <span>{events.length} total events</span>
                </header>

                <div className="insight-rhythm__chart">
                  {insights.activityMonths.map((month) => (
                    <div className="insight-rhythm__month" key={month.key}>
                      <span>{month.count}</span>
                      <div className="insight-rhythm__track">
                        <span
                          style={{
                            height: month.count
                              ? `${Math.max(5, (month.count / maxActivity) * 100)}%`
                              : 0,
                          }}
                        />
                      </div>
                      <small>{month.label}</small>
                    </div>
                  ))}
                </div>

                <div className="insight-statuses">
                  {insights.statuses.map((item) => (
                    <div className="insight-statuses__item" key={item.key}>
                      <span>
                        <i data-status={item.key} />
                        {item.label}
                      </span>
                      <strong>{item.count}</strong>
                      <small>{item.percentage}%</small>
                    </div>
                  ))}
                </div>
              </section>

              <section className="insight-rated" aria-labelledby="rated-shelf-heading">
                <header>
                  <div>
                    <span className="eyebrow">Personal ratings</span>
                    <h2 id="rated-shelf-heading">Held in high regard</h2>
                  </div>
                  <Star
                    aria-hidden="true"
                    className="insight-rated__heading-star"
                    fill="currentColor"
                    size={17}
                  />
                </header>

                <div className="insight-rated__list">
                  {insights.topRated.map((work) => {
                    const shape = work.kind === "album" ? "square" : "portrait";
                    return (
                      <button
                        aria-label={`Open ${work.title} details from Insights`}
                        key={work.id}
                        onClick={() => openWork(work.id)}
                        type="button"
                      >
                        <span className="insight-rated__art" data-cover-shape={shape}>
                          <CoverArtwork
                            artworkIndex={work.artworkIndex}
                            artworkPath={work.artworkCardPath ?? work.artworkPath}
                            artworkUrl={work.artworkUrl}
                            title={work.title}
                            variant={shape}
                          />
                        </span>
                        <span className="insight-rated__copy">
                          <strong>{work.title}</strong>
                          <small>
                            {mediaKindLabels[work.kind]} · {work.creator}
                          </small>
                        </span>
                        <span className="insight-rated__score">
                          <Star
                            aria-hidden="true"
                            className="insight-rated__score-star"
                            fill="currentColor"
                            size={11}
                          />
                          {work.rating?.toFixed(1)}
                        </span>
                        <ArrowRight aria-hidden="true" size={15} />
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          </>
        ) : (
          <div className="insights-state">
            <BookOpen aria-hidden="true" size={26} />
            <h2>Your library is still a blank page</h2>
            <p>Add a few works and patterns will begin to appear here.</p>
          </div>
        )}
      </div>
    </motion.main>
  );
}
