import { convertFileSrc } from "@tauri-apps/api/core";
import clsx from "clsx";
import { type CSSProperties, useState } from "react";
import "./cover-artwork.css";

const devSpritePositions = {
  landscape: [
    "0% 13.636%",
    "33.333% 13.636%",
    "66.666% 13.636%",
    "100% 13.636%",
    "0% 86.364%",
    "33.333% 86.364%",
    "66.666% 86.364%",
    "100% 86.364%",
  ],
  portrait: [
    "4.45% 0%",
    "34.82% 0%",
    "65.18% 0%",
    "95.55% 0%",
    "4.45% 100%",
    "34.82% 100%",
    "65.18% 100%",
    "95.55% 100%",
  ],
  square: [
    "0% 0%",
    "33.333% 0%",
    "66.666% 0%",
    "100% 0%",
    "0% 100%",
    "33.333% 100%",
    "66.666% 100%",
    "100% 100%",
  ],
} as const;

interface CoverArtworkProps {
  artworkIndex?: number;
  artworkPath?: string;
  artworkUrl?: string;
  className?: string;
  title?: string;
  variant?: "landscape" | "portrait" | "square";
}

export function CoverArtwork({
  artworkIndex,
  artworkPath,
  artworkUrl,
  className,
  title = "",
  variant = "portrait",
}: CoverArtworkProps) {
  const [failedSources, setFailedSources] = useState<string[]>([]);
  const localUrl = artworkPath ? convertFileSrc(artworkPath) : undefined;
  const externalSources = [localUrl, artworkUrl].filter((source): source is string =>
    Boolean(source),
  );
  const source = externalSources.find((candidate) => !failedSources.includes(candidate));

  if (source) {
    return (
      <img
        alt=""
        className={clsx("cover-artwork", className)}
        data-cover-artwork
        data-cover-shape={variant}
        draggable={false}
        loading="lazy"
        onError={() => setFailedSources((current) => [...current, source])}
        referrerPolicy="no-referrer"
        src={source}
      />
    );
  }

  if (
    import.meta.env.DEV &&
    externalSources.length === 0 &&
    artworkIndex !== undefined &&
    artworkIndex >= 0
  ) {
    const position = devSpritePositions[variant][artworkIndex];
    if (position) {
      const style = {
        backgroundImage: "url(/src/assets/mock-cover-sheet.png)",
        backgroundPosition: position,
      } satisfies CSSProperties;
      return (
        <div
          aria-hidden="true"
          className={clsx("cover-artwork", className)}
          data-cover-artwork
          data-cover-shape={variant}
          style={style}
        />
      );
    }
  }

  const initial = title.trim().charAt(0).toLocaleUpperCase();

  return (
    <div
      aria-hidden="true"
      className={clsx("cover-artwork", "cover-artwork--missing", className)}
      data-cover-artwork
      data-cover-missing
      data-cover-shape={variant}
    >
      {initial ? <span>{initial}</span> : null}
    </div>
  );
}
