import type {
  AddCollectionInput,
  AddLibraryEntryInput,
  LibraryRepository,
  UpdateCollectionInput,
  UpdateLibraryEntryInput,
} from "../../application/library-repository";
import type {
  ActivityEvent,
  ActivityEventType,
  Collection,
  Edition,
  LibraryEntry,
  LibraryWork,
  Work,
  WorkContents,
} from "../../domain/work";
import { createSeedCollections } from "../../fixtures/library-collections";
import { libraryWorks } from "../../fixtures/library-works";
import { workContentsById } from "../../fixtures/work-contents";

function cloneWork(work: LibraryWork): LibraryWork {
  return {
    ...work,
    details: work.details.map((detail) => ({ ...detail })),
    genres: [...work.genres],
    progress: work.progress ? { ...work.progress } : undefined,
  };
}

function cloneContents(contents: WorkContents): WorkContents {
  return {
    ...contents,
    items: contents.items.map((item) => ({ ...item })),
  };
}

function cloneCollection(collection: Collection): Collection {
  return { ...collection, entryIds: [...collection.entryIds] };
}

function normalizeIdentity(value: string): string {
  return value.trim().toLocaleLowerCase();
}

function slugify(value: string): string {
  const slug = value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return slug || "untitled-work";
}

const seedActivityDayOffsets = [3, 1, 0, 6, 1, 92, 150, 14] as const;

function createSeedActivityDate(index: number): string {
  const date = new Date();
  date.setDate(date.getDate() - (seedActivityDayOffsets[index] ?? index * 3));
  date.setHours(Math.max(9, 19 - index), index % 2 === 0 ? 18 : 42, 0, 0);
  return date.toISOString();
}

function getSeedActivity(work: LibraryWork): { label: string; type: ActivityEventType } {
  if (work.status === "completed") return { label: "Completed", type: "completed" };
  if (work.status === "in-progress") return { label: "Made progress", type: "progress" };
  return { label: "Added to library", type: "added" };
}

