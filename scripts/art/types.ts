/** Shared types for the art post-process pipeline. */

export type SidecarMeta = {
  model?: string;
  date?: string;
  prompt?: string;
};

export type PoseEntry = {
  file: string;
  cell: number;
  anchor: { x: number; y: number };
};

export type FighterManifestEntry = {
  poses: Record<string, PoseEntry>;
  fallback: string;
};

export type ArenaManifestEntry = {
  file: string;
  width: number;
  height: number;
};

export type HugFrameEntry = {
  id: string;
  file: string;
  cell: number;
};

export type FightersManifest = {
  version: 1;
  cellSize: number;
  arenaSize: { width: number; height: number };
  fighters: Record<string, FighterManifestEntry>;
  arena: ArenaManifestEntry | null;
  hug: HugFrameEntry[];
};

export type ProcessRow = {
  source: string;
  output: string;
  status: "processed" | "skipped";
  reason?: string;
  cell?: number;
};

export type ProcessOptions = {
  rawRoot: string;
  outRoot: string;
  cellSize: number;
  arenaWidth: number;
  arenaHeight: number;
  /** Max colour distance (0–255 RGB Euclidean-ish) for flat-bg removal. */
  bgTolerance: number;
  /** Max colours after quantize for fighter/hug sprites. */
  maxColors: number;
  /** Feet sit this many pixels above the bottom of the square cell. */
  baselinePad: number;
};
