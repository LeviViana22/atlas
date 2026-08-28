import { RouterProvider } from "@tanstack/react-router";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AppProviders } from "../../app/providers";
import { createAppRouter } from "../../app/router";

function renderTimeline() {
  window.history.replaceState(null, "", "/timeline");
  const testRouter = createAppRouter();

  render(
    <AppProviders>
      <RouterProvider router={testRouter} />
    </AppProviders>,
  );

  return testRouter;
}

describe("TimelineScreen", () => {
  it("groups library history and filters it by activity type", async () => {
    const user = userEvent.setup();
    renderTimeline();

    expect(await screen.findByRole("heading", { name: "Your media history" })).toBeInTheDocument();
    expect(await screen.findByText("8 events")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Timeline" })).toHaveAttribute("aria-current", "page");

    await user.click(screen.getByRole("button", { name: /Completed 3/ }));

    expect(
      screen.getByRole("button", { name: "Open Tidal Monuments details from Completed" }),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(
        screen.queryByRole("button", {
          name: "Open The Northbound Line details from Made progress",
        }),
      ).not.toBeInTheDocument();
    });
  });

  it("returns item navigation to Timeline and reflects new activity", async () => {
    const user = userEvent.setup();
    const testRouter = renderTimeline();

    await user.click(
      await screen.findByRole("button", {
        name: "Open The Northbound Line details from Made progress",
      }),
    );
    expect(
      await screen.findByRole("heading", { name: "The Northbound Line", level: 1 }),
    ).toBeInTheDocument();
    expect(testRouter.state.location.search).toEqual({ from: "timeline" });

    await user.click(screen.getByRole("button", { name: "Mark complete" }));
    await user.click(await screen.findByRole("button", { name: "Timeline" }));

    expect(await screen.findByText("9 events")).toBeInTheDocument();
    expect(
      await screen.findByRole("button", {
        name: "Open The Northbound Line details from Completed",
      }),
    ).toBeInTheDocument();
    expect(testRouter.state.location.pathname).toBe("/timeline");
  });
});
