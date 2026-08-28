import type {
  AddCollectionInput,
  UpdateCollectionInput,
} from "../../application/library-repository";
import type { Collection } from "../../domain/work";
import { cloneCollection, normalizeIdentity, slugify } from "./in-memory-library-utils";

type EntryExists = (entryId: string) => boolean;

export class InMemoryCollectionStore {
  private readonly order: string[] = [];
  private readonly collections = new Map<string, Collection>();

  constructor(
    seedCollections: Collection[],
    private readonly entryExists: EntryExists,
  ) {
    for (const seed of seedCollections) {
      const entryIds = seed.entryIds.filter(entryExists);
      if (!entryIds.length) continue;
      this.collections.set(seed.id, { ...seed, entryIds });
      this.order.push(seed.id);
    }
  }

  add(input: AddCollectionInput): Collection {
    const name = input.name.trim();
    const duplicate = [...this.collections.values()].find(
      (collection) => normalizeIdentity(collection.name) === normalizeIdentity(name),
    );
    if (duplicate) throw new Error(`${duplicate.name} already exists.`);

    const id = this.createUniqueId(name);
    const timestamp = new Date().toISOString();
    const collection: Collection = {
      createdAt: timestamp,
      description: input.description?.trim() ?? "",
      entryIds: [...new Set(input.entryIds)].filter(this.entryExists),
      id,
      name,
      updatedAt: timestamp,
    };

    this.collections.set(id, collection);
    this.order.unshift(id);
    return cloneCollection(collection);
  }

  delete(collectionId: string): void {
    if (!this.collections.delete(collectionId)) throw new Error("Collection not found.");
    const index = this.order.indexOf(collectionId);
    if (index >= 0) this.order.splice(index, 1);
  }

  get(collectionId: string): Collection | null {
    const collection = this.collections.get(collectionId);
    return collection ? cloneCollection(collection) : null;
  }

  list(): Collection[] {
    return this.order.flatMap((collectionId) => {
      const collection = this.collections.get(collectionId);
      return collection ? [cloneCollection(collection)] : [];
    });
  }

  removeEntry(entryId: string): void {
    this.collections.forEach((collection) => {
      collection.entryIds = collection.entryIds.filter((candidate) => candidate !== entryId);
    });
  }

  update(collectionId: string, patch: UpdateCollectionInput): Collection {
    const current = this.collections.get(collectionId);
    if (!current) throw new Error("Collection not found.");
    const name = patch.name?.trim() || current.name;
    const duplicate = [...this.collections.values()].find(
      (collection) =>
        collection.id !== collectionId &&
        normalizeIdentity(collection.name) === normalizeIdentity(name),
    );
    if (duplicate) throw new Error(`${duplicate.name} already exists.`);

    const updated: Collection = {
      ...current,
      description: patch.description?.trim() ?? current.description,
      entryIds: patch.entryIds
        ? [...new Set(patch.entryIds)].filter(this.entryExists)
        : current.entryIds,
      name,
      updatedAt: new Date().toISOString(),
    };
    this.collections.set(collectionId, updated);
    return cloneCollection(updated);
  }

  private createUniqueId(value: string): string {
    const base = slugify(value);
    let candidate = base;
    let suffix = 2;

    while (this.collections.has(candidate)) {
      candidate = `${base}-${suffix}`;
      suffix += 1;
    }

    return candidate;
  }
}
