import { BookMarked } from "lucide-react";
import { CoverArtwork } from "../../components/media/cover-artwork";
import type { LibraryWork } from "../../domain/work";

interface CollectionArtworkProps {
  label: string;
  works: LibraryWork[];
}

export function CollectionArtwork({ label, works }: CollectionArtworkProps) {
  const previewWorks = works.slice(0, 4);

  return (
    <div aria-label={`${label} cover preview`} className="collection-artwork" role="img">
      {previewWorks.length ? (
        previewWorks.map((work) => {
          const shape = work.kind === "album" ? "square" : "portrait";
          return (
            <span data-cover-shape={shape} key={work.id}>
              <CoverArtwork
                artworkIndex={work.artworkIndex}
                artworkPath={work.artworkCardPath ?? work.artworkPath}
                artworkUrl={work.artworkUrl}
                title={work.title}
                variant={shape}
              />
            </span>
          );
        })
      ) : (
        <span className="collection-artwork__empty">
          <BookMarked aria-hidden="true" size={28} strokeWidth={1.5} />
        </span>
      )}
    </div>
  );
}
