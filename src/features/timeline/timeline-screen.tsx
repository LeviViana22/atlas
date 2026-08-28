import { useNavigate } from "@tanstack/react-router";
import {
  BookmarkPlus,
  Check,
  ChevronRight,
  ClockArrowUp,
  ListFilter,
  type LucideIcon,
  Play,
  Star,
  StarOff,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { CoverArtwork } from "../../components/media/cover-artwork";
import { pageTransition } from "../../design-system/motion";
import type { ActivityEventType } from "../../domain/work";
import { mediaKindLabels } from "../../domain/work";
import { useLibraryActivity, useLibraryWorks } from "../../hooks/use-library-data";
import {
  countTimelineEvents,
  filterTimelineEvents,
  formatTimelineTime,
  groupTimelineEvents,
  type TimelineFilter,
} from "./model/timeline-events";
import "./timeline-screen.css";

interface TimelineFilterOption {
  icon: LucideIcon;
  label: string;
  value: TimelineFilter;
}

const filterOptions: TimelineFilterOption[] = [
  { icon: ListFilter, label: "All activity", value: "all" },
  { icon: ClockArrowUp, label: "Progress", value: "progress" },
  { icon: Check, label: "Completed", value: "completed" },
  { icon: BookmarkPlus, label: "Added", value: "added" },
  { icon: Star, label: "Favorites", value: "favorites" },
];

const eventIcons: Record<ActivityEventType, LucideIcon> = {
  added: BookmarkPlus,
  completed: Check,
  favorited: Star,
  progress: ClockArrowUp,
  rated: Star,
  started: Play,
  unfavorited: StarOff,
  updated: ClockArrowUp,
};

export function TimelineScreen() {
  const navigate = useNavigate();
  const activityQuery = useLibraryActivity();
  const libraryQuery = useLibraryWorks();
  const [filter, setFilter] = useState<TimelineFilter>("all");
  const events = activityQuery.data ?? [];
  const works = libraryQuery.data ?? [];
  const worksByEntryId = useMemo(
    () => new Map(works.flatMap((work) => (work.entryId ? [[work.entryId, work]] : []))),
    [works],
  );
  const visibleEvents = filterTimelineEvents(events, filter).filter((event) =>
    worksByEntryId.has(event.entryId),
  );
  const groups = groupTimelineEvents(visibleEvents);
  const isPending = activityQuery.isPending || libraryQuery.isPending;
  const isError = activityQuery.isError || libraryQuery.isError;

  const openWork = (workId: string) =>
    navigate({ params: { workId }, search: { from: "timeline" }, to: "/works/$workId" });

  return (
    <motion.main
      animate={{ opacity: 1, y: 0 }}
      className="timeline-screen"
      initial={{ opacity: 0, y: 18 }}
      transition={pageTransition}
    >
      <div className="timeline-screen__canvas">
        <header className="timeline-heading">
          <div>
            <span className="eyebrow">Timeline</span>
            <h1>Your media history</h1>
          </div>
          <span className="timeline-heading__count">
            {events.length} {events.length === 1 ? "event" : "events"}
          </span>
        </header>

        <fieldset className="timeline-filters">
          <legend className="sr-only">Filter timeline activity</legend>
          {filterOptions.map(({ icon: Icon, label, value }) => (
            <button
              aria-pressed={filter === value}
              key={value}
              onClick={() => setFilter(value)}
              type="button"
            >
              <Icon aria-hidden="true" size={15} />
              <span>{label}</span>
              <small>{countTimelineEvents(events, value)}</small>
            </button>
          ))}
        </fieldset>

        {isPending ? (
          <div className="timeline-state">
            <h2>Loading your history</h2>
          </div>
        ) : isError ? (
          <div className="timeline-state">
            <h2>Your history is unavailable</h2>
            <p>Atlas could not load activity events.</p>
          </div>
        ) : groups.length ? (
          <div className="timeline-stream" aria-live="polite">
            {groups.map((group) => (
              <section className="timeline-day" key={group.dateKey}>
                <header>
                  <time className="timeline-day__date" dateTime={group.dateKey}>
                    {group.label}
                  </time>
                  <span className="timeline-day__count">
                    {group.events.length} {group.events.length === 1 ? "event" : "events"}
                  </span>
                </header>

                <ol aria-label={`${group.label} activity`}>
                  {group.events.map((event) => {
                    const work = worksByEntryId.get(event.entryId);
                    if (!work) return null;
                    const EventIcon = eventIcons[event.type];
                    const coverShape = work.kind === "album" ? "square" : "portrait";

                    return (
                      <li key={event.id}>
                        <button
                          aria-label={`Open ${work.title} details from ${event.label}`}
                          onClick={() => openWork(work.id)}
                          type="button"
                        >
                          <span className="timeline-event__marker" data-event-type={event.type}>
                            <EventIcon aria-hidden="true" size={15} />
                          </span>
                          <span className="timeline-event__art" data-cover-shape={coverShape}>
                            <CoverArtwork
                              artworkIndex={work.artworkIndex}
                              artworkPath={work.artworkCardPath ?? work.artworkPath}
                              artworkUrl={work.artworkUrl}
                              title={work.title}
                              variant={coverShape}
                            />
                          </span>
                          <span className="timeline-event__copy">
                            <span className="timeline-event__action">{event.label}</span>
                            <strong>{work.title}</strong>
                            <small>
                              {mediaKindLabels[work.kind]} · {work.creator}
                            </small>
                          </span>
                          <time className="timeline-event__time" dateTime={event.occurredAt}>
                            {formatTimelineTime(event.occurredAt)}
                          </time>
                          <ChevronRight aria-hidden="true" size={16} />
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </section>
            ))}
          </div>
        ) : (
          <div className="timeline-state">
            <ClockArrowUp aria-hidden="true" size={24} />
            <h2>No matching activity</h2>
            <p>Choose another activity type.</p>
          </div>
        )}
      </div>
    </motion.main>
  );
}
