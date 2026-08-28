import type {
  ActivityEvent,
  Collection,
  EditionMetadata,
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
  alternateTitle?: string;
  artworkIndex?: number;
  artworkSourcePath?: string;
  artworkSourceUrl?: string;
  creator: string;
  contents?: WorkContents;
  description?: string;
  edition?: {
    details?: WorkDetail[];
    label: string;
    metadata: EditionMetadata;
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
  clearProgress?: boolean;
  clearRating?: boolean;
  favorite?: boolean;
  progress?: WorkProgress;
  rating?: number;
  status?: LibraryStatus;
}

export interface UpdateWorkMetadataInput {
  alternateTitle?: string;
  creator: string;
  description: string;
  edition?: {
    details: WorkDetail[];
    label: string;
    metadata: EditionMetadata;
  };
  genres: string[];
  kind: MediaKind;
  title: string;
  year?: number;
}

export interface EditLibraryRecordInput {
  metadata: UpdateWorkMetadataInput;
  personal: UpdateLibraryEntryInput;
}

export interface LibraryRepository {
  addCollection(input: AddCollectionInput): Promise<Collection>;
  addLibraryEntry(input: AddLibraryEntryInput): Promise<LibraryWork>;
  deleteCollection(collectionId: string): Promise<void>;
  deleteLibraryEntry(workId: string): Promise<void>;
  editLibraryRecord(workId: string, input: EditLibraryRecordInput): Promise<LibraryWork>;
  getCollection(collectionId: string): Promise<Collection | null>;
  getWorkContents(workId: string): Promise<WorkContents | null>;
  getWorkDetails(workId: string): Promise<LibraryWork | null>;
  listActivity(): Promise<ActivityEvent[]>;
  listCollections(): Promise<Collection[]>;
  listLibraryWorks(): Promise<LibraryWork[]>;
  replaceWorkArtwork(workId: string, sourcePath: string): Promise<LibraryWork>;
  restoreProviderArtwork(workId: string): Promise<LibraryWork>;
  updateCollection(collectionId: string, patch: UpdateCollectionInput): Promise<Collection>;
  updateLibraryEntry(workId: string, patch: UpdateLibraryEntryInput): Promise<LibraryWork>;
}
