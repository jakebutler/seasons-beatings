/**
 * Where each fighter's face is in their 96-pixel idle drawing, for the HUD
 * portraits: the top-left corner of a 30-pixel square. Read off the art.
 */
export const HEAD_SIZE = 30;

export const HEADS: Record<string, { x: number; y: number }> = {
  "mike-retry": { x: 31, y: 28 },
  "frank-n-checkpoint": { x: 33, y: 18 },
  "cole-hardstop": { x: 33, y: 4 },
  "don-delegato": { x: 33, y: 15 },
  "flurry-the-listener": { x: 32, y: 4 },
  "snooze-bruise": { x: 33, y: 18 },
  "mutex-twins": { x: 32, y: 15 },
  "turbo-dasher": { x: 33, y: 16 },
  "mash-kraken": { x: 33, y: 24 },
  "copycat-carl": { x: 32, y: 20 },
  "king-queue": { x: 32, y: 12 },
  "batch-cassidy": { x: 33, y: 13 },
  santa: { x: 32, y: 15 },
};
