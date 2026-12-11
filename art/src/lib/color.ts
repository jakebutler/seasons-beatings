/** Colour helpers and the shared Holiday Industrial Arcade palette. */

export type RGB = readonly [number, number, number];

export function hexToRgb(hex: string): RGB {
  const h = hex.replace("#", "");
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const c = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`;
}

/** Linear mix in sRGB space; t = 0 gives a, t = 1 gives b. */
export function mix(a: string, b: string, t: number): string {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  return rgbToHex(
    ar + (br - ar) * t,
    ag + (bg - ag) * t,
    ab + (bb - ab) * t,
  );
}

/** ART_DIRECTION.md palette. */
export const PAL = {
  midnight: "#111827",
  slate: "#25344a",
  steel: "#4b627d",
  snow: "#dceaf2",
  cranberry: "#b93646",
  evergreen: "#246b56",
  gold: "#f5c66a",
  ivory: "#f5e6cb",
  cyan: "#65dde5",
  success: "#a9ed72",
  retry: "#f2a94b",
  failure: "#f16b85",
} as const;

/** Shadows fall toward navy; lights rise toward a warm ivory key. */
export const SHADOW_DEEP = "#0d1029";
export const SHADOW_NAVY = "#1b2250";
export const KEY_WARM = "#ffe3ae";
export const KEY_HOT = "#fff6e0";
/** Cool winter-blue rim from the right. */
export const RIM_COOL = "#a8e4fb";
/** Outline ink: a touch darker and bluer than midnight. */
export const INK = "#0b0e1f";

/**
 * Five-tone ramp from one base colour:
 * [deep shadow, shadow, base, light, highlight].
 */
export function ramp(
  base: string,
  o: { deep?: number; shadow?: number; light?: number; hot?: number } = {},
): string[] {
  return [
    mix(base, SHADOW_DEEP, o.deep ?? 0.64),
    mix(base, SHADOW_NAVY, o.shadow ?? 0.36),
    base,
    mix(base, KEY_WARM, o.light ?? 0.36),
    mix(base, KEY_HOT, o.hot ?? 0.7),
  ];
}
