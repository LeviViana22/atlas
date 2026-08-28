import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AppProviders } from "../../app/providers";
import { InMemoryLibraryRepository } from "../../infrastructure/mock/in-memory-library-repository";
import { WorkDetailsScreen } from "./work-details-screen";

describe("WorkDetailsScreen", () => {
  it("shows a manga chapter list and updates personal state", async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <WorkDetailsScreen onBack={vi.fn()} workId="after-rain" />
      </AppProviders>,
    );

    expect(await screen.findByRole("heading", { name: "Chapters" })).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Chapters" }).children).toHaveLength(12);
    expect(screen.getByRole("list", { name: "Genres" }).children).toHaveLength(3);
    expect(screen.getByText("雨上がり · Ameagari")).toBeInTheDocument();
    expect(screen.getByText("Japanese")).toBeInTheDocument();
    expect(screen.getByText("9.0 / 10")).toBeInTheDocument();
    expect(screen.getByText("7 of 12 chapters")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Mark complete" }));

    expect(await screen.findByRole("button", { name: "Completed" })).toBeDisabled();
    expect(await screen.findByText("12 of 12 chapters")).toBeInTheDocument();
  });

  it("edits rating, status, and progress in the personal record", async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <WorkDetailsScreen onBack={vi.fn()} workId="after-rain" />
      </AppProviders>,
    );

    await user.click(await screen.findByRole("button", { name: "Edit details" }));
    await user.click(screen.getByRole("tab", { name: "Your record" }));
    await user.click(screen.getByRole("combobox", { name: "Status" }));
    await user.click(screen.getByRole("option", { name: "Saved for later" }));
    await user.clear(screen.getByLabelText("Rating out of 10"));
    await user.type(screen.getByLabelText("Rating out of 10"), "8.5");
    await user.clear(screen.getByLabelText("Current progress"));
    await user.type(screen.getByLabelText("Current progress"), "9");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByText("8.5 / 10")).toBeInTheDocument();
    expect(await screen.findByText("9 of 12 chapters")).toBeInTheDocument();
    expect(await screen.findByText("Saved for later", { selector: "strong" })).toBeInTheDocument();
  });

  it("edits work and edition metadata without changing artwork", async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <WorkDetailsScreen onBack={vi.fn()} workId="after-rain" />
      </AppProviders>,
    );

    await user.click(await screen.findByRole("button", { name: "Edit details" }));
    await user.clear(screen.getByLabelText("Title"));
    await user.type(screen.getByLabelText("Title"), "After the Rain: Revised");
    await user.clear(screen.getByLabelText("Genres and tags"));
    await user.type(screen.getByLabelText("Genres and tags"), "Drama, Memory");
    await user.click(screen.getByRole("tab", { name: "Edition" }));
    const editionPanel = screen.getByRole("tabpanel", { name: "Edition" });
    await user.clear(within(editionPanel).getByLabelText("Edition"));
    await user.type(within(editionPanel).getByLabelText("Edition"), "English paperback");
    await user.type(within(editionPanel).getByLabelText("Publisher"), "Atlas Press");
    await user.type(within(editionPanel).getByLabelText("Pages"), "224");
    await user.type(within(editionPanel).getByLabelText("ISBN-13"), "9780000000002");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(
      await screen.findByRole("heading", { name: "After the Rain: Revised" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Memory")).toBeInTheDocument();
    expect(screen.getByText("English paperback")).toBeInTheDocument();
    expect(screen.getByText("Atlas Press")).toBeInTheDocument();
    expect(screen.getByText("9780000000002")).toBeInTheDocument();
  });

  it("removes the entry after explicit confirmation", async () => {
    const user = userEvent.setup();
    const repository = new InMemoryLibraryRepository();
    const onBack = vi.fn();
    render(
      <AppProviders libraryRepository={repository}>
        <WorkDetailsScreen onBack={onBack} workId="after-rain" />
      </AppProviders>,
    );

    await user.click(await screen.findByRole("button", { name: "Remove" }));
    expect(screen.getByRole("heading", { name: "Remove this entry?" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Remove from library" }));

    expect(onBack).toHaveBeenCalledOnce();
    expect(await repository.getWorkDetails("after-rain")).toBeNull();
  });

  it("uses a square cover and track list for albums", async () => {
    const { container } = render(
      <AppProviders>
        <WorkDetailsScreen onBack={vi.fn()} workId="nocturne-sessions" />
      </AppProviders>,
    );

    await screen.findByRole("heading", { name: "Track list" });
    expect(container.querySelector(".work-details__artwork[data-cover-artwork]")).toHaveAttribute(
      "data-cover-shape",
      "square",
    );
    expect(screen.getByRole("list", { name: "Track list" }).children).toHaveLength(9);
  });
});
