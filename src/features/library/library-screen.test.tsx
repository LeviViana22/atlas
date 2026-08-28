import { RouterProvider } from "@tanstack/react-router";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { AppProviders } from "../../app/providers";
import { createAppRouter } from "../../app/router";
import { useLibraryViewStore } from "./model/library-view-store";

function renderApp() {
  window.history.replaceState(null, "", "/");
  const testRouter = createAppRouter();

  render(
    <AppProviders>
      <RouterProvider router={testRouter} />
    </AppProviders>,
  );

  return testRouter;
}

describe("LibraryScreen", () => {
  beforeEach(() => {
    useLibraryViewStore.setState({
      filter: "all",
      minimumRating: 0,
      query: "",
      release: "all",
      sort: "recent",
      status: "all",
      view: "grid",
    });
  });

  it("filters the collection and navigates to an item page", async () => {
    const user = userEvent.setup();
    const testRouter = renderApp();

    await user.click(await screen.findByRole("button", { name: "Games" }));

    expect(
      screen.getAllByRole("button", { name: "Open Ruin Signal details" }).length,
    ).toBeGreaterThan(0);
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: "Open Rooms of Light details" })).toBeNull();
    });

    await user.click(screen.getByRole("button", { name: "Open Ruin Signal details" }));

    expect(
      await screen.findByRole("heading", { name: "Ruin Signal", level: 1 }),
    ).toBeInTheDocument();
    expect(testRouter.state.location.pathname).toBe("/works/ruin-signal");
    expect(screen.queryByRole("complementary", { name: "Ruin Signal details" })).toBeNull();
  });

  it("uses media-appropriate cover proportions", async () => {
    renderApp();

    const albumArtwork = (
      await screen.findByRole("button", {
        name: "Open Nocturne Sessions details",
      })
    ).querySelector("[data-cover-artwork]");
    const bookArtwork = screen
      .getByRole("button", { name: "Open The Northbound Line details" })
      .querySelector("[data-cover-artwork]");

    expect(albumArtwork).toHaveAttribute("data-cover-shape", "square");
    expect(bookArtwork).toHaveAttribute("data-cover-shape", "portrait");
  });

  it("labels every floating navigation item with a tooltip", async () => {
    const user = userEvent.setup();
    renderApp();

    await user.hover(await screen.findByRole("link", { name: "Timeline" }));

    expect(await screen.findByRole("tooltip")).toHaveTextContent("Timeline");
  });

  it("keeps personal-state updates after navigating back to the library", async () => {
    const user = userEvent.setup();
    renderApp();

    await user.click(await screen.findByRole("button", { name: "Open After the Rain details" }));
    await user.click(await screen.findByRole("button", { name: "Mark complete" }));
    expect(await screen.findByRole("button", { name: "Completed" })).toBeDisabled();

    const backButton = screen
      .getAllByRole("button", { name: "Library" })
      .find((button) => button.classList.contains("work-details__back"));
    if (!backButton) throw new Error("Missing detail-page back button");
    await user.click(backButton);
    const card = await screen.findByRole("button", { name: "Open After the Rain details" });
    expect(within(card).getByText("Completed")).toBeInTheDocument();
  });
});
