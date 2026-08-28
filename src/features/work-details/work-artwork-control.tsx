import { isTauri } from "@tauri-apps/api/core";
import { ImagePlus, RotateCcw } from "lucide-react";
import { useState } from "react";
import { CoverArtwork } from "../../components/media/cover-artwork";
import type { LibraryWork } from "../../domain/work";
import { useReplaceWorkArtwork, useRestoreProviderArtwork } from "../../hooks/use-library-data";
import { selectCoverFile } from "../../infrastructure/tauri/select-cover-file";

interface WorkArtworkControlProps {
  coverShape: "portrait" | "square";
  work: LibraryWork;
}

export function WorkArtworkControl({ coverShape, work }: WorkArtworkControlProps) {
  const [error, setError] = useState<string | null>(null);
  const replaceArtwork = useReplaceWorkArtwork(work.id);
  const restoreArtwork = useRestoreProviderArtwork(work.id);
  const desktop = isTauri();
  const pending = replaceArtwork.isPending || restoreArtwork.isPending;

  const chooseArtwork = async () => {
    if (!desktop || pending) return;
    setError(null);
    try {
      const sourcePath = await selectCoverFile();
      if (sourcePath) await replaceArtwork.mutateAsync(sourcePath);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Atlas could not import this artwork.");
    }
  };

  const restoreProviderArtwork = async () => {
    if (pending) return;
    setError(null);
    try {
      await restoreArtwork.mutateAsync();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Atlas could not restore this artwork.");
    }
  };

  return (
    <div className="work-artwork-control">
      <button
        aria-label={`Change cover artwork for ${work.title}`}
        className="work-details__artwork-frame"
        data-cover-shape={coverShape}
        disabled={!desktop || pending}
        onClick={chooseArtwork}
        type="button"
      >
        <CoverArtwork
          artworkIndex={work.artworkIndex}
          artworkPath={work.artworkPath}
          artworkUrl={work.artworkUrl}
          className="work-details__artwork"
          title={work.title}
          variant={coverShape}
        />
        {desktop ? (
          <span className="work-artwork-control__change">
            <ImagePlus aria-hidden="true" size={16} />
            {pending ? "Importing…" : "Change cover"}
          </span>
        ) : null}
      </button>

      {desktop && work.artworkOrigin === "manual" && work.providerArtworkAvailable ? (
        <button
          className="work-artwork-control__restore"
          disabled={pending}
          onClick={restoreProviderArtwork}
          type="button"
        >
          <RotateCcw aria-hidden="true" size={13} />
          Restore provider cover
        </button>
      ) : null}

      {error ? (
        <span className="work-artwork-control__error" role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}
