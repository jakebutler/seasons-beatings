"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ROUND_TABLE } from "@/src/domain/rounds";
import {
  MIKE_ID,
  arenaFor,
  hasHugFrames,
  hasPose,
  hugFrames,
  resolveSprite,
  spriteFiles,
  variantSprite,
} from "@/src/ui/fightersManifest";
import type { StageCues } from "@/src/ui/stageDirector";
import type { StageScene } from "@/src/ui/stageScene";
import { primitiveLabel } from "@/src/ui/evidenceCopy";
import { lessonFor } from "@/src/ui/lessons";
import { usePrefersReducedMotion } from "@/src/ui/useStageCues";
import { ArenaLayers } from "./ArenaLayers";
import { FighterSprite } from "./FighterSprite";
import { HugCinematic } from "./HugCinematic";

/** Where each spark flies, in sprite pixels from the point of contact. */
const SPARKS = [
  [-22, -10], [-14, -20], [2, -25], [16, -17], [23, -4], [17, 11], [-3, 17], [-19, 8],
] as const;

/** A pixel starburst and its sparks at the point of contact. Decorative. */
function ImpactBurst() {
  return (
    <div className="stage__contact" aria-hidden>
      <svg className="stage__burst" viewBox="0 0 33 33" shapeRendering="crispEdges">
        <polygon
          fill="#e2622e"
          points="16,0 19,10 28,4 23,13 33,16 23,20 28,29 19,23 16,33 13,23 4,29 9,20 0,16 9,13 4,4 13,10"
        />
        <polygon
          fill="#f5c66a"
          points="16,4 19,11 25,8 21,14 28,16 21,19 25,25 19,22 16,28 13,22 7,25 11,19 4,16 11,14 7,8 13,11"
        />
        <polygon fill="#fff6e0" points="16,9 20,13 24,16 20,20 16,24 12,20 8,16 12,13" />
      </svg>
      {SPARKS.map(([x, y], i) => (
        <i key={i} style={{ "--sx": x, "--sy": y } as CSSProperties} />
      ))}
    </div>
  );
}

