import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AddCollectionInput,
  AddLibraryEntryInput,
  EditLibraryRecordInput,
  UpdateCollectionInput,
  UpdateLibraryEntryInput,
} from "../application/library-repository";
import type { Collection, LibraryWork } from "../domain/work";
import { useLibraryRepository } from "./use-library-repository";

export const libraryQueryKeys = {
  activity: ["library", "activity"] as const,
  all: ["library"] as const,
  collection: (collectionId: string) => ["library", "collections", collectionId] as const,
  collections: ["library", "collections"] as const,
  contents: (workId: string) => ["library", "works", workId, "contents"] as const,
  detail: (workId: string) => ["library", "works", workId] as const,
  works: ["library", "works"] as const,
};

export function useCollections() {
  const repository = useLibraryRepository();
  return useQuery({
    queryFn: () => repository.listCollections(),
    queryKey: libraryQueryKeys.collections,
  });
}

export function useCollection(collectionId: string) {
  const repository = useLibraryRepository();
  return useQuery({
    queryFn: () => repository.getCollection(collectionId),
    queryKey: libraryQueryKeys.collection(collectionId),
  });
}

export function useLibraryWorks() {
  const repository = useLibraryRepository();
  return useQuery({
    queryFn: () => repository.listLibraryWorks(),
    queryKey: libraryQueryKeys.works,
  });
}

export function useLibraryWork(workId: string) {
  const repository = useLibraryRepository();
  return useQuery({
    queryFn: () => repository.getWorkDetails(workId),
    queryKey: libraryQueryKeys.detail(workId),
  });
}

export function useLibraryWorkContents(workId: string) {
  const repository = useLibraryRepository();
  return useQuery({
    queryFn: () => repository.getWorkContents(workId),
    queryKey: libraryQueryKeys.contents(workId),
  });
}

export function useLibraryActivity() {
  const repository = useLibraryRepository();
  return useQuery({
    queryFn: () => repository.listActivity(),
    queryKey: libraryQueryKeys.activity,
  });
}

export function useAddLibraryEntry() {
  const queryClient = useQueryClient();
  const repository = useLibraryRepository();

  return useMutation({
    mutationFn: (input: AddLibraryEntryInput) => repository.addLibraryEntry(input),
    onSuccess: async (createdWork) => {
      queryClient.setQueryData<LibraryWork[]>(libraryQueryKeys.works, (current = []) => [
        createdWork,
        ...current.filter((work) => work.id !== createdWork.id),
      ]);
      queryClient.setQueryData(libraryQueryKeys.detail(createdWork.id), createdWork);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: libraryQueryKeys.works }),
        queryClient.invalidateQueries({ queryKey: libraryQueryKeys.activity }),
      ]);
    },
  });
}

export function useAddCollection() {
  const queryClient = useQueryClient();
  const repository = useLibraryRepository();

  return useMutation({
    mutationFn: (input: AddCollectionInput) => repository.addCollection(input),
    onSuccess: async (collection) => {
      queryClient.setQueryData<Collection[]>(libraryQueryKeys.collections, (current = []) => [
        collection,
        ...current.filter((item) => item.id !== collection.id),
      ]);
      queryClient.setQueryData(libraryQueryKeys.collection(collection.id), collection);
      await queryClient.invalidateQueries({ queryKey: libraryQueryKeys.collections });
    },
  });
}

export function useUpdateLibraryEntry(workId: string) {
  const queryClient = useQueryClient();
  const repository = useLibraryRepository();

  return useMutation({
    mutationFn: (patch: UpdateLibraryEntryInput) => repository.updateLibraryEntry(workId, patch),
    onSuccess: async (updatedWork) => {
      queryClient.setQueryData(libraryQueryKeys.detail(workId), updatedWork);
      queryClient.setQueryData<LibraryWork[]>(libraryQueryKeys.works, (current = []) => [
        updatedWork,
        ...current.filter((work) => work.id !== workId),
      ]);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: libraryQueryKeys.works }),
        queryClient.invalidateQueries({ queryKey: libraryQueryKeys.detail(workId) }),
        queryClient.invalidateQueries({ queryKey: libraryQueryKeys.activity }),
      ]);
    },
  });
}

