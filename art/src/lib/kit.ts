/** Shared constants, materials and small helpers for every fighter. */
import { PAL, mix } from "./color";
import { Sprite, flat, material, type Material } from "./sprite";

/** Logical cell for every fighter sprite. Displayed at 2× or 3×. */
export const CELL = 96;
/** Feet stand on this row (the last filled row; the outline sits below). */
export const FLOOR = 90;
/** Horizontal centre of the cell. */
export const MID = 48;

/** Colour budget per fighter sprite (ART_DIRECTION: 16 to 32). */
export const MAX_COLOURS = 32;
export const ART_MODEL = "claude-fable-5-2";
/** The day the set was first drawn. */
export const ART_DATE = "2026-12-10";
/** The primetime redraws: recorded on every sprite that changed that day. */
export const ART_REVISED = "2026-12-11";

/** The twelve arenas, drawn after the roster. */
export const ARENA_MODEL = "Claude Code";
export const ARENA_DATE = "2026-12-23";

export type Draw = () => Sprite;
export type FighterArt = {
  id: string;
  /** One sentence on how the sprite was made, for PROVENANCE.md. */
  method: string;
  /** The day it was last redrawn, when that is later than ART_DATE. */
  date?: string;
  poses: Record<string, Draw>;
};

export function cell(): Sprite {
  return new Sprite(CELL, CELL);
}

// Materials shared across the roster so the set reads as one world.
export const M = {
  cranberry: material("cranberry", PAL.cranberry, { shiny: true }),
  evergreen: material("evergreen", PAL.evergreen),
  gold: material("gold", PAL.gold, { shiny: true }),
  ivory: material("ivory", PAL.ivory),
  snow: material("snow", PAL.snow),
  steel: material("steel", PAL.steel, { shiny: true }),
  slate: material("slate", "#33455f"),
  midnight: material("midnight", "#1c2740"),
  skin: material("skin", "#e0a17a"),
  bronze: material("bronze", "#b8783f", { shiny: true }),
  obsidian: material(
    "obsidian",
    ["#0d1029", "#191c35", "#2a2d45", "#454a6b", "#8b93b8"],
    { shiny: true },
  ),
  white: flat("#ffffff"),
  cyan: flat(PAL.cyan),
  eye: flat("#10142b"),
  hot: flat("#fff6e0"),
};

export function glow(hex: string): Material {
  return flat(hex);
}

export function tint(base: string, towards: string, t: number): string {
  return mix(base, towards, t);
}

/** A "retry" mark: a circular arrow with a head, six pixels square. Not text. */
export const RETRY_MARK = [
  ".###..",
  "#...#.",
  "#..###",
  "#...#.",
  "#.....",
  ".###..",
];
