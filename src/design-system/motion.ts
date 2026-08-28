export const atlasEase = [0.22, 1, 0.36, 1] as const;

export const pageTransition = {
  duration: 0.34,
  ease: atlasEase,
} as const;

export const tabTransition = {
  duration: 0.26,
  ease: [0.4, 0, 0.2, 1],
} as const;
