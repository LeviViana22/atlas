import { RouterProvider } from "@tanstack/react-router";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AppProviders } from "../../app/providers";
import { createAppRouter } from "../../app/router";

function renderNow() {
  window.history.replaceState(null, "", "/now");
  const testRouter = createAppRouter();

  render(
    <AppProviders>
      <RouterProvider router={testRouter} />
    </AppProviders>,
  );

  return testRouter;
}

describe("NowScreen", () => {
  it("shows active media and returns item navigation to Now", async () => {
    const user = userEvent.setup();
    const testRouter = renderNow();

    expect(await screen.findByRole("heading", { name: "Your active shelf" })).toBeInTheDocument();
    expect(await screen.findByText("3 works in progress")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Now" })).toHaveAttribute("aria-current", "page");

    await user.click(screen.getByRole("button", { name: "Open Nocturne Sessions details" }));
    expect(
      await screen.findByRole("heading", { name: "Nocturne Sessions", level: 1 }),
    ).toBeInTheDocument();
    expect(testRouter.state.location.pathname).toBe("/works/nocturne-sessions");
    expect(testRouter.state.location.search).toEqual({ from: "now" });

    await user.click(screen.getByRole("button", { name: "Now" }));
    expect(await screen.findByRole("heading", { name: "Your active shelf" })).toBeInTheDocument();
    expect(testRouter.state.location.pathname).toBe("/now");
  });

  it("reacts when an active work is completed", async () => {
    const user = userEvent.setup();
    renderNow();

    await user.click(await screen.findByRole("button", { name: "Open Nocturne Sessions details" }));
    await user.click(await screen.findByRole("button", { name: "Mark complete" }));
    await user.click(await screen.findByRole("button", { name: "Now" }));

    expect(await screen.findByText("2 works in progress")).toBeInTheDocument();
    const recentItem = screen
      .getAllByRole("button")
      .find((button) => button.textContent?.includes("Nocturne Sessions"));
    if (!recentItem) throw new Error("Missing Nocturne Sessions recent activity");

    await waitFor(() => {
      expect(within(recentItem).getByText("Completed just now")).toBeInTheDocument();
      expect(within(recentItem).getByText("Completed")).toBeInTheDocument();
    });
  });
});