export class InMemoryLibraryRepository implements LibraryRepository {
  private readonly activities: ActivityEvent[] = [];
  private readonly collectionOrder: string[] = [];
  private readonly collections = new Map<string, Collection>();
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
        artworkIndex: seed.artworkIndex,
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
      if (contents) this.contents.set(seed.id, cloneContents(contents));
    }

    this.activities.sort(
      (first, second) => Date.parse(second.occurredAt) - Date.parse(first.occurredAt),
    );

    createSeedCollections().forEach((seed) => {
      const entryIds = seed.entryIds.filter((entryId) => this.entries.has(entryId));
      if (!entryIds.length) return;
      this.collections.set(seed.id, {
        ...seed,
        entryIds,
      });
      this.collectionOrder.push(seed.id);
    });
  }

  async addCollection(input: AddCollectionInput): Promise<Collection> {
    const name = input.name.trim();
    const duplicate = [...this.collections.values()].find(
      (collection) => normalizeIdentity(collection.name) === normalizeIdentity(name),
    );
    if (duplicate) throw new Error(`${duplicate.name} already exists.`);

    const id = this.createUniqueCollectionId(name);
    const timestamp = new Date().toISOString();
    const entryIds = [...new Set(input.entryIds)].filter((entryId) => this.entries.has(entryId));
    const collection: Collection = {
      createdAt: timestamp,
      description: input.description?.trim() ?? "",
      entryIds,
      id,
      name,
      updatedAt: timestamp,
    };

    this.collections.set(id, collection);
    this.collectionOrder.unshift(id);
    return cloneCollection(collection);
  }

  async deleteCollection(collectionId: string): Promise<void> {
    if (!this.collections.delete(collectionId)) throw new Error("Collection not found.");
    const index = this.collectionOrder.indexOf(collectionId);
    if (index >= 0) this.collectionOrder.splice(index, 1);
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
    this.collections.forEach((collection) => {
      collection.entryIds = collection.entryIds.filter((entryId) => entryId !== entry.id);
    });
  }

  async addLibraryEntry(input: AddLibraryEntryInput): Promise<LibraryWork> {
    const duplicate = [...this.works.values()].find(
      (work) =>
        normalizeIdentity(work.title) === normalizeIdentity(input.title) &&
        normalizeIdentity(work.creator) === normalizeIdentity(input.creator),
    );

    if (duplicate) throw new Error(`${duplicate.title} is already in your library.`);

    const workId = this.createUniqueWorkId(input.suggestedId ?? input.title);
    const entryId = `${workId}:entry`;
    const editionId = input.edition ? `${workId}:edition-1` : undefined;
    const work: Work = {
      artworkIndex: input.artworkIndex ?? this.works.size % 8,
      creator: input.creator.trim(),
      description: input.description?.trim() || "No description added yet.",
      genres: input.genres?.filter(Boolean) ?? [],
      id: workId,
      kind: input.kind,
      title: input.title.trim(),
      year: input.year,
    };

    this.works.set(workId, work);
    if (input.edition && editionId) {
      this.editions.set(editionId, {
        details: input.edition.details?.map((detail) => ({ ...detail })) ?? [],
        id: editionId,
        label: input.edition.label,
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

    return cloneWork(this.composeLibraryWork(workId));
  }

  async getWorkContents(workId: string): Promise<WorkContents | null> {
    const contents = this.contents.get(workId);
    return contents ? cloneContents(contents) : null;
  }

  async getCollection(collectionId: string): Promise<Collection | null> {
    const collection = this.collections.get(collectionId);
    return collection ? cloneCollection(collection) : null;
  }

  async getWorkDetails(workId: string): Promise<LibraryWork | null> {
    if (!this.works.has(workId)) return null;
    return cloneWork(this.composeLibraryWork(workId));
  }

  async listActivity(): Promise<ActivityEvent[]> {
    return this.activities.map((event) => ({ ...event }));
  }

  async listCollections(): Promise<Collection[]> {
    return this.collectionOrder.flatMap((collectionId) => {
      const collection = this.collections.get(collectionId);
      return collection ? [cloneCollection(collection)] : [];
    });
  }

  async listLibraryWorks(): Promise<LibraryWork[]> {
    return this.order.map((workId) => cloneWork(this.composeLibraryWork(workId)));
  }

  async updateCollection(collectionId: string, patch: UpdateCollectionInput): Promise<Collection> {
    const current = this.collections.get(collectionId);
    if (!current) throw new Error("Collection not found.");
    const name = patch.name?.trim() || current.name;
    const duplicate = [...this.collections.values()].find(
      (collection) =>
        collection.id !== collectionId &&
        normalizeIdentity(collection.name) === normalizeIdentity(name),
    );
    if (duplicate) throw new Error(`${duplicate.name} already exists.`);

    const entryIds = patch.entryIds
      ? [...new Set(patch.entryIds)].filter((entryId) => this.entries.has(entryId))
      : current.entryIds;
    const updated: Collection = {
      ...current,
      description: patch.description?.trim() ?? current.description,
      entryIds,
      name,
      updatedAt: new Date().toISOString(),
    };
    this.collections.set(collectionId, updated);
    return cloneCollection(updated);
  }

  async updateLibraryEntry(workId: string, patch: UpdateLibraryEntryInput): Promise<LibraryWork> {
    const current = this.findEntryByWorkId(workId);
    if (!current) throw new Error("Library entry not found.");

    const next: LibraryEntry = {
      ...current,
      ...patch,
      progress: patch.progress ? { ...patch.progress } : current.progress,
    };

    let activityLabel = "Updated library entry";
    let lastActivity = "Updated just now";
    let eventType: ActivityEventType = "updated";

    if (patch.status === "completed") {
      activityLabel = "Completed";
      lastActivity = "Completed just now";
      eventType = "completed";
      if (next.progress) next.progress.current = next.progress.total;
    } else if (patch.favorite === true) {
      activityLabel = "Added to favorites";
      lastActivity = "Added to favorites just now";
      eventType = "favorited";
    } else if (patch.favorite === false) {
      activityLabel = "Removed from favorites";
      lastActivity = "Removed from favorites just now";
      eventType = "unfavorited";
    }

    next.lastActivity = lastActivity;
    this.entries.set(next.id, next);
    this.moveWorkToFront(workId);
    this.recordActivity(next.id, eventType, activityLabel);

    return cloneWork(this.composeLibraryWork(workId));
  }

  private composeLibraryWork(workId: string): LibraryWork {
    const work = this.works.get(workId);
    const entry = this.findEntryByWorkId(workId);
    if (!work || !entry) throw new Error(`Unable to compose library work ${workId}.`);

    const edition = entry.editionId ? this.editions.get(entry.editionId) : undefined;
    return {
      ...work,
      details: edition?.details.map((detail) => ({ ...detail })) ?? [],
      editionId: edition?.id,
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

  private createUniqueCollectionId(value: string): string {
    const base = slugify(value);
    let candidate = base;
    let suffix = 2;

    while (this.collections.has(candidate)) {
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
