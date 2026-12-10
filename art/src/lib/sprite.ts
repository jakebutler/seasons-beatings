/**
 * A tiny pixel-art rasteriser. Every sprite in the game is drawn by code with
 * this class: shapes are filled with a material (a five-tone ramp) and lit by
 * one shared light, so the whole roster gets the same warm upper-left key,
 * navy shadows and cool right-hand rim without hand-matching anything.
 *
 * No anti-aliasing, no blending: a pixel is one material tone or empty.
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { INK, RIM_COOL, hexToRgb, mix, ramp } from "./color";

export type Material = {
  id: number;
  name: string;
  /** [deep shadow, shadow, base, light, highlight] */
  ramp: string[];
  /** Shiny materials may use the highlight tone. */
  shiny: boolean;
  /** Glow materials are never relit, contoured or rimmed. */
  glow: boolean;
  /** Bare materials get no outline (sparks, glints). */
  bare: boolean;
};

const MATERIALS: Material[] = [];
const BY_KEY = new Map<string, Material>();

export function material(
  name: string,
  base: string | string[],
  o: { shiny?: boolean; glow?: boolean; bare?: boolean } = {},
): Material {
  const r = Array.isArray(base) ? base : ramp(base);
  if (r.length !== 5) throw new Error(`material ${name}: ramp needs 5 tones`);
  const key = `${name}|${r.join(",")}|${o.shiny ? 1 : 0}${o.glow ? 1 : 0}${o.bare ? 1 : 0}`;
  const hit = BY_KEY.get(key);
  if (hit) return hit;
  const m: Material = {
    id: MATERIALS.length,
    name,
    ramp: r.map((c) => c.toLowerCase()),
    shiny: Boolean(o.shiny),
    glow: Boolean(o.glow),
    bare: Boolean(o.bare),
  };
  MATERIALS.push(m);
  BY_KEY.set(key, m);
  return m;
}

/** One unlit colour (eyes, LEDs, glows). */
export function flat(hex: string, o: { bare?: boolean } = {}): Material {
  return material(`flat:${hex}`, [hex, hex, hex, hex, hex], {
    glow: true,
    bare: o.bare,
  });
}

export const INK_MAT = flat(INK);

const RIMS = new Map<number, Material>();
function rimOf(m: Material): Material {
  let r = RIMS.get(m.id);
  if (!r) {
    r = flat(mix(m.ramp[3]!, RIM_COOL, 0.7));
    RIMS.set(m.id, r);
  }
  return r;
}

/** Key light: upper left, towards the viewer. */
const LIGHT = (() => {
  const v = [-0.58, -0.62, 0.53];
  const n = Math.hypot(v[0]!, v[1]!, v[2]!);
  return [v[0]! / n, v[1]! / n, v[2]! / n] as const;
})();

export function lit(nx: number, ny: number, nz: number): number {
  return nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2];
}

const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

function toneOf(intensity: number, m: Material): number {
  let t =
    intensity < -0.12
      ? 0
      : intensity < 0.2
        ? 1
        : intensity < 0.56
          ? 2
          : intensity < 0.87
            ? 3
            : 4;
  if (t === 4 && !m.shiny) t = 3;
  return t;
}

export type PaintOpts = {
  /** Force one tone (0–4) instead of lighting the shape. */
  tone?: number;
  /** Added to the lit intensity before it is quantised. */
  bias?: number;
  /** Darken the shape's own edge: on the shadow side, all round, or not. */
  contour?: "shadow" | "full" | "none";
  /** Only repaint pixels that are already one of these materials. */
  over?: Material | Material[];
  /** With `over`: keep the tone underneath, so patterns inherit shading. */
  keepTone?: boolean;
  /** Only paint where the canvas is still empty (draw behind). */
  behind?: boolean;
  /** Ordered-dither amplitude added to the intensity (backgrounds only). */
  dither?: number;
};

