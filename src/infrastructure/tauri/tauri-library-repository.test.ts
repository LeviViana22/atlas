import { invoke } from "@tauri-apps/api/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TauriLibraryRepository } from "./tauri-library-repository";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

const mockedInvoke = vi.mocked(invoke);

describe("TauriLibraryRepository", () => {
  beforeEach(() => {
    mockedInvoke.mockReset();
  });

  it("bootstraps once before forwarding semantic repository commands", async () => {
    mockedInvoke.mockImplementation(async (command) => {
      if (command === "initialize_library") return true;
      if (command === "optimize_legacy_artwork") return 0;
      if (command === "list_library_works") return [];
      if (command === "list_activity") return [];
      throw new Error(`Unexpected command: ${command}`);
    });
    const repository = new TauriLibraryRepository(true);

    await repository.listLibraryWorks();
    await repository.listActivity();

    expect(mockedInvoke.mock.calls.map(([command]) => command)).toEqual([
      "initialize_library",
      "optimize_legacy_artwork",
      "list_library_works",
      "list_activity",
    ]);
    expect(mockedInvoke.mock.calls[0][1]).toMatchObject({
      input: {
        collections: expect.any(Array),
        contentsById: expect.any(Object),
        works: expect.any(Array),
      },
    });
  });

  it("turns serialized Rust errors into regular errors for the UI", async () => {
    mockedInvoke.mockImplementation(async (command) => {
      if (command === "optimize_legacy_artwork") return 0;
      throw { code: "validation", message: "Duplicate entry." };
    });
    const repository = new TauriLibraryRepository();

    await expect(repository.addCollection({ entryIds: [], name: "Duplicate" })).rejects.toThrow(
      "Duplicate entry.",
    );
  });

  it("forwards native artwork replacement paths without exposing them to feature code", async () => {
    mockedInvoke.mockImplementation(async (command) => {
      if (command === "optimize_legacy_artwork") return 0;
      if (command === "replace_work_artwork") return { id: "demian" };
      throw new Error(`Unexpected command: ${command}`);
    });
    const repository = new TauriLibraryRepository();

    await repository.replaceWorkArtwork("demian", "C:\\covers\\demian.png");

    expect(mockedInvoke).toHaveBeenLastCalledWith("replace_work_artwork", {
      sourcePath: "C:\\covers\\demian.png",
      workId: "demian",
    });
  });

  it("forwards the complete metadata record through one command", async () => {
    mockedInvoke.mockImplementation(async (command) => {
      if (command === "optimize_legacy_artwork") return 0;
      if (command === "edit_library_record") return { id: "demian" };
      throw new Error(`Unexpected command: ${command}`);
    });
    const repository = new TauriLibraryRepository();
    const input = {
      metadata: {
        creator: "Hermann Hesse",
        description: "Edited.",
        genres: ["Fiction"],
        kind: "book" as const,
        title: "Demian",
      },
      personal: { status: "completed" as const },
    };

    await repository.editLibraryRecord("demian", input);

    expect(mockedInvoke).toHaveBeenLastCalledWith("edit_library_record", {
      input,
      workId: "demian",
    });
  });
});
