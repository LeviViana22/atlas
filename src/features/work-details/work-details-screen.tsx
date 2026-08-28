import { ArrowLeft, Check, Clock3, Star, Trash2 } from "lucide-react";
import { motion } from "motion/react";
import { CoverArtwork } from "../../components/media/cover-artwork";
import { ConfirmationDialog } from "../../components/ui/confirmation-dialog";
import { IconButton } from "../../components/ui/icon-button";
import { pageTransition } from "../../design-system/motion";
import { editionMetadataDetails } from "../../domain/edition-metadata";
import { mediaKindLabels, statusLabels } from "../../domain/work";
import {
  useDeleteLibraryEntry,
  useEditLibraryRecord,
  useLibraryWork,
  useLibraryWorkContents,
  useUpdateLibraryEntry,
} from "../../hooks/use-library-data";
import { EditRecordDialog } from "./edit-record-dialog";
import { WorkArtworkControl } from "./work-artwork-control";
import { WorkContentList } from "./work-content-list";
import { WorkNotFoundScreen } from "./work-not-found-screen";
import "./work-details-hero.css";
import "./work-details-screen.css";

interface WorkDetailsScreenProps {
  backLabel?: string;
  onBack: () => void;
  workId: string;
}

export function WorkDetailsScreen({
  backLabel = "Library",
  onBack,
  workId,
}: WorkDetailsScreenProps) {
  const workQuery = useLibraryWork(workId);
  const contentsQuery = useLibraryWorkContents(workId);
  const deleteEntry = useDeleteLibraryEntry(workId);
  const editRecord = useEditLibraryRecord(workId);
  const updateEntry = useUpdateLibraryEntry(workId);
  const work = workQuery.data;

  if (workQuery.isPending) {
    return (
      <main className="work-details-screen">
        <div className="work-details__page">
          <div className="library-empty">
            <h1>Loading item</h1>
          </div>
        </div>
      </main>
    );
  }

  if (!work || workQuery.isError) return <WorkNotFoundScreen onBack={onBack} />;

  const status = work.status;
  const favorite = work.favorite ?? false;
  const contents = contentsQuery.data;
  const coverShape = work.kind === "album" ? "square" : "portrait";
  const progress = work.progress
    ? status === "completed"
      ? 100
      : Math.round((work.progress.current / work.progress.total) * 100)
    : null;
  const structuredEditionDetails = editionMetadataDetails(work.editionMetadata, work.kind);
  const structuredLabels = new Set(
    structuredEditionDetails.map((detail) => detail.label.toLocaleLowerCase()),
  );
  if (Object.keys(work.editionMetadata?.identifiers ?? {}).length) structuredLabels.add("isbn");

  return (
    <motion.main
      animate={{ opacity: 1, y: 0 }}
      className="work-details-screen"
      initial={{ opacity: 0, y: 22 }}
      transition={pageTransition}
    >
      <div className="work-details__page">
        <section className="work-details__hero" aria-labelledby="work-title">
          <CoverArtwork
            artworkIndex={work.artworkIndex}
            artworkPath={work.artworkPath}
            artworkUrl={work.artworkUrl}
            className="work-details__backdrop"
            title={work.title}
            variant="landscape"
          />

          <button className="work-details__back" onClick={onBack} type="button">
            <ArrowLeft aria-hidden="true" size={17} />
            {backLabel}
          </button>

          <div className="work-details__hero-content">
            <WorkArtworkControl coverShape={coverShape} work={work} />

            <div className="work-details__introduction">
              <div className="work-details__labels">
                <span>{mediaKindLabels[work.kind]}</span>
                <span data-status={status}>{statusLabels[status]}</span>
              </div>

              <h1 id="work-title">{work.title}</h1>
              {work.alternateTitle ? (
                <p className="work-details__alternate-title">{work.alternateTitle}</p>
              ) : null}
              <p className="work-details__byline">
                {work.creator} <span aria-hidden="true">·</span> {work.year ?? "Year unknown"}
              </p>

              <ul className="work-details__genres" aria-label="Genres">
                {work.genres.map((genre) => (
                  <li key={genre}>{genre}</li>
                ))}
              </ul>

              <p className="work-details__description">{work.description}</p>

              <div className="work-details__actions">
                <button
                  className="button button--primary"
                  disabled={status === "completed" || updateEntry.isPending}
                  onClick={() => updateEntry.mutate({ status: "completed" })}
                  type="button"
                >
                  <Check aria-hidden="true" size={16} />
                  {status === "completed" ? "Completed" : "Mark complete"}
                </button>
                <IconButton
                  label={favorite ? "Remove from favorites" : "Add to favorites"}
                  onClick={() => updateEntry.mutate({ favorite: !favorite })}
                  selected={favorite}
                >
                  <Star aria-hidden="true" fill={favorite ? "currentColor" : "none"} size={17} />
                </IconButton>
                <EditRecordDialog
                  onSave={(input) => editRecord.mutateAsync(input).then(() => undefined)}
                  work={work}
                />
                <ConfirmationDialog
                  confirmLabel="Remove from library"
                  description={`This removes ${work.title}, its Atlas activity, collection memberships, and unshared managed artwork. Original media files are never touched.`}
                  onConfirm={() =>
                    deleteEntry.mutateAsync().then(() => {
                      onBack();
                    })
                  }
                  title="Remove this entry?"
                  trigger={
                    <button className="button work-details__destructive-action" type="button">
                      <Trash2 aria-hidden="true" size={15} />
                      Remove
                    </button>
                  }
                />
              </div>

              <dl className="work-details__highlights">
                <div>
                  <dt>Rating</dt>
                  <dd className="work-details__rating">
                    {work.rating ? (
                      <>
                        <Star aria-hidden="true" fill="currentColor" size={13} strokeWidth={1.7} />
                        <span>{work.rating.toFixed(1)} / 10</span>
                      </>
                    ) : (
                      "Not rated"
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Released</dt>
                  <dd>{work.year ?? "Unknown"}</dd>
                </div>
                <div>
                  <dt>Last activity</dt>
                  <dd>{work.lastActivity}</dd>
                </div>
              </dl>
            </div>
          </div>
        </section>

        <div className="work-details__body">
          {contents ? <WorkContentList contents={contents} /> : null}

          <aside className="work-details__record" aria-label="Your record">
            <section>
              <span className="eyebrow">Your record</span>
              <div className="work-details__record-status">
                <strong>{statusLabels[status]}</strong>
                <span>{progress !== null ? `${progress}%` : "No progress recorded"}</span>
              </div>

              {progress !== null ? (
                <div
                  aria-label={`${work.title} progress: ${progress}%`}
                  aria-valuemax={100}
                  aria-valuemin={0}
                  aria-valuenow={progress}
                  className="work-details__progress"
                  role="progressbar"
                >
                  <span style={{ width: `${progress}%` }} />
                </div>
              ) : null}

              {work.progress ? (
                <small>
                  {status === "completed" ? work.progress.total : work.progress.current} of{" "}
                  {work.progress.total} {work.progress.unit}
                </small>
              ) : null}
            </section>

            <section>
              <h2>Details</h2>
              <dl className="work-details__metadata">
                {work.editionLabel ? (
                  <div>
                    <dt>Edition</dt>
                    <dd>{work.editionLabel}</dd>
                  </div>
                ) : null}
                {work.details
                  .filter(
                    (detail) =>
                      detail.label.toLocaleLowerCase() !== "edition" &&
                      !structuredLabels.has(detail.label.toLocaleLowerCase()),
                  )
                  .concat(structuredEditionDetails)
                  .map((detail) => (
                    <div key={`${detail.label}-${detail.value}`}>
                      <dt>{detail.label}</dt>
                      <dd>{detail.value}</dd>
                    </div>
                  ))}
              </dl>
            </section>

            <section className="work-details__latest">
              <Clock3 aria-hidden="true" size={16} />
              <div>
                <span>Latest activity</span>
                <strong>{work.lastActivity}</strong>
              </div>
            </section>
          </aside>
        </div>
      </div>
    </motion.main>
  );
}
