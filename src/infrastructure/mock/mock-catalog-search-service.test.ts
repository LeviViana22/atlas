import { describe, expect, it } from "vitest";
import { MockCatalogSearchService } from "./mock-catalog-search-service";

describe("MockCatalogSearchService", () => {
  it("searches normalized catalog data and returns filter facets", async () => {
    const service = new MockCatalogSearchService();

    const page = await service.search({
      kinds: ["book"],
      language: "en",
      providerIds: ["open-library"],
      text: "978-1-7362",
    });

    expect(page.items.map((item) => item.title)).toEqual(["The Quiet Geometry"]);
    expect(page.items[0].provider).toEqual({
      externalId: "quiet-geometry",
      providerId: "open-library",
    });
    expect(page.facets.kindCounts.book).toBe(1);
    expect(page.facets.providerCounts["open-library"]).toBe(1);
  });

  it("treats an empty provider selection as no searchable sources", async () => {
    const service = new MockCatalogSearchService();

    const page = await service.search({ providerIds: [], text: "" });

    expect(page.items).toEqual([]);
    expect(page.total).toBe(0);
    expect(page.facets.total).toBeGreaterThan(0);
  });

  it("uses opaque cursors to page through normalized results", async () => {
    const service = new MockCatalogSearchService();

    const firstPage = await service.search({ limit: 2, text: "" });
    const secondPage = await service.search({ cursor: firstPage.nextCursor, limit: 2, text: "" });

    expect(firstPage.items).toHaveLength(2);
    expect(firstPage.nextCursor).toBe("2");
    expect(secondPage.items[0].key).not.toBe(firstPage.items[0].key);
  });

  it("honors cancellation before work starts", async () => {
    const service = new MockCatalogSearchService();
    const controller = new AbortController();
    controller.abort();

    await expect(
      service.search({ text: "Atlas" }, { signal: controller.signal }),
    ).rejects.toMatchObject({ name: "AbortError" });
  });

  it("hydrates provider-neutral edition candidates", async () => {
    const service = new MockCatalogSearchService();
    const result = (await service.search({ kinds: ["book"], text: "Quiet Geometry" })).items[0];
    const candidate = { ...result.editions[0], isHydrated: false };

    const edition = await service.hydrateEdition(candidate);

    expect(edition.isHydrated).toBe(true);
    expect(edition.metadata.identifiers["ISBN-13"]).toEqual(["9781736241084"]);
  });
});
