import { isTauri } from "@tauri-apps/api/core";
import type { LibraryRepository } from "../application/library-repository";
import { createMockLibraryRepository } from "./mock/in-memory-library-repository";
import { TauriLibraryRepository } from "./tauri/tauri-library-repository";

export function createRuntimeLibraryRepository(): LibraryRepository {
  return isTauri() ? new TauriLibraryRepository() : createMockLibraryRepository();
}