export type PolyOpts = PaintOpts & {
  /**
   * round: each scanline is lit like a cylinder (default).
   * flat: one tone. down: light at the top, dark at the bottom.
   */
  shade?: "round" | "flat" | "down";
  /** 0–1: how strongly the surface curves away at its edges. */
  curve?: number;
  /** Vertical tilt of the surface normal (negative faces up). */
  ny?: number;
};

type Shader = (px: number, py: number) => number | null;
export type Pt = readonly [number, number];

export class Sprite {
  readonly w: number;
  readonly h: number;
  /** Material id per pixel, -1 when empty. */
  readonly m: Int16Array;
  /** Tone index per pixel. */
  readonly t: Uint8Array;
  private partMask: Uint8Array | null = null;
  private partDepth = 0;
  /** Colour merges applied on output by budget(). */
  private remap = new Map<string, string>();

  constructor(w: number, h: number = w) {
    this.w = w;
    this.h = h;
    this.m = new Int16Array(w * h).fill(-1);
    this.t = new Uint8Array(w * h);
  }

  // ---------------------------------------------------------------- basics

  inside(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }

  filled(x: number, y: number): boolean {
    return this.inside(x, y) && this.m[y * this.w + x]! >= 0;
  }

  matAt(x: number, y: number): Material | null {
    if (!this.inside(x, y)) return null;
    const id = this.m[y * this.w + x]!;
    return id >= 0 ? MATERIALS[id]! : null;
  }

  px(x: number, y: number, mat: Material, tone = 2): this {
    x = Math.round(x);
    y = Math.round(y);
    if (!this.inside(x, y)) return this;
    const i = y * this.w + x;
    this.m[i] = mat.id;
    this.t[i] = tone;
    return this;
  }

  erase(x: number, y: number): this {
    if (this.inside(x, y)) this.m[y * this.w + x] = -1;
    return this;
  }

  // ------------------------------------------------------------- the core

  private fill(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    shader: Shader,
    mat: Material,
    o: PaintOpts = {},
  ): this {
    const { w, h } = this;
    const ax = Math.max(0, Math.floor(x0));
    const ay = Math.max(0, Math.floor(y0));
    const bx = Math.min(w - 1, Math.ceil(x1));
    const by = Math.min(h - 1, Math.ceil(y1));
    const overIds = o.over
      ? new Set((Array.isArray(o.over) ? o.over : [o.over]).map((m) => m.id))
      : null;
    const keepTone = o.keepTone ?? Boolean(overIds);
    const mask = new Uint8Array(w * h);
    const painted: number[] = [];

    for (let y = ay; y <= by; y++) {
      for (let x = ax; x <= bx; x++) {
        const intensity = shader(x + 0.5, y + 0.5);
        if (intensity == null) continue;
        const i = y * w + x;
        const cur = this.m[i]!;
        if (overIds && !overIds.has(cur)) continue;
        if (o.behind && cur >= 0) continue;
        let tone: number;
        if (keepTone && cur >= 0) {
          tone = this.t[i]!;
        } else if (o.tone != null) {
          tone = o.tone;
        } else {
          const d = o.dither ? (BAYER[y & 3]![x & 3]! / 16 - 0.47) * o.dither : 0;
          tone = toneOf(intensity + (o.bias ?? 0) + d, mat);
        }
        this.m[i] = mat.id;
        this.t[i] = tone;
        mask[i] = 1;
        painted.push(i);
      }
    }

    if (this.partDepth > 0 && this.partMask) {
      for (const i of painted) this.partMask[i] = 1;
      return this;
    }
    const mode = o.contour ?? (overIds || o.behind || mat.glow ? "none" : "shadow");
    this.contour(mask, painted, mode);
    return this;
  }

  private contour(
    mask: Uint8Array,
    painted: number[],
    mode: "shadow" | "full" | "none",
  ) {
    if (mode === "none") return;
    const { w, h } = this;
    for (const i of painted) {
      const mat = MATERIALS[this.m[i]!]!;
      if (mat.glow) continue;
      const x = i % w;
      const y = (i - x) / w;
      const right = x + 1 >= w || !mask[i + 1];
      const below = y + 1 >= h || !mask[i + w];
      if (right || below) {
        this.t[i] = 0;
        continue;
      }
      if (mode === "full") {
        const left = x === 0 || !mask[i - 1];
        const above = y === 0 || !mask[i - w];
        if (left || above) this.t[i] = Math.min(this.t[i]!, 1);
      }
    }
  }

