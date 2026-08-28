import type {
  AddCollectionInput,
  AddLibraryEntryInput,
  EditLibraryRecordInput,
  LibraryRepository,
  UpdateCollectionInput,
  UpdateLibraryEntryInput,
} from "../../application/library-repository";
import type {
  ActivityEvent,
  ActivityEventType,
  Edition,
  EditionMetadata,
  LibraryEntry,
  LibraryWork,
  Work,
  WorkContents,
} from "../../domain/work";
import { createSeedCollections } from "../../fixtures/library-collections";
import { libraryWorks } from "../../fixtures/library-works";
import { workContentsById } from "../../fixtures/work-contents";
import { InMemoryCollectionStore } from "./in-memory-collection-store";
import {
  cloneLibraryWork,
  cloneWorkContents,
  createSeedActivityDate,
  getSeedActivity,
  normalizeIdentity,
  slugify,
} from "./in-memory-library-utils";

const emptyEditionMetadata = (): EditionMetadata => ({
  catalogNumbers: [],
  countries: [],
  identifiers: {},
  labels: [],
  languages: [],
  publishers: [],
});

function cloneEditionMetadata(metadata: EditionMetadata): EditionMetadata {
  return {
    ...metadata,
    catalogNumbers: [...metadata.catalogNumbers],
    countries: [...metadata.countries],
    identifiers: Object.fromEntries(
      Object.entries(metadata.identifiers).map(([kind, values]) => [kind, [...values]]),
    ),
    labels: [...metadata.labels],
    languages: [...metadata.languages],
    publishers: [...metadata.publishers],
  };
}

export class InMemoryLibraryRepository implements LibraryRepository {
  private readonly activities: ActivityEvent[] = [];
  private readonly collectionStore: InMemoryCollectionStore;
  private readonly contents = new Map<string, WorkContents>();
  private readonly editions = new Map<string, Edition>();
  private readonly entries = new Map<string, LibraryEntry>();
  private readonly order: string[] = [];
  private readonly works = new Map<string, Work>();

  constructor(seedWorks: LibraryWork[] = libraryWorks) {
    for (const seed of seedWorks) {
      const editionId = `${seed.id}:default`;
      const entryId = `${seed.id}:entry`;

      this.works.set(seed.id, {
        alternateTitle: seed.alternateTitle,
        artworkCardPath: seed.artworkCardPath,
        artworkIndex: seed.artworkIndex,
        artworkOrigin: seed.artworkOrigin,
        artworkPath: seed.artworkPath,
        artworkUrl: seed.artworkUrl,
        providerArtworkAvailable: seed.providerArtworkAvailable,
        creator: seed.creator,
        description: seed.description,
        genres: [...seed.genres],
        id: seed.id,
        kind: seed.kind,
        title: seed.title,
        year: seed.year,
      });
      this.editions.set(editionId, {
        details: seed.details.map((detail) => ({ ...detail })),
        id: editionId,
        label:
          seed.details.find((detail) => detail.label === "Edition")?.value ?? "Default edition",
        metadata: seed.editionMetadata
          ? cloneEditionMetadata(seed.editionMetadata)
          : emptyEditionMetadata(),
        workId: seed.id,
      });
      this.entries.set(entryId, {
        editionId,
        favorite: seed.favorite ?? false,
        id: entryId,
        lastActivity: seed.lastActivity,
        progress: seed.progress ? { ...seed.progress } : undefined,
        rating: seed.rating,
        status: seed.status,
        workId: seed.id,
      });
      this.order.push(seed.id);

      const seedActivity = getSeedActivity(seed);
      this.recordActivity(
        entryId,
        seedActivity.type,
        seedActivity.label,
        createSeedActivityDate(this.order.length - 1),
      );

      const contents = workContentsById[seed.id];
      if (contents) this.contents.set(seed.id, cloneWorkContents(contents));
    }

    this.activities.sort(
      (first, second) => Date.parse(second.occurredAt) - Date.parse(first.occurredAt),
    );

    this.collectionStore = new InMemoryCollectionStore(createSeedCollections(), (entryId) =>
      this.entries.has(entryId),
    );
  }

  async addCollection(input: AddCollectionInput) {
    return this.collectionStore.add(input);
  }

  async deleteCollection(collectionId: string): Promise<void> {
    this.collectionStore.delete(collectionId);
  }

