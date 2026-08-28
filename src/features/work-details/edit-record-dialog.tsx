import * as Dialog from "@radix-ui/react-dialog";
import { Pencil, SlidersHorizontal, X } from "lucide-react";
import { type FormEvent, useState } from "react";
import type { UpdateLibraryEntryInput } from "../../application/library-repository";
import type { LibraryStatus, LibraryWork } from "../../domain/work";
import { statusLabels } from "../../domain/work";
import "./edit-record-dialog.css";

interface EditRecordDialogProps {
  onSave: (patch: UpdateLibraryEntryInput) => Promise<void>;
  work: LibraryWork;
}

export function EditRecordDialog({ onSave, work }: EditRecordDialogProps) {
  const [current, setCurrent] = useState(String(work.progress?.current ?? ""));
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [rating, setRating] = useState(String(work.rating ?? ""));
  const [status, setStatus] = useState<LibraryStatus>(work.status);

  const reset = () => {
    setCurrent(String(work.progress?.current ?? ""));
    setError("");
    setRating(String(work.rating ?? ""));
    setStatus(work.status);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setPending(true);

    const parsedRating = rating === "" ? undefined : Number(rating);
    const parsedCurrent = current === "" ? undefined : Number(current);
    const patch: UpdateLibraryEntryInput = {
      rating: parsedRating,
      status,
    };

    if (work.progress && parsedCurrent !== undefined) {
      patch.progress = {
        ...work.progress,
        current: Math.min(Math.max(parsedCurrent, 0), work.progress.total),
      };
    }

    try {
      await onSave(patch);
      setOpen(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Your record could not be updated.");
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog.Root
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (nextOpen) reset();
      }}
      open={open}
    >
      <Dialog.Trigger asChild>
        <button className="button work-details__secondary-action" type="button">
          <Pencil aria-hidden="true" size={15} />
          Edit record
        </button>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="record-dialog__overlay">
          <Dialog.Content className="record-dialog__content">
            <form onSubmit={handleSubmit}>
              <header>
                <span className="record-dialog__mark">
                  <SlidersHorizontal aria-hidden="true" size={18} />
                </span>
                <div>
                  <Dialog.Title>Edit your record</Dialog.Title>
                  <Dialog.Description>{work.title}</Dialog.Description>
                </div>
                <Dialog.Close asChild>
                  <button aria-label="Close record editor" type="button">
                    <X aria-hidden="true" size={17} />
                  </button>
                </Dialog.Close>
              </header>

              <div className="record-dialog__fields">
                <label>
                  <span>Status</span>
                  <select
                    onChange={(event) => setStatus(event.target.value as LibraryStatus)}
                    value={status}
                  >
                    {(Object.entries(statusLabels) as [LibraryStatus, string][]).map(
                      ([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ),
                    )}
                  </select>
                </label>

                <label>
                  <span>Rating out of 10</span>
                  <input
                    inputMode="decimal"
                    max="10"
                    min="1"
                    onChange={(event) => setRating(event.target.value)}
                    placeholder="Not rated"
                    step="0.5"
                    type="number"
                    value={rating}
                  />
                </label>

                {work.progress ? (
                  <label>
                    <span>Current {work.progress.unit}</span>
                    <div className="record-dialog__progress-input">
                      <input
                        aria-label={`Current ${work.progress.unit}`}
                        inputMode="decimal"
                        max={work.progress.total}
                        min="0"
                        onChange={(event) => setCurrent(event.target.value)}
                        required
                        step="1"
                        type="number"
                        value={current}
                      />
                      <span>of {work.progress.total}</span>
                    </div>
                  </label>
                ) : null}
              </div>

              <footer>
                <span aria-live="polite">{error}</span>
                <Dialog.Close asChild>
                  <button className="button" disabled={pending} type="button">
                    Cancel
                  </button>
                </Dialog.Close>
                <button className="button button--primary" disabled={pending} type="submit">
                  {pending ? "Saving…" : "Save changes"}
                </button>
              </footer>
            </form>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
