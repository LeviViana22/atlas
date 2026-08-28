import { invoke } from "@tauri-apps/api/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TauriCatalogSearchService } from "./tauri-catalog-search-service";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

const mockedInvoke = vi.mocked(invoke);

describe("TauriCatalogSearchService", () => {
  beforeEach(() => {
    mockedInvoke.mockReset();
  });

  it("forwards provider listing and normalized search requests", async () => {
    mockedInvoke.mockImplementation(async (command) => {
      if (command === "list_catalog_providers") {
        return [{ id: "open-library", label: "Open Library", supportedKinds: ["book"] }];
      }
      if (command === "search_catalog") {
        return { facets: { kindCounts: {}, providerCounts: {}, total: 0 }, items: [], total: 0 };
      }
      if (command === "hydrate_catalog_result") {
        return {
          creator: "Miles Davis",
          description: "",
          details: [],
          editions: [],
          genres: [],
          key: "musicbrainz:group-id",
          kind: "album",
          languages: [],
          needsHydration: false,
          provider: { externalId: "group-id", providerId: "musicbrainz" },
          title: "Kind of Blue",
        };
      }
      if (command === "hydrate_catalog_edition") {
        return {
          details: [],
          id: "OL1M",
          isHydrated: true,
          label: "English edition",
          metadata: {
            catalogNumbers: [],
            countries: [],
            identifiers: {},
            labels: [],
            languages: ["en"],
            publishers: [],
          },
        };
      }
      throw new Error(`Unexpected command: ${command}`);
    });
    const service = new TauriCatalogSearchService();
    const request = {
      kinds: ["book" as const],
      limit: 20,
      providerIds: ["open-library"],
      text: "Dune",
    };

    await expect(service.listProviders()).resolves.toEqual([
      { id: "open-library", label: "Open Library", supportedKinds: ["book"] },
    ]);
    await service.search(request);

    expect(mockedInvoke).toHaveBeenLastCalledWith("search_catalog", { request });

    const result = {
      creator: "Miles Davis",
      description: "",
      details: [],
      editions: [],
      genres: [],
      key: "musicbrainz:group-id",
      kind: "album" as const,
      languages: [],
      needsHydration: true,
      provider: { externalId: "group-id", providerId: "musicbrainz" },
      title: "Kind of Blue",
    };
    await service.hydrateResult(result);

    expect(mockedInvoke).toHaveBeenLastCalledWith("hydrate_catalog_result", { result });

    const edition = {
      details: [],
      id: "OL1M",
      isHydrated: false,
      label: "English edition",
      metadata: {
        catalogNumbers: [],
        countries: [],
        identifiers: {},
        labels: [],
        languages: ["en"],
        publishers: [],
      },
      provider: { externalId: "OL1M", providerId: "open-library" },
    };
    await service.hydrateEdition(edition);

    expect(mockedInvoke).toHaveBeenLastCalledWith("hydrate_catalog_edition", { edition });
  });

  it("turns serialized provider failures into regular errors", async () => {
    mockedInvoke.mockRejectedValue({
      code: "catalog-network",
      message: "Open Library did not respond.",
    });
    const service = new TauriCatalogSearchService();

    await expect(service.search({ text: "Dune" })).rejects.toThrow("Open Library did not respond.");
  });

  it("does not invoke Tauri for an already-cancelled search", async () => {
    const controller = new AbortController();
    controller.abort();
    const service = new TauriCatalogSearchService();

    await expect(
      service.search({ text: "Dune" }, { signal: controller.signal }),
    ).rejects.toMatchObject({ name: "AbortError" });
    expect(mockedInvoke).not.toHaveBeenCalled();
  });
});
