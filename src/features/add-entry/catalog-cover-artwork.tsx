import type { CatalogArtwork } from "../../application/catalog-search";
import { CoverArtwork } from "../../components/media/cover-artwork";

interface CatalogCoverArtworkProps {
  artwork?: CatalogArtwork;
  title: string;
  variant: "portrait" | "square";
}

export function CatalogCoverArtwork({ artwork, title, variant }: CatalogCoverArtworkProps) {
  return (
    <CoverArtwork
      artworkIndex={artwork?.placeholderIndex}
      artworkUrl={artwork?.previewUrl}
      title={title}
      variant={variant}
    />
  );
}
