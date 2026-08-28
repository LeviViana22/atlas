import type { CSSProperties } from "react";
import coverSheetUrl from "../../assets/mock-cover-sheet.png";

const portraitPositions = [
  "4.45% 0%",
  "34.82% 0%",
  "65.18% 0%",
  "95.55% 0%",
  "4.45% 100%",
  "34.82% 100%",
  "65.18% 100%",
  "95.55% 100%",
] as const;

const squarePositions = [
  "0% 0%",
  "33.333% 0%",
  "66.666% 0%",
  "100% 0%",
  "0% 100%",
  "33.333% 100%",
  "66.666% 100%",
  "100% 100%",
] as const;

const landscapePositions = [
  "0% 13.636%",
  "33.333% 13.636%",
  "66.666% 13.636%",
  "100% 13.636%",
  "0% 86.364%",
  "33.333% 86.364%",
  "66.666% 86.364%",
  "100% 86.364%",
] as const;

interface CoverArtworkProps {
  artworkIndex: number;
  className?: string;
  variant?: "landscape" | "portrait" | "square";
}

export function CoverArtwork({ artworkIndex, className, variant = "portrait" }: CoverArtworkProps) {
  const positions =
    variant === "landscape"
      ? landscapePositions
      : variant === "square"
        ? squarePositions
        : portraitPositions;
  const style = {
    backgroundImage: `url(${coverSheetUrl})`,
    backgroundPosition: positions[artworkIndex] ?? positions[0],
  } satisfies CSSProperties;

  return (
    <div
      aria-hidden="true"
      className={className}
      data-cover-artwork
      data-cover-shape={variant}
      style={style}
    />
  );
}
