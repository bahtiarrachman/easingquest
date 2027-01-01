import { TimeMood } from '../types/easing';

export interface WatercolorMoodTokens {
  mood: TimeMood;
  label: string;
  isDark: boolean;
  /** Sky & wash tones shared by Three.js scene and UI vignette */
  washTop: string;
  washHorizon: string;
  washEdge: string;
  inkColor: string;
  inkRgb: string;
  paperColor: string;
  paperRgba: string;
  /** 3D lighting calibration */
  sunColor: string;
  sunIntensity: number;
  sunPosition: [number, number, number];
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  fogColor: string;
  fogDensity: number;
  exposure: number;
  godRayColor: string;
  godRayOpacity: number;
  dustOpacity: number;
  rainOpacity: number;
  /** Film & paper overlay strengths */
  paperGrainOpacity: number;
  filmGrainOpacity: number;
  inkBleedStrength: number;
}

/**
 * Token visual terpusat untuk estetika "Anime Watercolor" EasingQuest.
 * Dipakai bersama oleh scene 3D (OfficeCanvas, textures, characterBuilder)
 * dan UI overlay (DialogueBox, sheet mobile, kontrol dok).
 */
export const WATERCOLOR_TOKENS: Record<TimeMood, WatercolorMoodTokens> = {
  pagi: {
    mood: 'pagi',
    label: 'Pagi',
    isDark: false,
    washTop: '#7cb5e0',
    washHorizon: '#f8ead0',
    washEdge: 'rgba(130, 108, 82, 0.22)',
    inkColor: '#24293d',
    inkRgb: '36, 41, 61',
    paperColor: '#fbf6ec',
    paperRgba: 'rgba(251, 246, 236, 0.94)',
    sunColor: '#fff1cc',
    sunIntensity: 1.75,
    sunPosition: [4.8, 8.0, -5.0],
    hemiSky: '#d8ecfc',
    hemiGround: '#a88966',
    hemiIntensity: 0.95,
    fogColor: '#e4dfd4',
    fogDensity: 0.028,
    exposure: 1.06,
    godRayColor: '#fff0c4',
    godRayOpacity: 0.085,
    dustOpacity: 0.62,
    rainOpacity: 0,
    paperGrainOpacity: 0.12,
    filmGrainOpacity: 0.04,
    inkBleedStrength: 0.14,
  },
  sore: {
    mood: 'sore',
    label: 'Sore',
    isDark: false,
    washTop: '#4e5d94',
    washHorizon: '#f6ba7c',
    washEdge: 'rgba(122, 62, 54, 0.28)',
    inkColor: '#2a2232',
    inkRgb: '42, 34, 50',
    paperColor: '#fbf3e7',
    paperRgba: 'rgba(251, 243, 231, 0.94)',
    sunColor: '#ffa861',
    sunIntensity: 1.95,
    sunPosition: [7.6, 4.2, -5.2],
    hemiSky: '#f7c1a6',
    hemiGround: '#6e4f46',
    hemiIntensity: 0.85,
    fogColor: '#cf9e8c',
    fogDensity: 0.026,
    exposure: 1.05,
    godRayColor: '#ffd194',
    godRayOpacity: 0.12,
    dustOpacity: 0.72,
    rainOpacity: 0,
    paperGrainOpacity: 0.13,
    filmGrainOpacity: 0.055,
    inkBleedStrength: 0.17,
  },
  hujan: {
    mood: 'hujan',
    label: 'Hujan',
    isDark: true,
    washTop: '#3a4f69',
    washHorizon: '#92a8b8',
    washEdge: 'rgba(24, 34, 48, 0.36)',
    inkColor: '#e9eef4',
    inkRgb: '233, 238, 244',
    paperColor: '#1a2333',
    paperRgba: 'rgba(26, 35, 51, 0.93)',
    sunColor: '#bdd4eb',
    sunIntensity: 1.05,
    sunPosition: [-2.2, 7.6, -5.0],
    hemiSky: '#90aec8',
    hemiGround: '#434d5b',
    hemiIntensity: 0.74,
    fogColor: '#6d8094',
    fogDensity: 0.032,
    exposure: 0.98,
    godRayColor: '#b9d1e8',
    godRayOpacity: 0.045,
    dustOpacity: 0.28,
    rainOpacity: 0.85,
    paperGrainOpacity: 0.14,
    filmGrainOpacity: 0.065,
    inkBleedStrength: 0.18,
  },
  malam: {
    mood: 'malam',
    label: 'Malam',
    isDark: true,
    washTop: '#121b33',
    washHorizon: '#31446b',
    washEdge: 'rgba(10, 14, 26, 0.44)',
    inkColor: '#f3ede0',
    inkRgb: '243, 237, 224',
    paperColor: '#161d2e',
    paperRgba: 'rgba(22, 29, 46, 0.93)',
    sunColor: '#a2bff5',
    sunIntensity: 0.88,
    sunPosition: [-5.0, 6.4, -5.0],
    hemiSky: '#4f6aa1',
    hemiGround: '#242b3d',
    hemiIntensity: 0.62,
    fogColor: '#1f2b45',
    fogDensity: 0.03,
    exposure: 1.14,
    godRayColor: '#9ec2ff',
    godRayOpacity: 0.055,
    dustOpacity: 0.36,
    rainOpacity: 0,
    paperGrainOpacity: 0.12,
    filmGrainOpacity: 0.06,
    inkBleedStrength: 0.16,
  },
};

/**
 * Shared responsive breakpoint & touch target contract.
 */
export const RESPONSIVE_RULES = {
  mobileMaxPx: 767,
  tabletMaxPx: 1023,
  desktopMinPx: 1024,
  minTouchTargetPx: 44,
  portraitFovBoost: 14, // widen vertical framing on narrow phones
  portraitDistScale: 1.48,
} as const;

/**
 * Deterministic PRNG (Mulberry32) so watercolor jitter, paper grain,
 * and hand-inked offsets look organic yet stay 100% consistent across renders.
 */
export function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashStringSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Consistent subtle hand-painted jitter helper for UI cards or 3D props.
 */
export function getWatercolorJitter(key: string, maxOffset = 2, maxDeg = 0.45) {
  const rng = createSeededRng(hashStringSeed(key));
  const x = (rng() * 2 - 1) * maxOffset;
  const y = (rng() * 2 - 1) * maxOffset;
  const rot = (rng() * 2 - 1) * maxDeg;
  return { x, y, rot };
}

/**
 * Shared procedural SVG grain data URL (no external requests, deterministic).
 */
export const PAPER_GRAIN_DATA_URL =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='p'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='3' seed='17' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23p)' opacity='0.55'/%3E%3C/svg%3E";

export const FILM_GRAIN_DATA_URL =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='f'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='1.65' numOctaves='2' seed='42' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23f)' opacity='0.45'/%3E%3C/svg%3E";
