import * as Dialog from "@radix-ui/react-dialog";
import { Check, FolderPlus, Pencil, Plus, Search, X } from "lucide-react";
import { type FormEvent, useMemo, useState } from "react";
import type { Collection, LibraryWork } from "../../domain/work";
import { mediaKindLabels } from "../../domain/work";
import { useAddCollection, useUpdateCollection } from "../../hooks/use-library-data";
import { CollectionArtwork } from "./collection-artwork";
import "./collection-dialog.css";

interface CreateCollectionDialogProps {
  onCreated: (collectionId: string) => void;
  works: LibraryWork[];
}

export function CreateCollectionDialog({ onCreated, works }: CreateCollectionDialogProps) {
  return <CollectionDialog onSaved={onCreated} works={works} />;
}

interface EditCollectionDialogProps {
  collection: Collection;
  works: LibraryWork[];
}

export function EditCollectionDialog({ collection, works }: EditCollectionDialogProps) {
  return <CollectionDialog collection={collection} works={works} />;
}

interface CollectionDialogProps {
  collection?: Collection;
  onSaved?: (collectionId: string) => void;
  works: LibraryWork[];
}

function CollectionDialog({ collection, onSaved, works }: CollectionDialogProps) {
  const createCollection = useAddCollection();
  const updateCollection = useUpdateCollection(collection?.id ?? "");
  const [description, setDescription] = useState(collection?.description ?? "");
  const [name, setName] = useState(collection?.name ?? "");
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedEntryIds, setSelectedEntryIds] = useState<Set<string>>(
    () => new Set(collection?.entryIds),
  );
  const isEditing = Boolean(collection);
  const activeMutation = isEditing ? updateCollection : createCollection;

  const selectedWorks = works.filter((work) => work.entryId && selectedEntryIds.has(work.entryId));
  const visibleWorks = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    if (!normalizedQuery) return works;
    return works.filter((work) =>
      [work.title, work.creator, mediaKindLabels[work.kind]].some((value) =>
        value.toLocaleLowerCase().includes(normalizedQuery),
      ),
    );
  }, [query, works]);

  const reset = () => {
    createCollection.reset();
    updateCollection.reset();
    setDescription(collection?.description ?? "");
    setName(collection?.name ?? "");
    setQuery("");
    setSelectedEntryIds(new Set(collection?.entryIds));
  };

  const toggleWork = (entryId: string) => {
    setSelectedEntryIds((current) => {
      const next = new Set(current);
      if (next.has(entryId)) next.delete(entryId);
      else next.add(entryId);
      return next;
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const savedCollection = collection
      ? await updateCollection.mutateAsync({
          description,
          entryIds: [...selectedEntryIds],
          name,
        })
      : await createCollection.mutateAsync({
          description,
          entryIds: [...selectedEntryIds],
          name,
        });
    setOpen(false);
    onSaved?.(savedCollection.id);
  };

  return (
    <Dialog.Root
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) reset();
      }}
      open={open}
    >
      <Dialog.Trigger asChild>
        <button className={isEditing ? "button" : "button button--primary"} type="button">
          {isEditing ? (
            <Pencil aria-hidden="true" size={16} />
          ) : (
            <Plus aria-hidden="true" size={17} />
          )}
          {isEditing ? "Edit collection" : "New collection"}
        </button>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="collection-dialog__overlay">
          <Dialog.Content className="collection-dialog__content">
            <form onSubmit={handleSubmit}>
              <header className="collection-dialog__header">
                <span className="collection-dialog__mark">
                  <FolderPlus aria-hidden="true" size={19} />
                </span>
                <div>
                  <Dialog.Title>
                    {isEditing ? "Edit collection" : "Create a collection"}
                  </Dialog.Title>
                  <Dialog.Description>
                    {isEditing
                      ? "Update the shelf and the works that belong to it."
                      : "Give a corner of your library its own meaning."}
                  </Dialog.Description>
                </div>
                <Dialog.Close asChild>
                  <button aria-label="Close collection creator" type="button">
                    <X aria-hidden="true" size={18} />
                  </button>
                </Dialog.Close>
              </header>

              <div className="collection-dialog__body">
                <aside className="collection-dialog__details">
                  <CollectionArtwork
                    label={name.trim() || "New collection"}
                    works={selectedWorks}
                  />

                  <label>
                    <span className="collection-dialog__field-label">Name</span>
                    <input
                      maxLength={80}
                      onChange={(event) => setName(event.target.value)}
                      placeholder="e.g. Sunday afternoons"
                      required
                      value={name}
                    />
                  </label>

                  <label>
                    <span className="collection-dialog__field-label">Description</span>
                    <textarea
                      maxLength={240}
                      onChange={(event) => setDescription(event.target.value)}
                      placeholder="What connects these works?"
                      rows={4}
                      value={description}
                    />
                  </label>

                  <div className="collection-dialog__selection-summary">
                    <span>Selected works</span>
                    <strong>{selectedWorks.length}</strong>
                  </div>
                </aside>

                <section
                  className="collection-dialog__picker"
                  aria-labelledby="collection-picker-title"
                >
                  <div className="collection-dialog__picker-heading">
                    <div>
                      <h3 id="collection-picker-title">Choose from your library</h3>
                      <span>{visibleWorks.length} available</span>
                    </div>
                    <label>
                      <Search aria-hidden="true" size={15} />
                      <span className="sr-only">Search works</span>
                      <input
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder="Search titles or creators"
                        type="search"
                        value={query}
                      />
                    </label>
                  </div>

                  <div className="collection-dialog__work-list">
                    {visibleWorks.map((work) => {
                      if (!work.entryId) return null;
                      const selected = selectedEntryIds.has(work.entryId);
                      return (
                        <button
                          aria-pressed={selected}
                          key={work.id}
                          onClick={() => toggleWork(work.entryId ?? "")}
                          type="button"
                        >
                          <span className="collection-dialog__work-check">
                            {selected ? <Check aria-hidden="true" size={14} /> : null}
                          </span>
                          <span className="collection-dialog__work-copy">
                            <strong>{work.title}</strong>
                            <small>
                              {mediaKindLabels[work.kind]} · {work.creator}
                            </small>
                          </span>
                          <span>{work.year ?? "—"}</span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </div>

              <footer className="collection-dialog__footer">
                <span aria-live="polite">
                  {activeMutation.error instanceof Error ? activeMutation.error.message : ""}
                </span>
                <Dialog.Close asChild>
                  <button className="button collection-dialog__cancel" type="button">
                    Cancel
                  </button>
                </Dialog.Close>
                <button
                  className="button button--primary"
                  disabled={!name.trim() || activeMutation.isPending}
                  type="submit"
                >
                  {activeMutation.isPending
                    ? "Saving…"
                    : isEditing
                      ? "Save changes"
                      : "Create collection"}
                </button>
              </footer>
            </form>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
