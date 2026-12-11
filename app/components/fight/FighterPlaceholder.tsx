import type { FighterPose } from "@/src/ui/types";

type Props = {
  name: string;
  pose: FighterPose;
  facing: "front" | "rear";
  accent?: "opponent" | "mike";
};

/**
 * Stand-in for a fighter with no art: a labelled silhouette card that sits
 * on the same floor line as the sprites. The fight is fully playable with it.
 */
export function FighterPlaceholder({
  name,
  pose,
  facing,
  accent = "opponent",
}: Props) {
  return (
    <div
      className="fighter-box"
      data-pose={pose}
      data-facing={facing}
      data-accent={accent}
      role="img"
      aria-label={`${name}, ${pose} pose, facing ${facing}`}
    >
      <span className="fighter-box__figure" aria-hidden />
      <span className="fighter-box__name">{name}</span>
      <span className="fighter-box__pose">
        {facing === "rear" ? "from behind" : "front"} · {pose}
      </span>
    </div>
  );
}
