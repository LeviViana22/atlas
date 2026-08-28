import { isTauri } from "@tauri-apps/api/core";
import type { CatalogSearchService } from "../application/catalog-search";
import { MockCatalogSearchService } from "./mock/mock-catalog-search-service";
import { TauriCatalogSearchService } from "./tauri/tauri-catalog-search-service";

export function createRuntimeCatalogSearchService(): CatalogSearchService {
  if (import.meta.env.DEV && !isTauri()) return new MockCatalogSearchService();
  return new TauriCatalogSearchService();
}
