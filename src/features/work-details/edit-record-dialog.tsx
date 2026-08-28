import * as Dialog from "@radix-ui/react-dialog";
import * as Tabs from "@radix-ui/react-tabs";
import { BookOpen, Library, Pencil, SlidersHorizontal, UserRound, X } from "lucide-react";
import { AnimatePresence, motion, useIsPresent } from "motion/react";
import {
  type FormEvent,
  forwardRef,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { EditLibraryRecordInput } from "../../application/library-repository";
import { atlasEase } from "../../design-system/motion";
import type { LibraryWork } from "../../domain/work";
import {
  createEditRecordForm,
  type EditRecordFormState,
  type EditRecordSection,
  toEditLibraryRecordInput,
} from "./edit-record-form";
import { EditionMetadataEditor } from "./edition-metadata-editor";
import { PersonalRecordEditor } from "./personal-record-editor";
import { WorkMetadataEditor } from "./work-metadata-editor";
import "./edit-record-dialog.css";

interface EditRecordDialogProps {
  onSave: (input: EditLibraryRecordInput) => Promise<void>;
  work: LibraryWork;
}

const sections = [
  { icon: BookOpen, label: "Work", value: "work" },
  { icon: Library, label: "Edition", value: "edition" },
  { icon: UserRound, label: "Your record", value: "personal" },
] as const;
const MotionDialogContent = motion.create(Dialog.Content);

const panelVariants = {
  enter: (direction: number) => ({ opacity: 0, x: direction * 12 }),
  exit: (direction: number) => ({ opacity: 0, x: direction * -9 }),
  visible: { opacity: 1, x: 0 },
};

interface RecordDialogPanelProps {
  children: ReactNode;
  direction: number;
  section: EditRecordSection;
}

const RecordDialogPanel = forwardRef<HTMLElement, RecordDialogPanelProps>(
  function RecordDialogPanel({ children, direction, section }, ref) {
    const isPresent = useIsPresent();

    return (
      <motion.section
        animate="visible"
        aria-hidden={isPresent ? undefined : true}
        aria-labelledby={`record-tab-${section}`}
        className="record-dialog__panel"
        custom={direction}
        exit="exit"
        id={`record-panel-${section}`}
        initial="enter"
        ref={ref}
        role="tabpanel"
        style={{ pointerEvents: isPresent ? "auto" : "none" }}
        transition={{ duration: 0.2, ease: atlasEase }}
        variants={panelVariants}
      >
        {children}
      </motion.section>
    );
  },
);

export function EditRecordDialog({ onSave, work }: EditRecordDialogProps) {
  const [error, setError] = useState("");
  const [form, setForm] = useState(() => createEditRecordForm(work));
  const [open, setOpen] = useState(false);
  const [panelHeight, setPanelHeight] = useState<number>();
  const [pending, setPending] = useState(false);
  const [section, setSection] = useState<EditRecordSection>("work");
  const [sectionDirection, setSectionDirection] = useState(1);
  const panelStageRef = useRef<HTMLDivElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);

  useLayoutEffect(() => {
    const stage = panelStageRef.current;
    if (!stage || !open) return;

    const measure = () => {
      const nextHeight = Math.ceil(stage.getBoundingClientRect().height);
      if (nextHeight > 0) setPanelHeight(nextHeight);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [open]);

  const reset = () => {
    setError("");
    setForm(createEditRecordForm(work));
    setPanelHeight(undefined);
    setSection("work");
    setSectionDirection(1);
  };

  const changeSection = (nextSection: EditRecordSection) => {
    if (nextSection === section) return;
    const currentIndex = sections.findIndex(({ value }) => value === section);
    const nextIndex = sections.findIndex(({ value }) => value === nextSection);
    setSectionDirection(nextIndex > currentIndex ? 1 : -1);
    setSection(nextSection);
  };

  const changeForm = <Key extends keyof EditRecordFormState>(
    key: Key,
    value: EditRecordFormState[Key],
  ) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setPending(true);

    try {
      await onSave(toEditLibraryRecordInput(form, work));
      setOpen(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "This record could not be updated.");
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
          Edit details
        </button>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="record-dialog__overlay">
          <MotionDialogContent
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="record-dialog__content"
            initial={{ opacity: 0, scale: 0.985, y: 10 }}
            onOpenAutoFocus={(event) => {
              event.preventDefault();
              titleInputRef.current?.focus();
            }}
            transition={{ duration: 0.24, ease: atlasEase }}
          >
            <form onSubmit={handleSubmit}>
              <header>
                <span className="record-dialog__mark">
                  <SlidersHorizontal aria-hidden="true" size={18} />
                </span>
                <div>
                  <Dialog.Title>Edit details</Dialog.Title>
                  <Dialog.Description>{work.title}</Dialog.Description>
                </div>
                <Dialog.Close asChild>
                  <button
                    aria-label="Close details editor"
                    className="record-dialog__close"
                    type="button"
                  >
                    <X aria-hidden="true" size={17} />
                  </button>
                </Dialog.Close>
              </header>

              <Tabs.Root
                className="record-dialog__tabs-root"
                onValueChange={(value) => changeSection(value as EditRecordSection)}
                value={section}
              >
                <Tabs.List aria-label="Record sections" className="record-dialog__tabs">
                  {sections.map(({ icon: Icon, label, value }) => (
                    <Tabs.Trigger
                      aria-controls={`record-panel-${value}`}
                      className="record-dialog__tab"
                      id={`record-tab-${value}`}
                      key={value}
                      value={value}
                    >
                      {section === value ? (
                        <motion.span
                          className="record-dialog__tab-indicator"
                          layoutId="record-dialog-active-tab"
                          transition={{ duration: 0.22, ease: atlasEase }}
                        />
                      ) : null}
                      <span className="record-dialog__tab-copy">
                        <Icon aria-hidden="true" size={15} />
                        {label}
                      </span>
                    </Tabs.Trigger>
                  ))}
                </Tabs.List>

                <motion.div
                  animate={panelHeight ? { height: panelHeight } : undefined}
                  className="record-dialog__body"
                  initial={false}
                  transition={{ duration: 0.28, ease: atlasEase }}
                >
                  <div className="record-dialog__panel-stage" ref={panelStageRef}>
                    <AnimatePresence custom={sectionDirection} initial={false} mode="popLayout">
                      <RecordDialogPanel
                        direction={sectionDirection}
                        key={section}
                        section={section}
                      >
                        {section === "work" ? (
                          <WorkMetadataEditor
                            form={form}
                            onChange={changeForm}
                            titleInputRef={titleInputRef}
                          />
                        ) : null}
                        {section === "edition" ? (
                          <EditionMetadataEditor form={form} onChange={changeForm} />
                        ) : null}
                        {section === "personal" ? (
                          <PersonalRecordEditor form={form} onChange={changeForm} />
                        ) : null}
                      </RecordDialogPanel>
                    </AnimatePresence>
                  </div>
                </motion.div>
              </Tabs.Root>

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
          </MotionDialogContent>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
