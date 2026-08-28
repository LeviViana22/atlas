import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CoverArtwork } from "./cover-artwork";

describe("CoverArtwork", () => {
  it("uses a neutral missing-cover state when no artwork exists", () => {
    const { container } = render(<CoverArtwork title="Demian" />);

    const artwork = container.querySelector("[data-cover-artwork]");
    expect(artwork).toHaveAttribute("data-cover-missing");
    expect(artwork).toHaveTextContent("D");
    expect(artwork).not.toHaveAttribute("style");
  });

  it("does not fall back to mock artwork when a provider cover fails", () => {
    const { container } = render(
      <CoverArtwork
        artworkIndex={3}
        artworkUrl="https://covers.openlibrary.org/missing.jpg"
        title="Demian"
      />,
    );

    const image = container.querySelector("img");
    if (!image) throw new Error("Expected provider cover image");
    fireEvent.error(image);

    expect(container.querySelector("[data-cover-missing]")).toBeInTheDocument();
    expect(container.querySelector("img")).toBeNull();
  });
});
