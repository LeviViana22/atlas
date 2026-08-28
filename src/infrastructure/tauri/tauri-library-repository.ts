import { invoke } from "@tauri-apps/api/core";
import type {
  AddCollectionInput,
  AddLibraryEntryInput,
  LibraryRepository,
  UpdateCollectionInput,
  UpdateLibraryEntryInput,
} from "../../application/library-repository";
import type { ActivityEvent, Collection, LibraryWork, WorkContents } from "../../domain/work";
import { createSeedCollections } from "../../fixtures/library-collections";
import { libraryWorks } from "../../fixtures/library-works";
import { workContentsById } from "../../fixtures/work-contents";

interface TauriCommandError {
  code?: string;
  message?: string;
}

function commandError(error: unknown): Error {
  if (error instanceof Error) return error;
  if (typeof error === "string") return new Error(error);
  if (error && typeof error === "object" && "message" in error) {
    return new Error(String((error as TauriCommandError).message));
  }
  return new Error("Atlas could not access local storage.");
}

export class TauriLibraryRepository implements LibraryRepository {
  private initialization: Promise<void> | null = null;

  async addCollection(input: AddCollectionInput): Promise<Collection> {
    return this.call("add_collection", { input });
  }

  async addLibraryEntry(input: AddLibraryEntryInput): Promise<LibraryWork> {
    return this.call("add_library_entry", { input });
  }

  async deleteCollection(collectionId: string): Promise<void> {
    return this.call("delete_collection", { collectionId });
  }

  async deleteLibraryEntry(workId: string): Promise<void> {
    return this.call("delete_library_entry", { workId });
  }

  async getCollection(collectionId: string): Promise<Collection | null> {
    return this.call("get_collection", { collectionId });
  }

  async getWorkContents(workId: string): Promise<WorkContents | null> {
    return this.call("get_work_contents", { workId });
  }

  async getWorkDetails(workId: string): Promise<LibraryWork | null> {
    return this.call("get_work_details", { workId });
  }

  async listActivity(): Promise<ActivityEvent[]> {
    return this.call("list_activity");
  }

  async listCollections(): Promise<Collection[]> {
    return this.call("list_collections");
  }

  async listLibraryWorks(): Promise<LibraryWork[]> {
    return this.call("list_library_works");
  }

  async updateLibraryEntry(workId: string, patch: UpdateLibraryEntryInput): Promise<LibraryWork> {
    return this.call("update_library_entry", { patch, workId });
  }

  async updateCollection(collectionId: string, patch: UpdateCollectionInput): Promise<Collection> {
    return this.call("update_collection", { collectionId, patch });
  }

  private ensureInitialized(): Promise<void> {
    if (!this.initialization) {
      this.initialization = invoke("initialize_library", {
        input: {
          collections: createSeedCollections(),
          contentsById: workContentsById,
          works: libraryWorks,
        },
      })
        .then(() => undefined)
        .catch((error: unknown) => {
          this.initialization = null;
          throw commandError(error);
        });
    }
    return this.initialization;
  }

  private async call<T>(command: string, args?: Record<string, unknown>): Promise<T> {
    await this.ensureInitialized();
    try {
      return await invoke<T>(command, args);
    } catch (error) {
      throw commandError(error);
    }
  }
}
