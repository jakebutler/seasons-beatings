import type { CSSProperties } from "react";
import { resolveSprite } from "@/src/ui/fightersManifest";
import { HEAD_SIZE, HEADS } from "@/src/ui/heads";

/** A fighter's face, cropped from their own idle drawing. Decorative. */
export function Face({ fighterId }: { fighterId: string }) {
  const art = resolveSprite(fighterId, "idle");
  const head = HEADS[fighterId];
  if (!art || !head) return null;
  return (
    <span
      className="face"
      aria-hidden
      style={
        {
          "--head": HEAD_SIZE,
          "--hx": head.x,
          "--hy": head.y,
          "--sheet": art.cell,
          backgroundImage: `url(${art.file})`,
        } as CSSProperties
      }
    />
  );
}
