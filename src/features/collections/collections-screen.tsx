import { useNavigate } from "@tanstack/react-router";
import { ArrowRight, FolderHeart } from "lucide-react";
import { motion } from "motion/react";
import { pageTransition } from "../../design-system/motion";
import { useCollections, useLibraryWorks } from "../../hooks/use-library-data";
import { useLibraryViewStore } from "../library/model/library-view-store";
import { CollectionArtwork } from "./collection-artwork";
import { CreateCollectionDialog } from "./create-collection-dialog";
import {
  collectionMatchesQuery,
  formatCollectionUpdated,
  resolveCollectionWorks,
} from "./model/collection-works";
import "./collections.css";

export function CollectionsScreen() {
  const navigate = useNavigate();
  const collectionsQuery = useCollections();
  const libraryQuery = useLibraryWorks();
  const query = useLibraryViewStore((state) => state.query);
  const collections = collectionsQuery.data ?? [];
  const works = libraryQuery.data ?? [];
  const visibleCollections = collections.filter((collection) =>
    collectionMatchesQuery(collection, works, query),
  );
  const isPending = collectionsQuery.isPending || libraryQuery.isPending;
  const isError = collectionsQuery.isError || libraryQuery.isError;
  const openCollection = (collectionId: string) =>
    navigate({ params: { collectionId }, to: "/collections/$collectionId" });

  return (
    <motion.main
      animate={{ opacity: 1, y: 0 }}
      className="collections-screen"
      initial={{ opacity: 0, y: 18 }}
      transition={pageTransition}
    >
      <div className="collections-screen__canvas">
        <header className="collections-heading">
          <div>
            <span className="eyebrow">Collections</span>
            <h1>Your curated shelves</h1>
            <p>Gather works around a mood, an idea, or something only you can name.</p>
          </div>
          <CreateCollectionDialog
            onCreated={(collectionId) => openCollection(collectionId)}
            works={works}
          />
        </header>

        <div className="collections-count" aria-live="polite">
          <strong>
            {visibleCollections.length}{" "}
            {visibleCollections.length === 1 ? "collection" : "collections"}
          </strong>
          <span>{query ? `Matching “${query}”` : "Manual shelves"}</span>
        </div>

        {isPending ? (
          <div className="collections-state">
            <h2>Loading collections</h2>
          </div>
        ) : isError ? (
          <div className="collections-state">
            <h2>Collections are unavailable</h2>
            <p>Atlas could not load your curated shelves.</p>
          </div>
        ) : visibleCollections.length ? (
          <div className="collections-grid">
            {visibleCollections.map((collection) => {
              const collectionWorks = resolveCollectionWorks(collection, works);
              return (
                <button
                  aria-label={`Open ${collection.name} collection`}
                  className="collection-card"
                  key={collection.id}
                  onClick={() => openCollection(collection.id)}
                  type="button"
                >
                  <CollectionArtwork label={collection.name} works={collectionWorks} />
                  <span className="collection-card__copy">
                    <span className="collection-card__title-row">
                      <strong>{collection.name}</strong>
                      <ArrowRight aria-hidden="true" size={17} />
                    </span>
                    <span className="collection-card__description">{collection.description}</span>
                    <span className="collection-card__meta">
                      <span>
                        {collectionWorks.length} {collectionWorks.length === 1 ? "work" : "works"}
                      </span>
                      <span>{formatCollectionUpdated(collection.updatedAt)}</span>
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="collections-state">
            <FolderHeart aria-hidden="true" size={26} />
            <h2>{collections.length ? "No collections found" : "Create your first collection"}</h2>
            <p>
              {collections.length
                ? "Try another collection name, title, or creator."
                : "Collect works around a subject, season, or feeling."}
            </p>
          </div>
        )}
      </div>
    </motion.main>
  );
}
