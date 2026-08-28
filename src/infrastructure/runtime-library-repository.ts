import { isTauri } from "@tauri-apps/api/core";
import type { LibraryRepository } from "../application/library-repository";
import { createMockLibraryRepository } from "./mock/in-memory-library-repository";
import { TauriLibraryRepository } from "./tauri/tauri-library-repository";

export function createRuntimeLibraryRepository(): LibraryRepository {
  const seedDemoData = import.meta.env.DEV && import.meta.env.VITE_ATLAS_SEED_DEMO_DATA === "true";

  return isTauri() ? new TauriLibraryRepository(seedDemoData) : createMockLibraryRepository();
}
