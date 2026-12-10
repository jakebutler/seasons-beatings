"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import {
  MIKE_ID,
  arenaBackground,
  hasHugFrames,
  hasPose,
  resolveSprite,
  variantSprite,
} from "@/src/ui/fightersManifest";
import type { StageCues } from "@/src/ui/stageDirector";
import type { StageScene } from "@/src/ui/stageScene";
import { usePrefersReducedMotion } from "@/src/ui/useStageCues";
import { FighterSprite } from "./FighterSprite";
import { HugCinematic } from "./HugCinematic";

/** A pixel burst at the point of contact. Decorative. */
function ImpactBurst() {
  return (
    <svg
      className="stage__burst"
      viewBox="0 0 21 21"
      shapeRendering="crispEdges"
      aria-hidden
    >
      <g fill="#f5c66a">
        <rect x="9" y="0" width="3" height="21" />
        <rect x="0" y="9" width="21" height="3" />
        <rect x="3" y="3" width="3" height="3" />
        <rect x="15" y="3" width="3" height="3" />
        <rect x="3" y="15" width="3" height="3" />
        <rect x="15" y="15" width="3" height="3" />
      </g>
      <g fill="#fff6e0">
        <rect x="6" y="6" width="9" height="9" />
        <rect x="9" y="3" width="3" height="15" />
        <rect x="3" y="9" width="15" height="3" />
      </g>
      <rect x="9" y="9" width="3" height="3" fill="#ffffff" />
    </svg>
  );
}

/** The retry mark from Mike's gloves: a circular arrow. */
function RetryArrow() {
  return (
    <svg viewBox="0 0 9 9" shapeRendering="crispEdges" aria-hidden>
      <g fill="currentColor">
        <rect x="2" y="0" width="4" height="1" />
        <rect x="1" y="1" width="1" height="1" />
        <rect x="6" y="1" width="1" height="1" />
        <rect x="0" y="2" width="1" height="4" />
        <rect x="7" y="2" width="1" height="1" />
        <rect x="5" y="3" width="4" height="1" />
        <rect x="6" y="4" width="2" height="1" />
        <rect x="7" y="5" width="1" height="1" />
        <rect x="1" y="6" width="1" height="1" />
        <rect x="2" y="7" width="4" height="1" />
        <rect x="6" y="6" width="1" height="1" />
      </g>
    </svg>
  );
}

type Props = {
  scene: StageScene;
  cues: StageCues;
  /** The opponent's taunt, when it should be on screen. */
  taunt: string | null;
};

/**
 * The ring. 128 logical pixels tall at `--px`; the arena is cropped from the
 * centre, and both fighters stand on fixed floor lines by their anchors.
 */
export function Stage({ scene, cues, taunt }: Props) {
  const arena = arenaBackground();
  const reducedMotion = usePrefersReducedMotion();
  const hug = scene.mode === "hug";
  const hugArt = hug && hasHugFrames();
  const impactSeq = cues.impact?.seq;
  const worldRef = useRef<HTMLDivElement>(null);

  // Restart the stage shake for every impact without remounting the fighters.
  useEffect(() => {
    const el = worldRef.current;
    if (!el) return;
    el.removeAttribute("data-shake");
    if (impactSeq == null) return;
    void el.offsetWidth;
    el.setAttribute("data-shake", "");
  }, [impactSeq]);
  // "pose": drawn for this pose. "fallback": another pose stands in.
  // "none": no sprite at all, the labelled card is showing.
  const opponentArt = !resolveSprite(scene.opponent.id, scene.opponent.pose)
    ? "none"
    : hasPose(scene.opponent.id, scene.opponent.pose) ||
        variantSprite(scene.opponent.id, scene.opponent.variant)
      ? "pose"
      : "fallback";

  return (
    <div
      className="stage"
      data-mode={scene.mode}
      data-testid={hug ? "hug-stage" : "stage"}
    >
      <div className="stage__world" ref={worldRef}>
        {arena ? (
          <div
            className="stage__arena"
            style={
              {
                backgroundImage: `url(${arena.file})`,
                "--arena-w": arena.width,
                "--arena-h": arena.height,
              } as CSSProperties
            }
          />
        ) : (
          <div className="stage__arena stage__arena--bare" />
        )}

        {hugArt ? (
          <HugCinematic fresh={cues.hugFresh} reducedMotion={reducedMotion} />
        ) : (
          <>
            <div
              className="stage__slot stage__slot--opponent"
              key={scene.opponent.id}
              data-pose={scene.opponent.pose}
              style={{ "--shadow-w": 58 } as CSSProperties}
            >
              <span className="stage__shadow" aria-hidden />
              <div
                className="stage__actor"
                key={`${scene.opponent.pose}-${scene.opponent.variant ?? ""}-${impactSeq ?? cues.cleared?.seq ?? 0}`}
                data-art={opponentArt}
              >
                <div className="stage__bob">
                  <FighterSprite
                    fighterId={scene.opponent.id}
                    name={scene.opponent.name}
                    pose={scene.opponent.pose}
                    variant={scene.opponent.variant}
                    facing="front"
                  />
                </div>
              </div>
              {impactSeq != null ? <ImpactBurst key={impactSeq} /> : null}
            </div>

            <div
              className="stage__slot stage__slot--mike"
              data-pose={scene.mike}
              style={{ "--shadow-w": 42 } as CSSProperties}
            >
              <span className="stage__shadow" aria-hidden />
              <div
                className="stage__actor"
                key={`${scene.mike}-${impactSeq ?? cues.mikeHit?.seq ?? 0}`}
              >
                <div className="stage__bob">
                  <FighterSprite
                    fighterId={MIKE_ID}
                    name="Mike Retry"
                    pose={scene.mike}
                    facing="rear"
                    accent="mike"
                  />
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {hug ? (
        <>
          <div className="stage__gold" aria-hidden />
          <div className="snow-layer snow-layer--far" aria-hidden />
          <div className="snow-layer" aria-hidden />
          <p className="hug__caption" role="status">
            <b>Hug</b>
            <span>Ultimate move delivered.</span>
          </p>
        </>
      ) : null}

      {taunt && !hug && !scene.ko ? (
        <p className="stage__taunt" key={scene.round} aria-live="polite">
          <span className="sr-only">{scene.opponent.name}: </span>“{taunt}”
        </p>
      ) : null}

      {/* One persistent live region, so a label that mounts is still announced. */}
      <p className="sr-only" role="status">
        {scene.ko
          ? `${scene.opponent.name}: round ${scene.round} cleared.`
          : cues.retry && !hug
            ? `Retry: attempt ${cues.retry.attempt}${cues.retry.failed ? " failed" : ""}${cues.retry.step ? `, step ${cues.retry.step}` : ""}.`
            : ""}
      </p>

      {cues.retry && !hug && !scene.ko ? (
        <p className="stage__retry" key={cues.retry.seq} aria-hidden>
          <RetryArrow />
          <b>RETRY</b>
          <span>
            attempt {cues.retry.attempt}
            {cues.retry.failed ? " failed" : ""}
          </span>
          {cues.retry.step ? <small>{cues.retry.step}</small> : null}
        </p>
      ) : null}

      {scene.ko ? (
        <p
          className="stage__ko"
          aria-hidden
          data-landed={scene.koLanded ? "true" : "false"}
          key={cues.cleared?.seq ?? "ko"}
        >
          {scene.koLanded ? "K.O." : "Cleared"}
          <small>
            {scene.opponent.name} · round {scene.round}
            {scene.koLanded ? " cleared" : ""}
          </small>
        </p>
      ) : null}
    </div>
  );
}