  /**
   * Draw several shapes as one part: they merge without inner contours and
   * get a single contour round their union.
   */
  part(fn: () => void, mode: "shadow" | "full" | "none" = "shadow"): this {
    if (this.partDepth === 0) this.partMask = new Uint8Array(this.w * this.h);
    this.partDepth++;
    try {
      fn();
    } finally {
      this.partDepth--;
    }
    if (this.partDepth === 0 && this.partMask) {
      const mask = this.partMask;
      this.partMask = null;
      const painted: number[] = [];
      for (let i = 0; i < mask.length; i++) if (mask[i]) painted.push(i);
      this.contour(mask, painted, mode);
    }
    return this;
  }

  // ------------------------------------------------------------ primitives

  /** Ellipse lit as an ellipsoid. */
  ball(
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    mat: Material,
    o: PaintOpts & { flatten?: number } = {},
  ): this {
    const f = 1 - (o.flatten ?? 0);
    return this.fill(
      cx - rx,
      cy - ry,
      cx + rx,
      cy + ry,
      (px, py) => {
        const dx = (px - cx) / rx;
        const dy = (py - cy) / ry;
        const d2 = dx * dx + dy * dy;
        if (d2 > 1) return null;
        const nx = dx * f;
        const ny = dy * f;
        return lit(nx, ny, Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)));
      },
      mat,
      o,
    );
  }

  /** Tapered capsule lit as a cylinder: arms, legs, horns, tentacles. */
  limb(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    r0: number,
    r1: number,
    mat: Material,
    o: PaintOpts = {},
  ): this {
    const vx = x1 - x0;
    const vy = y1 - y0;
    const len2 = vx * vx + vy * vy || 1;
    const rm = Math.max(r0, r1);
    return this.fill(
      Math.min(x0, x1) - rm,
      Math.min(y0, y1) - rm,
      Math.max(x0, x1) + rm,
      Math.max(y0, y1) + rm,
      (px, py) => {
        let u = ((px - x0) * vx + (py - y0) * vy) / len2;
        u = Math.max(0, Math.min(1, u));
        const r = r0 + (r1 - r0) * u;
        const dx = px - (x0 + vx * u);
        const dy = py - (y0 + vy * u);
        const d2 = dx * dx + dy * dy;
        if (d2 > r * r) return null;
        const nx = dx / r;
        const ny = dy / r;
        return lit(nx, ny, Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)));
      },
      mat,
      o,
    );
  }

  /** Polygon; by default each scanline is lit like a cylinder. */
  poly(pts: readonly Pt[], mat: Material, o: PolyOpts = {}): this {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const [x, y] of pts) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
    const shade = o.shade ?? "round";
    const curve = o.curve ?? 1;
    const tilt = o.ny ?? -0.12;
    const spans = new Map<number, number[]>();
    const spanFor = (py: number): number[] => {
      const row = Math.floor(py);
      let xs = spans.get(row);
      if (xs) return xs;
      xs = [];
      for (let i = 0; i < pts.length; i++) {
        const [ax, ay] = pts[i]!;
        const [bx, by] = pts[(i + 1) % pts.length]!;
        if ((ay <= py && by > py) || (by <= py && ay > py)) {
          xs.push(ax + ((py - ay) / (by - ay)) * (bx - ax));
        }
      }
      xs.sort((a, b) => a - b);
      spans.set(row, xs);
      return xs;
    };
    const flatTone = o.tone ?? 2;
    return this.fill(
      minX,
      minY,
      maxX,
      maxY,
      (px, py) => {
        const xs = spanFor(py);
        for (let k = 0; k + 1 < xs.length; k += 2) {
          const a = xs[k]!;
          const b = xs[k + 1]!;
          if (px < a || px > b) continue;
          if (shade === "flat") return 0;
          if (shade === "down") {
            const v = (py - minY) / Math.max(1, maxY - minY);
            return 0.95 - v * 1.25;
          }
          const half = Math.max(0.5, (b - a) / 2);
          const nx = (((px - (a + b) / 2) / half) * curve) / 1.02;
          const nz = Math.sqrt(Math.max(0, 1 - nx * nx - tilt * tilt));
          return lit(nx, tilt, nz);
        }
        return null;
      },
      mat,
      shade === "flat" ? { ...o, tone: flatTone } : o,
    );
  }

  rect(
    x: number,
    y: number,
    w: number,
    h: number,
    mat: Material,
    o: PolyOpts = {},
  ): this {
    return this.poly(
      [
        [x, y],
        [x + w, y],
        [x + w, y + h],
        [x, y + h],
      ],
      mat,
      { shade: "flat", ...o },
    );
  }

  /** Rounded slab lit across its width, with a soft top edge. */
  slab(
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    mat: Material,
    o: PaintOpts & { curve?: number } = {},
  ): this {
    const curve = o.curve ?? 0.85;
    return this.fill(
      x,
      y,
      x + w,
      y + h,
      (px, py) => {
        const qx = Math.max(x + r - px, px - (x + w - r), 0);
        const qy = Math.max(y + r - py, py - (y + h - r), 0);
        if (px < x || px > x + w || py < y || py > y + h) return null;
        if (qx * qx + qy * qy > r * r) return null;
        const nx = ((px - (x + w / 2)) / (w / 2)) * curve;
        const ny = ((py - (y + h / 2)) / (h / 2)) * curve * 0.55;
        return lit(nx, ny, Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)));
      },
      mat,
      o,
    );
  }

  /** One-pixel line (or a square brush of `size`). */
  line(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    mat: Material,
    tone = 2,
    size = 1,
    over?: Material | Material[],
  ): this {
    const overIds = over
      ? new Set((Array.isArray(over) ? over : [over]).map((m) => m.id))
      : null;
    let ax = Math.round(x0);
    let ay = Math.round(y0);
    const bx = Math.round(x1);
    const by = Math.round(y1);
    const dx = Math.abs(bx - ax);
    const dy = -Math.abs(by - ay);
    const sx = ax < bx ? 1 : -1;
    const sy = ay < by ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      for (let oy = 0; oy < size; oy++) {
        for (let ox = 0; ox < size; ox++) {
          const x = ax + ox;
          const y = ay + oy;
          if (!this.inside(x, y)) continue;
          if (overIds && !overIds.has(this.m[y * this.w + x]!)) continue;
          this.px(x, y, mat, tone);
        }
      }
      if (ax === bx && ay === by) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        ax += sx;
      }
      if (e2 <= dx) {
        err += dx;
        ay += sy;
      }
    }
    return this;
  }

  /** Circular arc in degrees (0 = east, clockwise on screen). */
  arc(
    cx: number,
    cy: number,
    r: number,
    a0: number,
    a1: number,
    mat: Material,
    tone = 2,
    ry: number = r,
  ): this {
    const steps = Math.max(8, Math.ceil(Math.abs(a1 - a0) / 4));
    let prev: Pt | null = null;
    for (let s = 0; s <= steps; s++) {
      const a = ((a0 + ((a1 - a0) * s) / steps) * Math.PI) / 180;
      const p: Pt = [cx + Math.cos(a) * r, cy + Math.sin(a) * ry];
      if (prev) this.line(prev[0], prev[1], p[0], p[1], mat, tone);
      prev = p;
    }
    return this;
  }

  /**
   * Hand-placed pixels from rows of characters. Legend values are a material
   * (base tone) or [material, tone]; unknown characters and "." are skipped.
   */
  stamp(
    x: number,
    y: number,
    rows: readonly string[],
    legend: Record<string, Material | readonly [Material, number]>,
    o: { flip?: boolean; over?: Material | Material[] } = {},
  ): this {
    const overIds = o.over
      ? new Set((Array.isArray(o.over) ? o.over : [o.over]).map((m) => m.id))
      : null;
    x = Math.round(x);
    y = Math.round(y);
    rows.forEach((row, ry) => {
      const chars = o.flip ? [...row].reverse() : [...row];
      chars.forEach((ch, rx) => {
        const entry = legend[ch];
        if (!entry) return;
        const [mat, tone] = Array.isArray(entry)
          ? (entry as readonly [Material, number])
          : [entry as Material, 2];
        const px = x + rx;
        const py = y + ry;
        if (!this.inside(px, py)) return;
        if (overIds && !overIds.has(this.m[py * this.w + px]!)) return;
        this.px(px, py, mat, tone);
      });
    });
    return this;
  }

  /** Shift the tone of lit pixels inside a region (cast shadows, glints). */
  shift(
    pred: (x: number, y: number) => boolean,
    delta: number,
    only?: Material | Material[],
  ): this {
    const ids = only
      ? new Set((Array.isArray(only) ? only : [only]).map((m) => m.id))
      : null;
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const i = y * this.w + x;
        const id = this.m[i]!;
        if (id < 0) continue;
        const mat = MATERIALS[id]!;
        if (mat.glow) continue;
        if (ids && !ids.has(id)) continue;
        if (!pred(x, y)) continue;
        const max = mat.shiny ? 4 : 3;
        this.t[i] = Math.max(0, Math.min(max, this.t[i]! + delta));
      }
    }
    return this;
  }

  /** Swap one material for another, keeping the shading underneath. */
  recolor(
    from: Material | Material[],
    to: Material,
    pred: (x: number, y: number) => boolean = () => true,
  ): this {
    const ids = new Set((Array.isArray(from) ? from : [from]).map((m) => m.id));
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const i = y * this.w + x;
        if (ids.has(this.m[i]!) && pred(x, y)) this.m[i] = to.id;
      }
    }
    return this;
  }

  // ---------------------------------------------------------------- passes

  /** Cool rim light on every right-facing silhouette edge. */
  rim(): this {
    const { w, h } = this;
    const hits: number[] = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const id = this.m[i]!;
        if (id < 0 || MATERIALS[id]!.glow) continue;
        if (x + 1 >= w || this.m[i + 1]! < 0) hits.push(i);
      }
    }
    for (const i of hits) {
      this.m[i] = rimOf(MATERIALS[this.m[i]!]!).id;
      this.t[i] = 2;
    }
    return this;
  }

  /**
   * Selective outline: ink below and to the right, the neighbour's own deep
   * shadow above and to the left, where the key light catches the edge.
   */
  outline(): this {
    const { w, h } = this;
    const add: Array<[number, number]> = [];
    const solid = (x: number, y: number): Material | null => {
      if (x < 0 || y < 0 || x >= w || y >= h) return null;
      const id = this.m[y * w + x]!;
      if (id < 0) return null;
      const mat = MATERIALS[id]!;
      return mat.bare ? null : mat;
    };
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (this.m[y * w + x]! >= 0) continue;
        const litSide = solid(x + 1, y) ?? solid(x, y + 1);
        const darkSide = solid(x - 1, y) ?? solid(x, y - 1);
        if (darkSide) {
          add.push([y * w + x, INK_MAT.id]);
        } else if (litSide) {
          const src = litSide.glow ? INK_MAT : flat(litSide.ramp[0]!);
          add.push([y * w + x, src.id]);
        }
      }
    }
    for (const [i, id] of add) {
      this.m[i] = id;
      this.t[i] = 2;
    }
    return this;
  }

  /** Rim light, then outline. Call once when the drawing is complete. */
  finish(o: { rim?: boolean; outline?: boolean } = {}): this {
    if (o.rim !== false) this.rim();
    if (o.outline !== false) this.outline();
    return this;
  }

  // ------------------------------------------------------------- compositing

  /** Copy another sprite onto this one. */
  blit(
    src: Sprite,
    dx = 0,
    dy = 0,
    o: {
      flip?: boolean;
      /** Draw every pixel as this material (a silhouette). */
      as?: Material;
      asTone?: number;
      behind?: boolean;
    } = {},
  ): this {
    for (let y = 0; y < src.h; y++) {
      for (let x = 0; x < src.w; x++) {
        const id = src.m[y * src.w + x]!;
        if (id < 0) continue;
        const tx = dx + (o.flip ? src.w - 1 - x : x);
        const ty = dy + y;
        if (!this.inside(tx, ty)) continue;
        const i = ty * this.w + tx;
        if (o.behind && this.m[i]! >= 0) continue;
        this.m[i] = o.as ? o.as.id : id;
        this.t[i] = o.as ? (o.asTone ?? 2) : src.t[y * src.w + x]!;
      }
    }
    return this;
  }

  clone(): Sprite {
    const s = new Sprite(this.w, this.h);
    s.m.set(this.m);
    s.t.set(this.t);
    for (const [from, to] of this.remap) s.remap.set(from, to);
    return s;
  }

  // ------------------------------------------------------------------ output

  colourAt(x: number, y: number): string | null {
    const id = this.m[y * this.w + x]!;
    if (id < 0) return null;
    const c = MATERIALS[id]!.ramp[this.t[y * this.w + x]!]!;
    return this.remap.get(c) ?? c;
  }

  /**
   * Keep the sprite within a colour budget by folding the rarest colour into
   * its nearest neighbour until it fits. Designs should already be close; this
   * only ever touches a handful of stray pixels.
   */
  budget(max: number): this {
    for (;;) {
      const counts = new Map<string, number>();
      for (let y = 0; y < this.h; y++) {
        for (let x = 0; x < this.w; x++) {
          const c = this.colourAt(x, y);
          if (c) counts.set(c, (counts.get(c) ?? 0) + 1);
        }
      }
      if (counts.size <= max) return this;
      const sorted = [...counts.entries()].sort(
        (a, b) => a[1] - b[1] || a[0].localeCompare(b[0]),
      );
      const [rare] = sorted[0]!;
      const [rr, rg, rb] = hexToRgb(rare);
      let best = "";
      let bestD = Infinity;
      for (const [c] of sorted.slice(1)) {
        const [r, g, b] = hexToRgb(c);
        const d = (r - rr) ** 2 + (g - rg) ** 2 + (b - rb) ** 2;
        if (d < bestD) {
          bestD = d;
          best = c;
        }
      }
      for (const [from, to] of this.remap) {
        if (to === rare) this.remap.set(from, best);
      }
      this.remap.set(rare, best);
    }
  }

  /** Distinct opaque colours in the finished sprite. */
  colours(): Set<string> {
    const set = new Set<string>();
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const c = this.colourAt(x, y);
        if (c) set.add(c);
      }
    }
    return set;
  }

  /** Bounding box of drawn pixels, or null when empty. */
  bounds(): { x0: number; y0: number; x1: number; y1: number } | null {
    let x0 = this.w;
    let y0 = this.h;
    let x1 = -1;
    let y1 = -1;
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.m[y * this.w + x]! < 0) continue;
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
    }
    return x1 < 0 ? null : { x0, y0, x1, y1 };
  }

  toRGBA(): Buffer {
    const out = Buffer.alloc(this.w * this.h * 4);
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const c = this.colourAt(x, y);
        if (!c) continue;
        const [r, g, b] = hexToRgb(c);
        const i = (y * this.w + x) * 4;
        out[i] = r;
        out[i + 1] = g;
        out[i + 2] = b;
        out[i + 3] = 255;
      }
    }
    return out;
  }

  async save(file: string): Promise<void> {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await sharp(this.toRGBA(), {
      raw: { width: this.w, height: this.h, channels: 4 },
    })
      .png({ compressionLevel: 9 })
      .toFile(file);
  }
}
