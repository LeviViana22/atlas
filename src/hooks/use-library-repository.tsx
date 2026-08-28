import { createContext, type ReactNode, useContext } from "react";
import type { LibraryRepository } from "../application/library-repository";

const LibraryRepositoryContext = createContext<LibraryRepository | null>(null);

interface LibraryRepositoryProviderProps {
  children: ReactNode;
  repository: LibraryRepository;
}

export function LibraryRepositoryProvider({
  children,
  repository,
}: LibraryRepositoryProviderProps) {
  return (
    <LibraryRepositoryContext.Provider value={repository}>
      {children}
    </LibraryRepositoryContext.Provider>
  );
}

export function useLibraryRepository(): LibraryRepository {
  const repository = useContext(LibraryRepositoryContext);
  if (!repository) throw new Error("LibraryRepositoryProvider is missing.");
  return repository;
}
