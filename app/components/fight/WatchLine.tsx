import { primitiveLabel } from "@/src/ui/evidenceCopy";
import { lessonFor } from "@/src/ui/lessons";

type Props = {
  round: number;
  /** "live": the workflow is running. "stored": a replay of stored events. */
  source: "live" | "stored";
  note?: string;
};

/**
 * Shown under the ring while there is nothing to press: what this round is
 * demonstrating and what to look at. Static lesson copy, not a measurement.
 */
export function WatchLine({ round, source, note }: Props) {
  const lesson = lessonFor(round);
  return (
    <div className="watch-line" aria-live="polite">
      <p className="watch-line__status">
        <span
          className={`led ${source === "live" ? "led-live" : "led-on"}`}
          aria-hidden
        />
        {source === "live" ? "Watching the workflow" : "Watching stored events"}
        {lesson ? ` · ${primitiveLabel(round)}` : "…"}
        {note ? ` ${note}` : ""}
      </p>
      {lesson ? (
        <p className="watch-line__text">
          <b>Watch for</b> {lesson.watchFor}
        </p>
      ) : null}
    </div>
  );
}