  async deleteLibraryEntry(workId: string): Promise<void> {
    const entry = this.findEntryByWorkId(workId);
    if (!entry || !this.works.delete(workId)) throw new Error("Library entry not found.");

    this.entries.delete(entry.id);
    this.contents.delete(workId);
    this.editions.forEach((edition, editionId) => {
      if (edition.workId === workId) this.editions.delete(editionId);
    });
    const orderIndex = this.order.indexOf(workId);
    if (orderIndex >= 0) this.order.splice(orderIndex, 1);
    this.activities.splice(
      0,
      this.activities.length,
      ...this.activities.filter((activity) => activity.entryId !== entry.id),
    );
    this.collectionStore.removeEntry(entry.id);
  }

  async editLibraryRecord(workId: string, input: EditLibraryRecordInput): Promise<LibraryWork> {
    const work = this.works.get(workId);
    const entry = this.findEntryByWorkId(workId);
    if (!work || !entry) throw new Error("Library entry not found.");

    const duplicate = [...this.works.values()].find(
      (candidate) =>
        candidate.id !== workId &&
        normalizeIdentity(candidate.title) === normalizeIdentity(input.metadata.title) &&
        normalizeIdentity(candidate.creator) === normalizeIdentity(input.metadata.creator),
    );
    if (duplicate) throw new Error(`${duplicate.title} is already in your library.`);

    this.works.set(workId, {
      ...work,
      alternateTitle: input.metadata.alternateTitle?.trim() || undefined,
      creator: input.metadata.creator.trim(),
      description: input.metadata.description.trim(),
      genres: input.metadata.genres.map((genre) => genre.trim()).filter(Boolean),
      kind: input.metadata.kind,
      title: input.metadata.title.trim(),
      year: input.metadata.year,
    });

    if (input.metadata.edition) {
      const editionId = entry.editionId ?? `${workId}:manual-edition`;
      const currentEdition = this.editions.get(editionId);
      this.editions.set(editionId, {
        details: input.metadata.edition.details.map((detail) => ({ ...detail })),
        id: editionId,
        label: input.metadata.edition.label.trim(),
        metadata: cloneEditionMetadata(input.metadata.edition.metadata),
        provider: currentEdition?.provider ? { ...currentEdition.provider } : undefined,
        workId,
      });
      entry.editionId = editionId;
    }

    return this.updateLibraryEntry(workId, input.personal);
  }

  async addLibraryEntry(input: AddLibraryEntryInput): Promise<LibraryWork> {
    const duplicate = [...this.works.values()].find(
      (work) =>
        [work.title, work.alternateTitle].some(
          (title) => title && normalizeIdentity(title) === normalizeIdentity(input.title),
        ) && normalizeIdentity(work.creator) === normalizeIdentity(input.creator),
    );

    if (duplicate) throw new Error(`${duplicate.title} is already in your library.`);

    const workId = this.createUniqueWorkId(input.suggestedId ?? input.title);
    const entryId = `${workId}:entry`;
    const editionId = input.edition ? `${workId}:edition-1` : undefined;
    const work: Work = {
      alternateTitle: input.alternateTitle?.trim() || undefined,
      artworkIndex: input.artworkIndex ?? -1,
      artworkUrl: input.artworkSourceUrl,
      creator: input.creator.trim(),
      description: input.description?.trim() || "No description added yet.",
      genres: input.genres?.filter(Boolean) ?? [],
      id: workId,
      kind: input.kind,
      title: input.title.trim(),
      year: input.year,
    };

    this.works.set(workId, work);
    if (input.contents) this.contents.set(workId, cloneWorkContents(input.contents));
    if (input.edition && editionId) {
      this.editions.set(editionId, {
        details: input.edition.details?.map((detail) => ({ ...detail })) ?? [],
        id: editionId,
        label: input.edition.label,
        metadata: cloneEditionMetadata(input.edition.metadata),
        provider: input.edition.provider ? { ...input.edition.provider } : undefined,
        workId,
      });
    }

    this.entries.set(entryId, {
      editionId,
      favorite: false,
      id: entryId,
      lastActivity: "Added just now",
      progress: input.progress ? { ...input.progress } : undefined,
      rating: input.rating,
      status: input.status,
      workId,
    });
    this.order.unshift(workId);
    this.recordActivity(entryId, "added", "Added to library");

    return cloneLibraryWork(this.composeLibraryWork(workId));
  }

  async getWorkContents(workId: string): Promise<WorkContents | null> {
    const contents = this.contents.get(workId);
    return contents ? cloneWorkContents(contents) : null;
  }

