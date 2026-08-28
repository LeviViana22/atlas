import { useNavigate } from "@tanstack/react-router";
import { ArrowLeft, BookOpen, Layers3, Trash2 } from "lucide-react";
import { motion } from "motion/react";
import { WorkCard } from "../../components/media/work-card";
import { ConfirmationDialog } from "../../components/ui/confirmation-dialog";
import { pageTransition } from "../../design-system/motion";
import { mediaKindLabels } from "../../domain/work";
import { useCollection, useDeleteCollection, useLibraryWorks } from "../../hooks/use-library-data";
import { useLibraryViewStore } from "../library/model/library-view-store";
import { CollectionArtwork } from "./collection-artwork";
import { EditCollectionDialog } from "./create-collection-dialog";
import { formatCollectionUpdated, resolveCollectionWorks } from "./model/collection-works";
import "./collections.css";
import "./collection-details.css";

interface CollectionDetailsScreenProps {
  collectionId: string;
}

export function CollectionDetailsScreen({ collectionId }: CollectionDetailsScreenProps) {
  const navigate = useNavigate();
  const collectionQuery = useCollection(collectionId);
  const deleteCollection = useDeleteCollection(collectionId);
  const libraryQuery = useLibraryWorks();
  const query = useLibraryViewStore((state) => state.query);
  const collection = collectionQuery.data;
  const works = libraryQuery.data ?? [];
  const collectionWorks = collection ? resolveCollectionWorks(collection, works) : [];
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const visibleWorks = normalizedQuery
    ? collectionWorks.filter((work) =>
        [work.title, work.creator, mediaKindLabels[work.kind]].some((value) =>
          value.toLocaleLowerCase().includes(normalizedQuery),
        ),
      )
    : collectionWorks;
  const mediaKinds = [...new Set(collectionWorks.map((work) => mediaKindLabels[work.kind]))];
  const isPending = collectionQuery.isPending || libraryQuery.isPending;
  const isError = collectionQuery.isError || libraryQuery.isError;

  const openWork = (workId: string) =>
    navigate({
      params: { workId },
      search: { collectionId, from: "collection" },
      to: "/works/$workId",
    });

  if (isPending) {
    return (
      <main className="collection-detail collection-detail--state">
        <h1>Loading collection</h1>
      </main>
    );
  }

  if (isError || !collection) {
    return (
      <main className="collection-detail collection-detail--state">
        <Layers3 aria-hidden="true" size={26} />
        <h1>Collection not found</h1>
        <button className="button" onClick={() => navigate({ to: "/collections" })} type="button">
          Back to collections
        </button>
      </main>
    );
  }

  return (
    <motion.main
      animate={{ opacity: 1, y: 0 }}
      className="collection-detail"
      initial={{ opacity: 0, y: 18 }}
      transition={pageTransition}
    >
      <div className="collection-detail__canvas">
        <button
          className="collection-detail__back"
          onClick={() => navigate({ to: "/collections" })}
          type="button"
        >
          <ArrowLeft aria-hidden="true" size={16} />
          Collections
        </button>

        <header className="collection-detail__hero">
          <CollectionArtwork label={collection.name} works={collectionWorks} />
          <div className="collection-detail__intro">
            <span className="eyebrow">Manual collection</span>
            <div className="collection-detail__title-row">
              <h1>{collection.name}</h1>
              <div className="collection-detail__actions">
                <EditCollectionDialog collection={collection} works={works} />
                <ConfirmationDialog
                  confirmLabel="Delete collection"
                  description={`This deletes ${collection.name}, but every work inside it will remain in your library.`}
                  onConfirm={() =>
                    deleteCollection.mutateAsync().then(() => {
                      navigate({ to: "/collections" });
                    })
                  }
                  title="Delete this collection?"
                  trigger={
                    <button className="button collection-detail__delete" type="button">
                      <Trash2 aria-hidden="true" size={16} />
                      Delete
                    </button>
                  }
                />
              </div>
            </div>
            <p>{collection.description || "A personal shelf in your Atlas library."}</p>
            <dl>
              <div>
                <dt>Works</dt>
                <dd>{collectionWorks.length}</dd>
              </div>
              <div>
                <dt>Media</dt>
                <dd>{mediaKinds.join(", ") || "Empty"}</dd>
              </div>
              <div>
                <dt>Activity</dt>
                <dd>{formatCollectionUpdated(collection.updatedAt)}</dd>
              </div>
            </dl>
          </div>
        </header>

        <section className="collection-detail__works" aria-labelledby="collection-works-heading">
          <header>
            <div>
              <span className="eyebrow">Contents</span>
              <h2 id="collection-works-heading">In this collection</h2>
            </div>
            <span>
              Showing {visibleWorks.length} of {collectionWorks.length}
            </span>
          </header>

          {visibleWorks.length ? (
            <div className="collection-detail__grid">
              {visibleWorks.map((work) => (
                <WorkCard key={work.id} onOpen={openWork} view="grid" work={work} />
              ))}
            </div>
          ) : (
            <div className="collections-state collection-detail__empty">
              <BookOpen aria-hidden="true" size={24} />
              <h2>{collectionWorks.length ? "No works found" : "This collection is empty"}</h2>
              <p>
                {collectionWorks.length
                  ? "Try another title or creator."
                  : "Use Edit collection to add works from your library."}
              </p>
            </div>
          )}
        </section>
      </div>
    </motion.main>
  );
}
