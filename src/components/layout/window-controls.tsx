import { getCurrentWindow } from "@tauri-apps/api/window";
import { Minus, Square, X } from "lucide-react";

type AppWindow = ReturnType<typeof getCurrentWindow>;
type WindowCommand = (window: AppWindow) => Promise<void>;

async function runWindowCommand(command: WindowCommand) {
  try {
    await command(getCurrentWindow());
  } catch {
    return;
  }
}

export function WindowControls() {
  return (
    <fieldset className="window-controls">
      <legend className="sr-only">Window controls</legend>
      <button
        aria-label="Minimize window"
        className="window-control"
        onClick={() => void runWindowCommand((window) => window.minimize())}
        title="Minimize"
        type="button"
      >
        <Minus aria-hidden="true" size={16} strokeWidth={1.5} />
      </button>
      <button
        aria-label="Maximize or restore window"
        className="window-control"
        onClick={() => void runWindowCommand((window) => window.toggleMaximize())}
        title="Maximize or restore"
        type="button"
      >
        <Square aria-hidden="true" size={13} strokeWidth={1.5} />
      </button>
      <button
        aria-label="Close window"
        className="window-control window-control--close"
        onClick={() => void runWindowCommand((window) => window.close())}
        title="Close"
        type="button"
      >
        <X aria-hidden="true" size={17} strokeWidth={1.5} />
      </button>
    </fieldset>
  );
}
