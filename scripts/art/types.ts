/** Shared types for the art post-process pipeline. */

export type SidecarMeta = {
  model?: string;
  date?: string;
  /** How the image was made: a generation prompt, or a drawing method. */
  prompt?: string;
  /** Alias for `prompt` when the art was drawn, not prompted. */
  method?: string;
  /**
   * The source is finished pixel art at its final size with hard alpha.
   * The pipeline copies it byte-for-byte in colour and position: no
   * background removal, no rescale, no quantize.
   */
  pixelPerfect?: boolean;
  /** Feet position inside the cell, in source pixels. */
  anchor?: { x: number; y: number };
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

export type TitleManifestEntry = {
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
  /** Title key art for the landing page, when present. */
  title: TitleManifestEntry | null;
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
  /** Max colours for a fighter sprite (and after quantize). */
  maxColors: number;
  /** Max colours for a hug frame, which holds two characters. */
  hugMaxColors: number;
  /** Feet sit this many pixels above the bottom of the square cell. */
  baselinePad: number;
};
