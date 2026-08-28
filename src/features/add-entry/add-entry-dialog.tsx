import * as Dialog from "@radix-ui/react-dialog";
import { BookMarked, FilePenLine, Plus, Search, X } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { tabTransition } from "../../design-system/motion";
import { CatalogSearchPane } from "./catalog-search-pane";
import { ManualEntryPane } from "./manual-entry-pane";
import "./add-entry-dialog.css";
import "./catalog-search-pane.css";
import "./catalog-preview.css";
import "./manual-entry-pane.css";
import "./add-entry-responsive.css";

type AddEntryMode = "manual" | "search";

export function AddEntryDialog() {
  const [manualTitle, setManualTitle] = useState("");
  const [mode, setMode] = useState<AddEntryMode>("search");

  const switchToManual = (title = "") => {
    setManualTitle(title);
    setMode("manual");
  };

  return (
    <Dialog.Root
      onOpenChange={(open) => {
        if (!open) {
          setMode("search");
          setManualTitle("");
        }
      }}
    >
      <Dialog.Trigger asChild>
        <button className="button button--primary add-entry-trigger" type="button">
          <Plus aria-hidden="true" size={17} />
          Quick add
        </button>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="add-dialog__overlay">
          <Dialog.Content className="add-dialog__content">
            <header className="add-dialog__header">
              <div className="add-dialog__title-group">
                <span className="add-dialog__mark">
                  <BookMarked aria-hidden="true" size={18} />
                </span>
                <div>
                  <Dialog.Title>Add to Atlas</Dialog.Title>
                  <Dialog.Description>
                    Search connected catalogs or build a complete entry yourself.
                  </Dialog.Description>
                </div>
              </div>

              <div className="add-dialog__tabs" role="tablist" aria-label="Entry creation method">
                <button
                  aria-controls="add-entry-panel"
                  aria-selected={mode === "search"}
                  id="add-entry-search-tab"
                  onClick={() => setMode("search")}
                  role="tab"
                  type="button"
                >
                  <Search aria-hidden="true" size={15} />
                  Search sources
                </button>
                <button
                  aria-controls="add-entry-panel"
                  aria-selected={mode === "manual"}
                  id="add-entry-manual-tab"
                  onClick={() => switchToManual()}
                  role="tab"
                  type="button"
                >
                  <FilePenLine aria-hidden="true" size={15} />
                  Create manually
                </button>
              </div>

              <div className="add-dialog__header-actions">
                <Dialog.Close asChild>
                  <button aria-label="Close add workspace" type="button">
                    <X aria-hidden="true" size={18} />
                  </button>
                </Dialog.Close>
              </div>
            </header>

            <motion.div
              animate={{ opacity: 1, y: 0 }}
              className="add-dialog__body"
              id="add-entry-panel"
              initial={{ opacity: 0, y: 10 }}
              key={mode}
              aria-labelledby={mode === "search" ? "add-entry-search-tab" : "add-entry-manual-tab"}
              role="tabpanel"
              transition={tabTransition}
            >
              {mode === "search" ? (
                <CatalogSearchPane onSwitchToManual={switchToManual} />
              ) : (
                <ManualEntryPane
                  initialTitle={manualTitle}
                  onSwitchToSearch={() => setMode("search")}
                />
              )}
            </motion.div>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
