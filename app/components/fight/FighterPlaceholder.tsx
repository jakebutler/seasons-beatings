import type { FighterPose } from "@/src/ui/types";

type Props = {
  name: string;
  pose: FighterPose;
  facing: "front" | "rear";
  health?: number;
  accent?: "opponent" | "mike";
};

export function FighterPlaceholder({
  name,
  pose,
  facing,
  health,
  accent = "opponent",
}: Props) {
  const border =
    accent === "mike"
      ? "border-cranberry/70"
      : "border-cyan/50";
  return (
    <div
      className={`fighter-box ${border} w-full max-w-[14rem]`}
      data-pose={pose}
      data-facing={facing}
      aria-label={`${name}, ${pose} pose, facing ${facing}`}
    >
      <span className="font-display text-[0.55rem] text-ivory">{name}</span>
      <span className="text-xs uppercase tracking-wide text-steel">
        {facing === "rear" ? "from behind" : "front"} · {pose}
      </span>
      {health != null ? (
        <div className="mt-1 w-full">
          <div className="mb-1 flex justify-between text-[0.65rem] text-snow/70">
            <span>HP</span>
            <span aria-hidden>{Math.round(health)}</span>
          </div>
          <div
            className="bar-track"
            role="progressbar"
            aria-valuenow={Math.round(health)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${name} health`}
          >
            <div
              className="bar-fill bg-evergreen"
              style={{ width: `${Math.max(0, Math.min(100, health))}%` }}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
