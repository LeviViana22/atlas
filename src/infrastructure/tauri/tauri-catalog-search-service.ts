import { invoke } from "@tauri-apps/api/core";
import type {
  CatalogEditionCandidate,
  CatalogProvider,
  CatalogSearchOptions,
  CatalogSearchPage,
  CatalogSearchRequest,
  CatalogSearchResult,
  CatalogSearchService,
} from "../../application/catalog-search";
import { toTauriCommandError } from "./tauri-command-error";

function abortIfRequested(options?: CatalogSearchOptions) {
  if (options?.signal?.aborted) {
    throw options.signal.reason ?? new DOMException("Catalog search was cancelled.", "AbortError");
  }
}

export class TauriCatalogSearchService implements CatalogSearchService {
  async hydrateResult(
    result: CatalogSearchResult,
    options?: CatalogSearchOptions,
  ): Promise<CatalogSearchResult> {
    abortIfRequested(options);
    try {
      const hydrated = await invoke<CatalogSearchResult>("hydrate_catalog_result", { result });
      abortIfRequested(options);
      return hydrated;
    } catch (error) {
      abortIfRequested(options);
      throw toTauriCommandError(error, "Atlas could not load this album's releases.");
    }
  }

  async hydrateEdition(
    edition: CatalogEditionCandidate,
    options?: CatalogSearchOptions,
  ): Promise<CatalogEditionCandidate> {
    abortIfRequested(options);
    try {
      const hydrated = await invoke<CatalogEditionCandidate>("hydrate_catalog_edition", {
        edition,
      });
      abortIfRequested(options);
      return hydrated;
    } catch (error) {
      abortIfRequested(options);
      throw toTauriCommandError(error, "Atlas could not load this edition's metadata.");
    }
  }

  async listProviders(options?: CatalogSearchOptions): Promise<CatalogProvider[]> {
    abortIfRequested(options);
    try {
      const providers = await invoke<CatalogProvider[]>("list_catalog_providers");
      abortIfRequested(options);
      return providers;
    } catch (error) {
      abortIfRequested(options);
      throw toTauriCommandError(error, "Atlas could not list metadata providers.");
    }
  }

  async search(
    request: CatalogSearchRequest,
    options?: CatalogSearchOptions,
  ): Promise<CatalogSearchPage> {
    abortIfRequested(options);
    try {
      const page = await invoke<CatalogSearchPage>("search_catalog", { request });
      abortIfRequested(options);
      return page;
    } catch (error) {
      abortIfRequested(options);
      throw toTauriCommandError(error, "Atlas could not search metadata providers.");
    }
  }
}