function updateWorkCaches(
  queryClient: ReturnType<typeof useQueryClient>,
  workId: string,
  updatedWork: LibraryWork,
) {
  queryClient.setQueryData(libraryQueryKeys.detail(workId), updatedWork);
  queryClient.setQueryData<LibraryWork[]>(libraryQueryKeys.works, (current = []) =>
    current.map((work) => (work.id === workId ? updatedWork : work)),
  );
}

export function useEditLibraryRecord(workId: string) {
  const queryClient = useQueryClient();
  const repository = useLibraryRepository();

  return useMutation({
    mutationFn: (input: EditLibraryRecordInput) => repository.editLibraryRecord(workId, input),
    onSuccess: async (updatedWork) => {
      updateWorkCaches(queryClient, workId, updatedWork);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: libraryQueryKeys.works }),
        queryClient.invalidateQueries({ queryKey: libraryQueryKeys.detail(workId) }),
        queryClient.invalidateQueries({ queryKey: libraryQueryKeys.activity }),
      ]);
    },
  });
}

export function useReplaceWorkArtwork(workId: string) {
  const queryClient = useQueryClient();
  const repository = useLibraryRepository();

  return useMutation({
    mutationFn: (sourcePath: string) => repository.replaceWorkArtwork(workId, sourcePath),
    onSuccess: (updatedWork) => updateWorkCaches(queryClient, workId, updatedWork),
  });
}

export function useRestoreProviderArtwork(workId: string) {
  const queryClient = useQueryClient();
  const repository = useLibraryRepository();

  return useMutation({
    mutationFn: () => repository.restoreProviderArtwork(workId),
    onSuccess: (updatedWork) => updateWorkCaches(queryClient, workId, updatedWork),
  });
}

export function useDeleteLibraryEntry(workId: string) {
  const queryClient = useQueryClient();
  const repository = useLibraryRepository();

  return useMutation({
    mutationFn: () => repository.deleteLibraryEntry(workId),
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: libraryQueryKeys.detail(workId) });
      queryClient.removeQueries({ queryKey: libraryQueryKeys.contents(workId) });
      queryClient.setQueryData<LibraryWork[]>(libraryQueryKeys.works, (current = []) =>
        current.filter((work) => work.id !== workId),
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: libraryQueryKeys.works }),
        queryClient.invalidateQueries({ queryKey: libraryQueryKeys.activity }),
        queryClient.invalidateQueries({ queryKey: libraryQueryKeys.collections }),
      ]);
    },
  });
}

export function useUpdateCollection(collectionId: string) {
  const queryClient = useQueryClient();
  const repository = useLibraryRepository();

  return useMutation({
    mutationFn: (patch: UpdateCollectionInput) => repository.updateCollection(collectionId, patch),
    onSuccess: async (collection) => {
      queryClient.setQueryData(libraryQueryKeys.collection(collectionId), collection);
      queryClient.setQueryData<Collection[]>(libraryQueryKeys.collections, (current = []) =>
        current.map((item) => (item.id === collectionId ? collection : item)),
      );
      await queryClient.invalidateQueries({ queryKey: libraryQueryKeys.collections });
    },
  });
}

export function useDeleteCollection(collectionId: string) {
  const queryClient = useQueryClient();
  const repository = useLibraryRepository();

  return useMutation({
    mutationFn: () => repository.deleteCollection(collectionId),
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: libraryQueryKeys.collection(collectionId) });
      queryClient.setQueryData<Collection[]>(libraryQueryKeys.collections, (current = []) =>
        current.filter((collection) => collection.id !== collectionId),
      );
      await queryClient.invalidateQueries({ queryKey: libraryQueryKeys.collections });
    },
  });
}
