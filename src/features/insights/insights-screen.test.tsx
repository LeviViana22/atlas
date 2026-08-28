import { RouterProvider } from "@tanstack/react-router";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AppProviders } from "../../app/providers";
import { createAppRouter } from "../../app/router";

function renderInsights() {
  window.history.replaceState(null, "", "/insights");
  const testRouter = createAppRouter();

  render(
    <AppProviders>
      <RouterProvider router={testRouter} />
    </AppProviders>,
  );

  return testRouter;
}

describe("InsightsScreen", () => {
  it("summarizes the repository library without gamifying it", async () => {
    renderInsights();

    expect(
      await screen.findByRole("heading", { name: "A quieter view of your library" }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Based on 8 works")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Insights" })).toHaveAttribute("aria-current", "page");

    const snapshot = screen.getByRole("region", { name: "Library snapshot" });
    expect(within(snapshot).getByRole("article", { name: "Completed" })).toHaveTextContent(
      "Completed3",
    );
    expect(within(snapshot).getByRole("article", { name: "Average rating" })).toHaveTextContent(
      "9.0",
    );
    expect(screen.getByRole("heading", { name: "Books lead your shelves" })).toBeInTheDocument();
  });

  it("returns item navigation to Insights and recomputes after a library change", async () => {
    const user = userEvent.setup();
    const testRouter = renderInsights();

    await user.click(
      await screen.findByRole("button", {
        name: "Open Nocturne Sessions details from Insights",
      }),
    );
    expect(
      await screen.findByRole("heading", { name: "Nocturne Sessions", level: 1 }),
    ).toBeInTheDocument();
    expect(testRouter.state.location.search).toEqual({ from: "insights" });

    await user.click(screen.getByRole("button", { name: "Mark complete" }));
    await user.click(await screen.findByRole("button", { name: "Insights" }));

    const completed = await screen.findByRole("article", { name: "Completed" });
    expect(completed).toHaveTextContent("Completed4");
    expect(testRouter.state.location.pathname).toBe("/insights");
  });
});
