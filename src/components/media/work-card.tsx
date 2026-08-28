import { Clock3, Star } from "lucide-react";
import type { LibraryWork } from "../../domain/work";
import { mediaKindLabels, statusLabels } from "../../domain/work";
import { CoverArtwork } from "./cover-artwork";
import "./work-card.css";

interface WorkCardProps {
  view: "grid" | "list";
  work: LibraryWork;
  onOpen: (id: string) => void;
}

export function WorkCard({ view, work, onOpen }: WorkCardProps) {
  const coverShape = work.kind === "album" ? "square" : "portrait";
  const progress = work.progress
    ? Math.round((work.progress.current / work.progress.total) * 100)
    : null;

  return (
    <button
      aria-label={`Open ${work.title} details`}
      className="work-card"
      data-view={view}
      onClick={() => onOpen(work.id)}
      type="button"
    >
      <div className="work-card__cover-wrap" data-cover-shape={coverShape}>
        <CoverArtwork
          artworkIndex={work.artworkIndex}
          artworkPath={work.artworkCardPath ?? work.artworkPath}
          artworkUrl={work.artworkUrl}
          className="work-card__cover"
          title={work.title}
          variant={coverShape}
        />
        <span className="work-card__kind">{mediaKindLabels[work.kind]}</span>
        {work.rating ? (
          <span className="work-card__rating">
            <Star aria-hidden="true" fill="currentColor" size={11} strokeWidth={1.7} />
            {work.rating.toFixed(1)}
          </span>
        ) : null}
      </div>

      <div className="work-card__body">
        <div className="work-card__heading">
          <span className="work-card__title">{work.title}</span>
          <span className="work-card__year">{work.year ?? "Year unknown"}</span>
        </div>
        <span className="work-card__creator">{work.creator}</span>

        <div className="work-card__activity">
          <Clock3 aria-hidden="true" size={13} strokeWidth={1.8} />
          <span>{work.lastActivity}</span>
        </div>

        <div className="work-card__state-row">
          <span className="work-card__status" data-status={work.status}>
            {statusLabels[work.status]}
          </span>
          {progress !== null ? <span>{progress}%</span> : null}
        </div>

        {progress !== null ? (
          <div
            aria-label={`${work.title} progress: ${progress}%`}
            aria-valuemax={100}
            aria-valuemin={0}
            aria-valuenow={progress}
            className="work-card__progress"
            role="progressbar"
          >
            <span style={{ width: `${progress}%` }} />
          </div>
        ) : null}
      </div>
    </button>
  );
}
