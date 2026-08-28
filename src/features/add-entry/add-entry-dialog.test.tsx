import { RouterProvider } from "@tanstack/react-router";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { AppProviders } from "../../app/providers";
import { createAppRouter } from "../../app/router";
import { useLibraryViewStore } from "../library/model/library-view-store";

function renderApp() {
  window.history.replaceState(null, "", "/");

  render(
    <AppProviders>
      <RouterProvider router={createAppRouter()} />
    </AppProviders>,
  );
}

describe("AddEntryDialog", () => {
  beforeEach(() => {
    useLibraryViewStore.setState({ query: "" });
  });

  it("searches external catalogs and warns about library duplicates", async () => {
    const user = userEvent.setup();
    renderApp();

    await user.click(await screen.findByRole("button", { name: "Quick add" }));
    const dialog = await screen.findByRole("dialog", { name: "Add to Atlas" });

    const searchInput = within(dialog).getByRole("textbox", {
      name: "Search external catalogs",
    });
    fireEvent.change(searchInput, {
      target: { value: "After the Rain" },
    });
    expect(
      within(dialog).queryByRole("button", { name: /After the Rain/ }),
    ).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Search" }));
    await user.click(await within(dialog).findByRole("button", { name: /After the Rain/ }));

    await user.type(searchInput, " revised");
    expect(within(dialog).getByRole("button", { name: /After the Rain/ })).toBeInTheDocument();

    expect(within(dialog).getByText("Possible duplicate")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Already in library" })).toBeDisabled();
  }, 10_000);

  it("switches to media-aware manual creation", async () => {
    const user = userEvent.setup();
    renderApp();

    await user.click(await screen.findByRole("button", { name: "Quick add" }));
    const dialog = await screen.findByRole("dialog", { name: "Add to Atlas" });
    await user.click(within(dialog).getByRole("tab", { name: "Create manually" }));
    await user.click(within(dialog).getByRole("button", { name: /^Music/ }));

    await user.type(within(dialog).getByLabelText("Title *"), "Aperture Studies");
    await user.type(within(dialog).getByLabelText("Primary artist *"), "Lena Park");

    expect(within(dialog).getByLabelText("Record label")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Create entry" }));
    expect(
      await within(dialog).findByRole("button", { name: "Entry created" }),
    ).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Close add workspace" }));
    expect(
      await screen.findByRole("button", { name: "Open Aperture Studies details" }),
    ).toBeInTheDocument();
  });

  it("creates Anime entries with episode-aware metadata", async () => {
    const user = userEvent.setup();
    renderApp();

    await user.click(await screen.findByRole("button", { name: "Quick add" }));
    const dialog = await screen.findByRole("dialog", { name: "Add to Atlas" });
    await user.click(within(dialog).getByRole("tab", { name: "Create manually" }));
    await user.click(within(dialog).getByRole("button", { name: "Anime" }));

    expect(within(dialog).getByLabelText("Studio *")).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Episodes")).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Format")).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Season")).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Airing status")).toBeInTheDocument();

    await user.type(within(dialog).getByLabelText("Title *"), "Neon Reverie");
    await user.type(within(dialog).getByLabelText("Studio *"), "Studio Meridian");
    await user.click(within(dialog).getByRole("button", { name: "Create entry" }));
    expect(
      await within(dialog).findByRole("button", { name: "Entry created" }),
    ).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Close add workspace" }));
    expect(
      await screen.findByRole("button", { name: "Open Neon Reverie details" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Anime" })).toHaveTextContent("1");
  });

  it("imports a catalog result into the shared library", async () => {
    const user = userEvent.setup();
    renderApp();

    await user.click(await screen.findByRole("button", { name: "Quick add" }));
    const dialog = await screen.findByRole("dialog", { name: "Add to Atlas" });
    await user.type(
      within(dialog).getByRole("textbox", { name: "Search external catalogs" }),
      "The Quiet Geometry{Enter}",
    );

    await user.click(await within(dialog).findByRole("button", { name: "Add to library" }));
    expect(await within(dialog).findByRole("button", { name: "Added to library" })).toBeDisabled();

    await user.click(within(dialog).getByRole("button", { name: "Close add workspace" }));
    expect(
      await screen.findByRole("button", { name: "Open The Quiet Geometry details" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Showing 9 of 9")).toBeInTheDocument();
  });

  it("only enables sources compatible with the selected media type", async () => {
    const user = userEvent.setup();
    renderApp();

    await user.click(await screen.findByRole("button", { name: "Quick add" }));
    const dialog = await screen.findByRole("dialog", { name: "Add to Atlas" });
    await user.click(within(dialog).getByRole("button", { name: /^Music/ }));

    expect(within(dialog).getByText("1 connected source")).toBeInTheDocument();
    expect(within(dialog).getByRole("checkbox", { name: /Open Library/ })).toBeDisabled();
    expect(within(dialog).getByRole("checkbox", { name: /^MusicBrainz/ })).toBeEnabled();

    await user.click(within(dialog).getByRole("button", { name: /^Anime/ }));
    expect(within(dialog).getByText("0 connected sources")).toBeInTheDocument();
    expect(within(dialog).getByRole("checkbox", { name: /^MusicBrainz/ })).toBeDisabled();
  });
});
