"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { preload } from "react-dom";
import { ROUND_TABLE } from "@/src/domain/rounds";
import {
  MIKE_ID,
  arenaBackground,
  hasHugFrames,
  hasPose,
  hugFrames,
  resolveSprite,
  spriteFiles,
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
  promptOpen?: boolean;
};

/**
 * The ring. 128 logical pixels tall at `--px`; the arena is cropped from the
 * centre, and both fighters stand on fixed floor lines by their anchors.
 */
export function Stage({ scene, cues, taunt, promptOpen = false }: Props) {
  const arena = arenaBackground();
  const reducedMotion = usePrefersReducedMotion();
  const hug = scene.mode === "hug";
  const finish = scene.finish;
  const finishDetail = finish?.kind === "contained"
    ? "Move thrown out. The fight goes on."
    : finish?.kind === "cleared" ? finish.label : `${scene.opponent.name} · round ${scene.round} cleared`;
  const hugArt = hug && hasHugFrames();
  const impactSeq = cues.impact?.seq;
  const worldRef = useRef<HTMLDivElement>(null);
  // The taunt leaves by a CSS animation that an open prompt holds off. Once
  // it has left it stays gone for the round: a prompt that opens later must
  // not bring an old line back over the ring.
  const [tauntLeftRound, setTauntLeftRound] = useState<number | null>(null);

  // Poses swap in for a few hundred milliseconds, so fetch this round's
  // drawings, the next opponent's, and the hug frames ahead of round 12,
  // before they are needed.
  const nextOpponent = ROUND_TABLE.find((r) => r.n === scene.round + 1);
  for (const file of [
    ...spriteFiles(MIKE_ID),
    ...spriteFiles(scene.opponent.id),
    ...(nextOpponent ? spriteFiles(nextOpponent.opponentId) : []),
    ...(scene.round >= 11 ? hugFrames().map((f) => f.file) : []),
  ]) {
    preload(file, { as: "image" });
  }

  // The walk-on ends the moment a punch lands: when the round's first punch
  // arrives with (or just after) the round change, the opponent is put on
  // its mark at once, so Mike is never seen punching at an empty corner.
  // Once ended for an opponent it stays ended, so it cannot replay.
  const opponentHit = scene.opponent.pose === "hit";
  const [entrance, setEntrance] = useState({
    id: scene.opponent.id,
    walk: !opponentHit,
  });
  let walkOn = entrance.walk;
  if (entrance.id !== scene.opponent.id) {
    walkOn = !opponentHit;
    setEntrance({ id: scene.opponent.id, walk: walkOn });
  } else if (entrance.walk && opponentHit) {
    walkOn = false;
    setEntrance({ id: entrance.id, walk: false });
  }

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
      tabIndex={-1}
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
              data-entrance={walkOn ? "walk" : "skip"}
              style={{ "--shadow-w": 58 } as CSSProperties}
            >
              <span className="stage__shadow" aria-hidden />
              <div
                className="stage__actor"
                key={
                  scene.opponent.pose === "defeated"
                    ? `defeated-${scene.round}`
                    : `${scene.opponent.pose}-${scene.opponent.variant ?? ""}-${impactSeq ?? 0}`
                }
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

      {taunt && !hug && !finish && tauntLeftRound !== scene.round ? (
        <p
          className="stage__taunt"
          key={scene.round}
          aria-live="polite"
          data-prompt={promptOpen}
          onAnimationEnd={(e) => {
            if (e.animationName === "bubble-leave") {
              setTauntLeftRound(scene.round);
            }
          }}
          style={
            {
              "--taunt-duration": `${Math.max(4, taunt.length / 12)}s`,
            } as CSSProperties
          }
        >
          <span className="sr-only">{scene.opponent.name}: </span>“{taunt}”
        </p>
      ) : null}

      {/* One persistent live region, so a label that mounts is still announced. */}
      <p className="sr-only" role="status">
        {finish
          ? `${scene.opponent.name}: round ${scene.round} ${finish.kind === "contained" ? "contained" : "cleared"}. ${finish.kind === "ko" ? finish.label : finishDetail}${finish.kind === "cleared" ? "." : ""}`
          : cues.retry && !hug
            ? `Retry: attempt ${cues.retry.attempt}${cues.retry.failed ? " failed" : ""}${cues.retry.step ? `, step ${cues.retry.step}` : ""}.`
            : ""}
      </p>

      {cues.retry && !hug && !finish ? (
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

      {finish ? (
        <p className="stage__finish" data-kind={finish.kind} aria-hidden key={scene.round}>
          {finish.kind === "cleared" ? "Cleared" : finish.label}
          <small>{finishDetail}</small>
        </p>
      ) : null}
    </div>
  );
}
