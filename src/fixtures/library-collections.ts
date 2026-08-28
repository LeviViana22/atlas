import type { Collection } from "../domain/work";

const collectionSeeds = [
  {
    description: "Unhurried stories, late-night listening, and soft places to land.",
    entryIds: [
      "nocturne-sessions:entry",
      "northbound-line:entry",
      "after-rain:entry",
      "rooms-of-light:entry",
    ],
    id: "quiet-hours",
    name: "Quiet hours",
  },
  {
    description: "Journeys shaped by coastlines, distant worlds, and the spaces between.",
    entryIds: [
      "tidal-monuments:entry",
      "ruin-signal:entry",
      "blue-planetary:entry",
      "northbound-line:entry",
    ],
    id: "landscapes-and-places",
    name: "Landscapes & places",
  },
  {
    description: "Finished works that still feel worth keeping close.",
    entryIds: [
      "herbalists-archive:entry",
      "tidal-monuments:entry",
      "blue-planetary:entry",
      "nocturne-sessions:entry",
    ],
    id: "worth-returning-to",
    name: "Worth returning to",
  },
] as const;

export function createSeedCollections(now = new Date()): Collection[] {
  return collectionSeeds.map((seed, index) => {
    const updatedAt = new Date(now);
    updatedAt.setDate(updatedAt.getDate() - index * 5 - 1);
    return {
      ...seed,
      createdAt: updatedAt.toISOString(),
      entryIds: [...seed.entryIds],
      updatedAt: updatedAt.toISOString(),
    };
  });
}
