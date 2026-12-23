"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import {
  ATTRACT_CAST,
  ATTRACT_MIKE_POSES,
  ATTRACT_OPPONENT_POSES,
  attractCycleMs,
  attractSceneAt,
} from "@/src/ui/attractLoop";
import {
  MIKE_ID,
  arenaFor,
  titleArt,
  variantSprite,
  type PoseEntry,
} from "@/src/ui/fightersManifest";
import { usePrefersReducedMotion } from "@/src/ui/useStageCues";
import { PixelSprite } from "./PixelSprite";

const LABEL =
  "Attract loop: Mike Retry, seen from behind, trades punches with a rotation of opponents in the North Pole Runtime.";
const STILL_LABEL =
  "Mike Retry, seen from behind, squares up to S.A.N.T.A. in the North Pole Runtime while the other eleven opponents wait in the dark.";

type Frame = { pose: string; entry: PoseEntry };
type Cast = {
  mike: Frame[];
  opponents: Array<{ id: string; frames: Frame[] }>;
};

/**
 * Every drawing the loop shows, or null if even one is missing: the loop
 * never runs with a hole in it, the key art stands in instead.
 */
function attractCast(): Cast | null {
  const frames = (id: string, poses: readonly string[]): Frame[] | null => {
    const out: Frame[] = [];
    for (const pose of poses) {
      const entry = variantSprite(id, pose);
      if (!entry) return null;
      out.push({ pose, entry });
    }
    return out;
  };
  const mike = frames(MIKE_ID, ATTRACT_MIKE_POSES);
  if (!mike) return null;
  const opponents: Cast["opponents"] = [];
  for (const id of ATTRACT_CAST) {
    const f = frames(id, ATTRACT_OPPONENT_POSES);
    if (!f) return null;
    opponents.push({ id, frames: f });
  }
  return { mike, opponents };
}

const CAST = attractCast();
/** Each opponent in the loop fights at home. Null if any home is not drawn. */
const HOMES = ATTRACT_CAST.map((id) => ({ id, arena: arenaFor(id) }));
const HOMES_DRAWN = HOMES.every((h) => h.arena != null);

