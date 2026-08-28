import type {
  ActivityEvent,
  Collection,
  LibraryStatus,
  LibraryWork,
  MediaKind,
  ProviderReference,
  WorkContents,
  WorkDetail,
  WorkProgress,
} from "../domain/work";

export interface AddCollectionInput {
  description?: string;
  entryIds: string[];
  name: string;
}

export interface UpdateCollectionInput {
  description?: string;
  entryIds?: string[];
  name?: string;
}

export interface AddLibraryEntryInput {
  artworkIndex?: number;
  creator: string;
  description?: string;
  edition?: {
    details?: WorkDetail[];
    label: string;
    provider?: ProviderReference;
  };
  genres?: string[];
  kind: MediaKind;
  progress?: WorkProgress;
  rating?: number;
  status: LibraryStatus;
  suggestedId?: string;
  title: string;
  year?: number;
}

export interface UpdateLibraryEntryInput {
  favorite?: boolean;
  progress?: WorkProgress;
  rating?: number;
  status?: LibraryStatus;
}

export interface LibraryRepository {
  addCollection(input: AddCollectionInput): Promise<Collection>;
  addLibraryEntry(input: AddLibraryEntryInput): Promise<LibraryWork>;
  deleteCollection(collectionId: string): Promise<void>;
  deleteLibraryEntry(workId: string): Promise<void>;
  getCollection(collectionId: string): Promise<Collection | null>;
  getWorkContents(workId: string): Promise<WorkContents | null>;
  getWorkDetails(workId: string): Promise<LibraryWork | null>;
  listActivity(): Promise<ActivityEvent[]>;
  listCollections(): Promise<Collection[]>;
  listLibraryWorks(): Promise<LibraryWork[]>;
  updateCollection(collectionId: string, patch: UpdateCollectionInput): Promise<Collection>;
  updateLibraryEntry(workId: string, patch: UpdateLibraryEntryInput): Promise<LibraryWork>;
}
