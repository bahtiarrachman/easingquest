import { useMemo } from 'react';
import { createSeededRng, hashStringSeed } from '../theme/watercolorTokens';

export interface ScatterTransform {
  x: number;
  y: number;
  scale: number;
  rotate: number;
  cssTransform: string;
}

/**
 * Deterministic watercolor scatter generator:
 * jitter ±4px, scale ±8%, rotate ±3° seeded by key.
 */
export function computeScatter(
  seedKey: string,
  options?: {
    maxJitterPx?: number;
    maxScaleDelta?: number;
    maxRotateDeg?: number;
  },
): ScatterTransform {
  const maxJitterPx = options?.maxJitterPx ?? 4;
  const maxScaleDelta = options?.maxScaleDelta ?? 0.08;
  const maxRotateDeg = options?.maxRotateDeg ?? 3;
  const rng = createSeededRng(hashStringSeed(seedKey));

  const x = Number(((rng() * 2 - 1) * maxJitterPx).toFixed(2));
  const y = Number(((rng() * 2 - 1) * maxJitterPx).toFixed(2));
  const scale = Number((1 + (rng() * 2 - 1) * maxScaleDelta).toFixed(3));
  const rotate = Number(((rng() * 2 - 1) * maxRotateDeg).toFixed(2));

  return {
    x,
    y,
    scale,
    rotate,
    cssTransform: `translate(${x}px, ${y}px) scale(${scale}) rotate(${rotate}deg)`,
  };
}

/**
 * React hook returning consistent seeded watercolor scatter transform
 * so hand-painted cards/badges feel organic without flickering on re-render.
 */
export function useScatter(
  seedKey: string,
  options?: {
    maxJitterPx?: number;
    maxScaleDelta?: number;
    maxRotateDeg?: number;
  },
): ScatterTransform {
  const maxJitterPx = options?.maxJitterPx ?? 4;
  const maxScaleDelta = options?.maxScaleDelta ?? 0.08;
  const maxRotateDeg = options?.maxRotateDeg ?? 3;
  return useMemo(
    () => computeScatter(seedKey, { maxJitterPx, maxScaleDelta, maxRotateDeg }),
    [seedKey, maxJitterPx, maxScaleDelta, maxRotateDeg],
  );
}
