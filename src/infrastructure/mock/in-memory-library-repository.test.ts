import { describe, expect, it } from "vitest";
import { InMemoryLibraryRepository } from "./in-memory-library-repository";

describe("InMemoryLibraryRepository", () => {
  it("composes works, editions, and personal entries into stable read models", async () => {
    const repository = new InMemoryLibraryRepository();

    const created = await repository.addLibraryEntry({
      creator: "Mina Calder",
      edition: {
        details: [{ label: "Pages", value: "288" }],
        label: "Hardcover",
        provider: { externalId: "quiet-geometry", providerId: "open-library" },
      },
      genres: ["Essays"],
      kind: "book",
      status: "planned",
      title: "The Quiet Geometry",
      year: 2025,
    });

    expect(created.entryId).toBe("the-quiet-geometry:entry");
    expect(created.editionId).toBe("the-quiet-geometry:edition-1");
    expect(created.details).toContainEqual({ label: "Pages", value: "288" });
    expect((await repository.listLibraryWorks())[0].id).toBe(created.id);

    const completed = await repository.updateLibraryEntry(created.id, {
      favorite: true,
      status: "completed",
    });

    expect(completed.favorite).toBe(true);
    expect(completed.status).toBe("completed");
    expect(completed.lastActivity).toBe("Completed just now");
    const activity = await repository.listActivity();
    expect(activity).toHaveLength(10);
    expect(activity[0]).toMatchObject({
      entryId: created.entryId,
      label: "Completed",
      type: "completed",
    });
  });

  it("protects the library against title-and-creator duplicates", async () => {
    const repository = new InMemoryLibraryRepository();

    await expect(
      repository.addLibraryEntry({
        creator: "Sora Fujimoto",
        kind: "manga",
        status: "planned",
        title: "After the Rain",
      }),
    ).rejects.toThrow("already in your library");
  });

  it("creates manual collections from valid library entries", async () => {
    const repository = new InMemoryLibraryRepository();

    expect(await repository.listCollections()).toHaveLength(3);
    expect((await repository.getCollection("quiet-hours"))?.entryIds).toHaveLength(4);

    const collection = await repository.addCollection({
      description: "Short works for a free evening.",
      entryIds: ["ruin-signal:entry", "missing:entry", "ruin-signal:entry"],
      name: "Weekend queue",
    });

    expect(collection.id).toBe("weekend-queue");
    expect(collection.entryIds).toEqual(["ruin-signal:entry"]);
    expect((await repository.listCollections())[0].name).toBe("Weekend queue");
    await expect(repository.addCollection({ entryIds: [], name: "weekend QUEUE" })).rejects.toThrow(
      "already exists",
    );
  });

  it("updates and deletes collections without changing their library works", async () => {
    const repository = new InMemoryLibraryRepository();

    const updated = await repository.updateCollection("quiet-hours", {
      description: "A smaller shelf.",
      entryIds: ["after-rain:entry"],
      name: "Rainy hours",
    });

    expect(updated).toMatchObject({
      description: "A smaller shelf.",
      entryIds: ["after-rain:entry"],
      name: "Rainy hours",
    });

    await repository.deleteCollection("quiet-hours");

    expect(await repository.getCollection("quiet-hours")).toBeNull();
    expect(await repository.getWorkDetails("after-rain")).not.toBeNull();
  });

  it("deletes a library entry and its dependent personal data", async () => {
    const repository = new InMemoryLibraryRepository();

    await repository.deleteLibraryEntry("after-rain");

    expect(await repository.getWorkDetails("after-rain")).toBeNull();
    expect(await repository.getWorkContents("after-rain")).toBeNull();
    expect(
      (await repository.listActivity()).some((event) => event.entryId === "after-rain:entry"),
    ).toBe(false);
    expect((await repository.getCollection("quiet-hours"))?.entryIds).not.toContain(
      "after-rain:entry",
    );
  });
});
