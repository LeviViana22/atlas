import * as Dialog from "@radix-ui/react-dialog";
import { AlertTriangle, X } from "lucide-react";
import { type ReactElement, useState } from "react";
import "./confirmation-dialog.css";

interface ConfirmationDialogProps {
  confirmLabel: string;
  description: string;
  onConfirm: () => Promise<void>;
  title: string;
  trigger: ReactElement;
}

export function ConfirmationDialog({
  confirmLabel,
  description,
  onConfirm,
  title,
  trigger,
}: ConfirmationDialogProps) {
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);

  const handleConfirm = async () => {
    setError("");
    setPending(true);
    try {
      await onConfirm();
      setOpen(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The action could not be completed.");
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog.Root
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) setError("");
      }}
      open={open}
    >
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="confirmation-dialog__overlay">
          <Dialog.Content className="confirmation-dialog__content">
            <header>
              <span className="confirmation-dialog__mark">
                <AlertTriangle aria-hidden="true" size={19} />
              </span>
              <div>
                <Dialog.Title>{title}</Dialog.Title>
                <Dialog.Description>{description}</Dialog.Description>
              </div>
              <Dialog.Close asChild>
                <button aria-label="Close confirmation" type="button">
                  <X aria-hidden="true" size={17} />
                </button>
              </Dialog.Close>
            </header>

            <footer>
              <span aria-live="polite">{error}</span>
              <Dialog.Close asChild>
                <button className="button" disabled={pending} type="button">
                  Cancel
                </button>
              </Dialog.Close>
              <button
                className="button confirmation-dialog__confirm"
                disabled={pending}
                onClick={handleConfirm}
                type="button"
              >
                {pending ? "Removing…" : confirmLabel}
              </button>
            </footer>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
