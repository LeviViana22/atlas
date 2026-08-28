import { open } from "@tauri-apps/plugin-dialog";

export async function selectCoverFile(): Promise<string | null> {
  const selected = await open({
    directory: false,
    filters: [
      {
        extensions: ["jpg", "jpeg", "png", "webp"],
        name: "Cover artwork",
      },
    ],
    multiple: false,
    title: "Choose cover artwork",
  });

  if (Array.isArray(selected)) return selected[0] ?? null;
  return selected;
}
