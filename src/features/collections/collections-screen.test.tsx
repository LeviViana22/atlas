import { RouterProvider } from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { AppProviders } from "../../app/providers";
import { createAppRouter } from "../../app/router";
import { useLibraryViewStore } from "../library/model/library-view-store";

function renderCollections() {
  window.history.replaceState(null, "", "/collections");
  const testRouter = createAppRouter();

  render(
    <AppProviders>
      <RouterProvider router={testRouter} />
    </AppProviders>,
  );

  return testRouter;
}

describe("CollectionsScreen", () => {
  beforeEach(() => {
    useLibraryViewStore.setState({ query: "" });
  });

  it("opens a collection and returns item navigation to it", async () => {
    const user = userEvent.setup();
    const testRouter = renderCollections();

    expect(
      await screen.findByRole("heading", { name: "Your curated shelves" }),
    ).toBeInTheDocument();
    expect(await screen.findByText("3 collections")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Collections" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    await user.click(screen.getByRole("button", { name: "Open Quiet hours collection" }));
    expect(
      await screen.findByRole("heading", { name: "Quiet hours", level: 1 }),
    ).toBeInTheDocument();
    expect(testRouter.state.location.pathname).toBe("/collections/quiet-hours");

    await user.click(screen.getByRole("button", { name: "Open Nocturne Sessions details" }));
    expect(
      await screen.findByRole("heading", { name: "Nocturne Sessions", level: 1 }),
    ).toBeInTheDocument();
    expect(testRouter.state.location.search).toEqual({
      collectionId: "quiet-hours",
      from: "collection",
    });

    await user.click(screen.getByRole("button", { name: "Collection" }));
    expect(
      await screen.findByRole("heading", { name: "Quiet hours", level: 1 }),
    ).toBeInTheDocument();
    expect(testRouter.state.location.pathname).toBe("/collections/quiet-hours");
  });

  it("creates a collection from selected library works", async () => {
    const user = userEvent.setup();
    const testRouter = renderCollections();

    await user.click(await screen.findByRole("button", { name: "New collection" }));
    expect(await screen.findByRole("heading", { name: "Create a collection" })).toBeInTheDocument();

    await user.type(screen.getByLabelText("Name"), "Weekend queue");
    await user.type(screen.getByLabelText("Description"), "A few things for Saturday night.");
    await user.click(screen.getByRole("button", { name: /Ruin Signal/ }));
    await user.click(screen.getByRole("button", { name: "Create collection" }));

    expect(
      await screen.findByRole("heading", { name: "Weekend queue", level: 1 }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Showing 1 of 1")).toBeInTheDocument();
    expect(testRouter.state.location.pathname).toBe("/collections/weekend-queue");
  });

  it("edits a collection and its membership", async () => {
    const user = userEvent.setup();
    renderCollections();

    await user.click(await screen.findByRole("button", { name: "Open Quiet hours collection" }));
    await user.click(await screen.findByRole("button", { name: "Edit collection" }));

    const name = screen.getByLabelText("Name");
    await user.clear(name);
    await user.type(name, "Rainy hours");
    await user.click(screen.getByRole("button", { name: /Ruin Signal/ }));
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(
      await screen.findByRole("heading", { name: "Rainy hours", level: 1 }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Showing 5 of 5")).toBeInTheDocument();
  });

  it("deletes a collection while keeping its works in the library", async () => {
    const user = userEvent.setup();
    const testRouter = renderCollections();

    await user.click(await screen.findByRole("button", { name: "Open Quiet hours collection" }));
    await user.click(await screen.findByRole("button", { name: "Delete" }));
    expect(screen.getByRole("heading", { name: "Delete this collection?" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Delete collection" }));

    expect(
      await screen.findByRole("heading", { name: "Your curated shelves" }),
    ).toBeInTheDocument();
    expect(await screen.findByText("2 collections")).toBeInTheDocument();
    expect(testRouter.state.location.pathname).toBe("/collections");
  });
});