function subscribeVisibility(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

function useTabVisible(): boolean {
  return useSyncExternalStore(
    subscribeVisibility,
    () => document.visibilityState !== "hidden",
    () => true,
  );
}

/** The same pixel burst the fight stage uses at the point of contact. */
function Burst({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 21 21" shapeRendering="crispEdges">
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

/** A stack of one fighter's drawings; only the frame that is `on` shows. */
function Frames({ frames, on }: { frames: Frame[]; on: string | null }) {
  return (
    <>
      {frames.map(({ pose, entry }) => (
        // eslint-disable-next-line @next/next/no-img-element -- pixel art needs nearest-neighbour scaling; next/image resamples
        <img
          key={entry.file}
          src={entry.file}
          alt=""
          width={entry.cell}
          height={entry.cell}
          draggable={false}
          decoding="sync"
          className="hero-ring__frame"
          data-on={pose === on ? "true" : undefined}
          style={
            {
              "--cell": entry.cell,
              "--ax": entry.anchor.x,
              "--ay": entry.anchor.y,
            } as CSSProperties
          }
        />
      ))}
    </>
  );
}

/**
 * Title hero: an arcade attract loop in the ring, built from the game's own
 * sprites on the game's own arena at the shared pixel scale.
 *
 * The loop is a fixed programme (src/ui/attractLoop.ts), not a run. It only
 * starts once every sprite in it has decoded, so no frame can flash blank;
 * until then, under reduced motion, and if any sprite is missing or fails,
 * the title key art shows in the same box. It pauses while the tab is hidden
 * or the hero is off screen.
 */
export function HeroStage() {
  const art = titleArt();
  const cast = CAST;
  const reducedMotion = usePrefersReducedMotion();
  const tabVisible = useTabVisible();
  const root = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">(
    "loading",
  );
  const [onScreen, setOnScreen] = useState(true);
  /** Milliseconds into the cycle at which the current beat began. */
  const [clock, setClock] = useState(0);
  /** What is left of the current beat after a pause. */
  const remaining = useRef<number | null>(null);

  const canLoop = Boolean(cast && HOMES_DRAWN);

  // Wait for every drawing (and the arena) to decode before the first beat.
  useEffect(() => {
    const el = root.current;
    if (!el || !canLoop) return;
    let cancelled = false;
    const images = [
      ...el.querySelectorAll<HTMLImageElement>(".hero-ring__world img"),
    ];
    const decode = (img: HTMLImageElement) =>
      typeof img.decode === "function"
        ? img.decode()
        : new Promise<void>((resolve, reject) => {
            if (img.complete) {
              if (img.naturalWidth > 0) resolve();
              else reject(new Error("image failed"));
              return;
            }
            img.addEventListener("load", () => resolve(), { once: true });
            img.addEventListener("error", () => reject(new Error("image failed")), {
              once: true,
            });
          });
    Promise.all(images.map(decode)).then(
      () => {
        if (!cancelled) setStatus("ready");
      },
      () => {
        if (!cancelled) setStatus("failed");
      },
    );
    return () => {
      cancelled = true;
    };
  }, [canLoop]);

  // Off screen, the loop holds its frame.
  useEffect(() => {
    const el = root.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        const last = entries[entries.length - 1];
        if (last) setOnScreen(last.isIntersecting);
      },
      { threshold: 0.2 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const live = canLoop && status === "ready" && !reducedMotion;
  const running = live && tabVisible && onScreen;
  const scene = attractSceneAt(clock);

  // One timer per beat. A pause keeps what was left of the beat, so the
  // loop picks up exactly where it stopped.
  useEffect(() => {
    if (!running) return;
    const now = attractSceneAt(clock);
    const wait = remaining.current ?? now.nextIn;
    const started = performance.now();
    let fired = false;
    const id = window.setTimeout(() => {
      fired = true;
      remaining.current = null;
      setClock((now.startedAt + now.nextIn) % attractCycleMs());
    }, wait);
    return () => {
      window.clearTimeout(id);
      if (!fired) {
        remaining.current = Math.max(0, wait - (performance.now() - started));
      }
    };
  }, [running, clock]);

  if (!canLoop && !art) return null;

  const poster = art ? (
    <div className="hero-ring__poster" data-show={live ? undefined : "true"}>
      <PixelSprite src={art.file} width={art.width} height={art.height} />
    </div>
  ) : null;

  return (
    <div
      className="hero-frame"
      role="img"
      aria-label={live ? LABEL : STILL_LABEL}
      ref={root}
    >
      <div
        className="hero-ring"
        data-live={live ? "true" : "false"}
        data-paused={live && !running ? "true" : undefined}
        data-beat={live ? scene.beat : undefined}
        aria-hidden
      >
        <div className="hero-ring__world">
          {HOMES_DRAWN
            ? HOMES.map(({ id, arena }) =>
                [arena!.back, arena!.ring].map((file) => (
                  // eslint-disable-next-line @next/next/no-img-element -- pixel art needs nearest-neighbour scaling; next/image resamples
                  <img
                    key={file}
                    src={file}
                    alt=""
                    width={arena!.width}
                    height={arena!.height}
                    draggable={false}
                    decoding="sync"
                    className="hero-ring__arena"
                    data-on={id === scene.opponentId ? "true" : undefined}
                  />
                )),
              )
            : null}

          {cast ? (
            <>
              <div
                className="hero-ring__slot hero-ring__slot--opponent"
                data-pose={scene.opponent}
              >
                <span className="hero-ring__shadow" />
                <div className="hero-ring__actor">
                  <div className="hero-ring__bob">
                    {cast.opponents.map((o) => (
                      <Frames
                        key={o.id}
                        frames={o.frames}
                        on={o.id === scene.opponentId ? scene.opponent : null}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div
                className="hero-ring__slot hero-ring__slot--mike"
                data-pose={scene.mike}
              >
                <span className="hero-ring__shadow" />
                <div className="hero-ring__actor">
                  <div className="hero-ring__bob">
                    <Frames frames={cast.mike} on={scene.mike} />
                  </div>
                </div>
              </div>

              <Burst className="hero-ring__burst" />
              <Burst className="hero-ring__spark" />
            </>
          ) : null}
        </div>

        {poster}

        {live ? <p className="hero-ring__demo font-display">Demo</p> : null}
      </div>
    </div>
  );
}
