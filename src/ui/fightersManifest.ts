import type { FighterPose } from "@/src/ui/types";
import manifestJson from "@/public/fighters/manifest.json";

export type PoseEntry = {
  file: string;
  cell: number;
  anchor: { x: number; y: number };
};

export type FighterManifestEntry = {
  poses: Record<string, PoseEntry>;
  fallback: string;
};

export type ArenaLayers = {
  back: string;
  ring: string;
  width: number;
  height: number;
};

export type CrowdSheet = {
  file: string;
  width: number;
  /** One frame; the sheet stacks `frames` of them. */
  height: number;
  frames: number;
};

export type FightersManifest = {
  version: number;
  cellSize: number;
  arenaSize: { width: number; height: number };
  fighters: Record<string, FighterManifestEntry>;
  arena: {
    file: string;
    width: number;
    height: number;
  } | null;
  /** Layered arenas by opponent id, and the crowd that stands inside them. */
  arenas?: Record<string, ArenaLayers>;
  crowd?: CrowdSheet | null;
  hug: Array<{ id: string; file: string; cell: number }>;
  title?: { file: string; width: number; height: number } | null;
};

export const fightersManifest = manifestJson as FightersManifest;

export const MIKE_ID = "mike-retry";

/** Map logical poses to on-disk stems (Mike's attack → punch). */
export function poseFileKey(
  fighterId: string,
  pose: FighterPose,
): string {
  if (fighterId === MIKE_ID && pose === "attack") return "punch";
  return pose;
}

/**
 * Resolve a sprite URL from the manifest.
 * Tries requested pose (with Mike punch mapping), then idle / fallback, else null.
 */
export function resolveSprite(
  fighterId: string,
  pose: FighterPose,
): PoseEntry | null {
  const entry = fightersManifest.fighters[fighterId];
  if (!entry) return null;

  const primary = poseFileKey(fighterId, pose);
  if (entry.poses[primary]) return entry.poses[primary]!;

  const fallbackKey = entry.fallback || "idle";
  if (entry.poses[fallbackKey]) return entry.poses[fallbackKey]!;
  if (entry.poses.idle) return entry.poses.idle;

  const first = Object.keys(entry.poses).sort()[0];
  return first ? entry.poses[first]! : null;
}

/** A round-specific drawing by its file stem, or null when it is not drawn. */
export function variantSprite(
  fighterId: string,
  variant: string | undefined,
): PoseEntry | null {
  if (!variant) return null;
  return fightersManifest.fighters[fighterId]?.poses[variant] ?? null;
}

/** True when the fighter has art for exactly this pose (no fallback). */
export function hasPose(fighterId: string, pose: FighterPose): boolean {
  const entry = fightersManifest.fighters[fighterId];
  return Boolean(entry?.poses[poseFileKey(fighterId, pose)]);
}

/**
 * Every drawing the stage may swap to while this fighter is in the ring.
 * A pose is on screen for well under a second, so each file has to be in
 * the cache before its cue arrives or the frame is simply missed.
 */
export function spriteFiles(fighterId: string): string[] {
  const entry = fightersManifest.fighters[fighterId];
  if (!entry) return [];
  return [...new Set(Object.values(entry.poses).map((p) => p.file))].sort();
}

export function hasHugFrames(): boolean {
  return fightersManifest.hug.length >= 3;
}

export function hugFrames() {
  return fightersManifest.hug;
}

export function arenaBackground(): FightersManifest["arena"] {
  return fightersManifest.arena;
}

/** The place this opponent fights in, or null when it is not drawn. */
export function arenaFor(opponentId: string): ArenaLayers | null {
  return fightersManifest.arenas?.[opponentId] ?? null;
}

export function crowdSheet(): CrowdSheet | null {
  return fightersManifest.crowd ?? null;
}

export function titleArt(): NonNullable<FightersManifest["title"]> | null {
  return fightersManifest.title ?? null;
}

export const COACH_ID = "coach-orch";
export const REF_ID = "ref-scheduler";

/** Portrait for a support character, or null when the art is missing. */
export function portrait(id: string): PoseEntry | null {
  return fightersManifest.fighters[id]?.poses.portrait ?? null;
}