  async getCollection(collectionId: string) {
    return this.collectionStore.get(collectionId);
  }

  async getWorkDetails(workId: string): Promise<LibraryWork | null> {
    if (!this.works.has(workId)) return null;
    return cloneLibraryWork(this.composeLibraryWork(workId));
  }

  async listActivity(): Promise<ActivityEvent[]> {
    return this.activities.map((event) => ({ ...event }));
  }

  async listCollections() {
    return this.collectionStore.list();
  }

  async listLibraryWorks(): Promise<LibraryWork[]> {
    return this.order.map((workId) => cloneLibraryWork(this.composeLibraryWork(workId)));
  }

  async replaceWorkArtwork(): Promise<LibraryWork> {
    throw new Error("Manual artwork is available in the Atlas desktop app.");
  }

  async restoreProviderArtwork(): Promise<LibraryWork> {
    throw new Error("Provider artwork restoration is available in the Atlas desktop app.");
  }

  async updateCollection(collectionId: string, patch: UpdateCollectionInput) {
    return this.collectionStore.update(collectionId, patch);
  }

  async updateLibraryEntry(workId: string, patch: UpdateLibraryEntryInput): Promise<LibraryWork> {
    const current = this.findEntryByWorkId(workId);
    if (!current) throw new Error("Library entry not found.");

    const next: LibraryEntry = {
      ...current,
      favorite: patch.favorite ?? current.favorite,
      progress: patch.clearProgress
        ? undefined
        : patch.progress
          ? { ...patch.progress }
          : current.progress,
      rating: patch.clearRating ? undefined : (patch.rating ?? current.rating),
      status: patch.status ?? current.status,
    };

    let activityLabel = "Updated library entry";
    let lastActivity = "Updated just now";
    let eventType: ActivityEventType = "updated";

    if (patch.status === "completed") {
      activityLabel = "Completed";
      lastActivity = "Completed just now";
      eventType = "completed";
      if (next.progress) next.progress.current = next.progress.total;
    } else if (patch.favorite === true && !current.favorite) {
      activityLabel = "Added to favorites";
      lastActivity = "Added to favorites just now";
      eventType = "favorited";
    } else if (patch.favorite === false && current.favorite) {
      activityLabel = "Removed from favorites";
      lastActivity = "Removed from favorites just now";
      eventType = "unfavorited";
    }

    next.lastActivity = lastActivity;
    this.entries.set(next.id, next);
    this.moveWorkToFront(workId);
    this.recordActivity(next.id, eventType, activityLabel);

    return cloneLibraryWork(this.composeLibraryWork(workId));
  }

  private composeLibraryWork(workId: string): LibraryWork {
    const work = this.works.get(workId);
    const entry = this.findEntryByWorkId(workId);
    if (!work || !entry) throw new Error(`Unable to compose library work ${workId}.`);

    const edition = entry.editionId ? this.editions.get(entry.editionId) : undefined;
    return {
      ...work,
      details: edition?.details.map((detail) => ({ ...detail })) ?? [],
      editionLabel: edition?.label,
      editionId: edition?.id,
      editionMetadata: edition ? cloneEditionMetadata(edition.metadata) : undefined,
      entryId: entry.id,
      favorite: entry.favorite,
      lastActivity: entry.lastActivity,
      progress: entry.progress ? { ...entry.progress } : undefined,
      rating: entry.rating,
      status: entry.status,
    };
  }

  private createUniqueWorkId(value: string): string {
    const base = slugify(value);
    let candidate = base;
    let suffix = 2;

    while (this.works.has(candidate)) {
      candidate = `${base}-${suffix}`;
      suffix += 1;
    }

    return candidate;
  }

  private findEntryByWorkId(workId: string): LibraryEntry | undefined {
    return [...this.entries.values()].find((entry) => entry.workId === workId);
  }

  private moveWorkToFront(workId: string) {
    const currentIndex = this.order.indexOf(workId);
    if (currentIndex >= 0) this.order.splice(currentIndex, 1);
    this.order.unshift(workId);
  }

  private recordActivity(
    entryId: string,
    type: ActivityEventType,
    label: string,
    occurredAt = new Date().toISOString(),
  ) {
    this.activities.unshift({
      entryId,
      id: `activity-${this.activities.length + 1}`,
      label,
      occurredAt,
      type,
    });
  }
}

export function createMockLibraryRepository(): LibraryRepository {
  return new InMemoryLibraryRepository();
}