/** Paper from the rafters when a round is won. Decorative. */
function Confetti() {
  return (
    <div className="stage__confetti" aria-hidden>
      {Array.from({ length: 34 }, (_, i) => (
        <i
          key={i}
          style={
            {
              left: `${(i * 37 + 11) % 100}%`,
              "--fall": `${1300 + ((i * 173) % 900)}ms`,
              "--wait": `${(i * 97) % 700}ms`,
              "--sway": (i % 2 ? 1 : -1) * (4 + (i % 5) * 2),
            } as CSSProperties
          }
        />
      ))}
    </div>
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

/** "r1-a1-follow-through" is the stored step id; the ring shows its name. */
function stepName(step: string): string {
  return step.replace(/^r\d+-a\d+-/, "");
}

/** Pixel hearts rising from the last scene. Decorative. */
function Hearts() {
  return (
    <div className="stage__hearts" aria-hidden>
      {Array.from({ length: 9 }, (_, i) => (
        <svg
          key={i}
          viewBox="0 0 7 6"
          shapeRendering="crispEdges"
          style={
            {
              left: `calc(50% + ${((i * 29) % 90) - 45}px * var(--px))`,
              "--rise": `${2600 + ((i * 531) % 1500)}ms`,
              "--wait": `${(i * 620) % 3600}ms`,
            } as CSSProperties
          }
        >
          <path
            fill="currentColor"
            d="M1 0h2v1h1v-1h2v1h1v2h-1v1h-1v1h-1v1h-1v-1h-1v-1h-1v-1h-1v-2h1z"
          />
        </svg>
      ))}
    </div>
  );
}

function arenaFiles(opponentId: string | undefined): string[] {
  const layers = opponentId ? arenaFor(opponentId) : null;
  return layers ? [layers.back, layers.ring] : [];
}

/**
 * Every drawing this round and the next can put on the stage: both fighters'
 * poses, the next opponent and their arena, and the last scene from round 11.
 */
export function stageFiles(round: number, opponentId: string): string[] {
  const next = ROUND_TABLE.find((r) => r.n === round + 1)?.opponentId;
  return [
    ...spriteFiles(MIKE_ID),
    ...spriteFiles(opponentId),
    ...(next ? spriteFiles(next) : []),
    ...arenaFiles(next),
    ...(round >= 11 ? hugFrames().map((f) => f.file) : []),
  ];
}

type Props = {
  scene: StageScene;
  cues: StageCues;
  /** The opponent's taunt, when it should be on screen. */
  taunt: string | null;
  promptOpen?: boolean;
  /** The player is on the workflow's clock: the round card must not get in the way. */
  hurry?: boolean;
};

/**
 * The ring. 128 logical pixels tall at `--px`; the arena is cropped from the
 * centre, and both fighters stand on fixed floor lines by their anchors.
 */
export function Stage({
  scene,
  cues,
  taunt,
  promptOpen = false,
  hurry = false,
}: Props) {
  const reducedMotion = usePrefersReducedMotion();
  const hug = scene.mode === "hug";
  const finish = scene.finish;
  const finishDetail = finish?.kind === "contained"
    ? "Move thrown out. The fight goes on."
    : finish?.kind === "cleared" ? finish.label : `${scene.opponent.name} · round ${scene.round} cleared`;
  const hugArt = hug && hasHugFrames();
  const impactSeq = cues.impact?.seq;
  const intro = !hug && !finish && cues.intro?.round === scene.round ? cues.intro : null;
  const lesson = intro ? lessonFor(intro.round) : null;
  const worldRef = useRef<HTMLDivElement>(null);
  // The taunt leaves by a CSS animation that an open prompt holds off. Once
  // it has left it stays gone for the round: a prompt that opens later must
  // not bring an old line back over the ring.
  const [tauntLeftRound, setTauntLeftRound] = useState<number | null>(null);

  // Poses swap in for a few hundred milliseconds, so their drawings are
  // fetched and held before they are needed. Plain image objects, because a
  // <link rel="preload"> that waits minutes for its round fills the console
  // with warnings.
  const held = useRef(new Map<string, HTMLImageElement>());
  const { round } = scene;
  const opponentId = scene.opponent.id;
  useEffect(() => {
    for (const file of stageFiles(round, opponentId)) {
      if (held.current.has(file)) continue;
      const image = new Image();
      image.src = file;
      held.current.set(file, image);
    }
  }, [round, opponentId]);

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
        <ArenaLayers
          opponentId={scene.opponent.id}
          cheer={impactSeq != null || finish != null || hug}
        />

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
          <Hearts />
          {cues.hugFresh ? <Confetti /> : null}
          <p className="hug__caption" role="status">
            <b>Hug!</b>
            <span>Ultimate move delivered.</span>
          </p>
        </>
      ) : null}

      {cues.mikeHit && !hug ? (
        <div className="stage__hurt" key={cues.mikeHit.seq} aria-hidden />
      ) : null}

      {finish && finish.kind !== "contained" ? <Confetti /> : null}

      {intro && lesson ? (
        <div
          className="stage__intro"
          key={`intro-${intro.seq}`}
          data-hurry={hurry ? "true" : undefined}
          data-testid="round-card"
        >
          <p className="stage__intro-round">
            Round {intro.round} · {primitiveLabel(intro.round)}
          </p>
          <p className="stage__intro-name">{scene.opponent.name}</p>
          <p className="stage__intro-door">
            <b>Door {intro.round}</b> “{lesson.door}”
          </p>
        </div>
      ) : null}

      {taunt && !hug && !finish && !intro && tauntLeftRound !== scene.round ? (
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
          {cues.retry.step ? <small>{stepName(cues.retry.step)}</small> : null}
        </p>
      ) : null}

      {finish ? (
        <p className="stage__finish" data-kind={finish.kind} aria-hidden key={scene.round}>
          {finish.kind === "cleared" ? "Cleared" : finish.label}
          <small>
            <span>{finishDetail}</span>
          </small>
        </p>
      ) : null}
    </div>
  );
}
