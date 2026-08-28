import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { WindowControls } from "./window-controls";

const windowCommands = vi.hoisted(() => ({
  close: vi.fn().mockResolvedValue(undefined),
  minimize: vi.fn().mockResolvedValue(undefined),
  toggleMaximize: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@tauri-apps/api/window", () => ({
  getCurrentWindow: () => windowCommands,
}));

describe("WindowControls", () => {
  it("connects each custom title-bar control to the Tauri window", async () => {
    const user = userEvent.setup();
    render(<WindowControls />);

    await user.click(screen.getByRole("button", { name: "Minimize window" }));
    await user.click(screen.getByRole("button", { name: "Maximize or restore window" }));
    await user.click(screen.getByRole("button", { name: "Close window" }));

    expect(windowCommands.minimize).toHaveBeenCalledOnce();
    expect(windowCommands.toggleMaximize).toHaveBeenCalledOnce();
    expect(windowCommands.close).toHaveBeenCalledOnce();
  });
});
