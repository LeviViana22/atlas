import { RouterProvider } from "@tanstack/react-router";
import { render, screen, within } from "@testing-library/react";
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

    await user.type(
      within(dialog).getByRole("textbox", { name: "Search external catalogs" }),
      "After the Rain",
    );
    await user.click(within(dialog).getByRole("button", { name: /After the Rain/ }));

    expect(within(dialog).getByText("Possible duplicate")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Already in library" })).toBeDisabled();
  });

  it("switches to media-aware manual creation", async () => {
    const user = userEvent.setup();
    renderApp();

    await user.click(await screen.findByRole("button", { name: "Quick add" }));
    const dialog = await screen.findByRole("dialog", { name: "Add to Atlas" });
    await user.click(within(dialog).getByRole("tab", { name: "Create manually" }));
    await user.click(within(dialog).getByRole("button", { name: "Music" }));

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

  it("imports a catalog result into the shared library", async () => {
    const user = userEvent.setup();
    renderApp();

    await user.click(await screen.findByRole("button", { name: "Quick add" }));
    const dialog = await screen.findByRole("dialog", { name: "Add to Atlas" });

    await user.click(within(dialog).getByRole("button", { name: "Add to library" }));
    expect(await within(dialog).findByRole("button", { name: "Added to library" })).toBeDisabled();

    await user.click(within(dialog).getByRole("button", { name: "Close add workspace" }));
    expect(
      await screen.findByRole("button", { name: "Open The Quiet Geometry details" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Showing 9 of 9")).toBeInTheDocument();
  });
});
