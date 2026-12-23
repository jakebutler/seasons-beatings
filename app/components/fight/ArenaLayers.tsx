import type { CSSProperties } from "react";
import {
  arenaBackground,
  arenaFor,
  crowdSheet,
} from "@/src/ui/fightersManifest";

/** What drifts through the air in each opponent's arena. Decorative. */
const AIR: Record<string, "snow" | "embers" | "bubbles" | "motes"> = {
  "cole-hardstop": "embers",
  "don-delegato": "snow",
  "flurry-the-listener": "snow",
  "mutex-twins": "snow",
  "mash-kraken": "bubbles",
  "batch-cassidy": "embers",
};

/**
 * An opponent's arena: the place, the crowd inside it, then the ring. Falls
 * back to the single-image arena, and to a bare floor when nothing is drawn.
 */
export function ArenaLayers({
  opponentId,
  cheer = false,
}: {
  opponentId: string;
  /** The crowd is on its feet: a punch just landed or the round just ended. */
  cheer?: boolean;
}) {
  const layers = arenaFor(opponentId);
  const crowd = crowdSheet();
  const single = arenaBackground();

  if (!layers) {
    return single ? (
      <div
        className="stage__arena"
        style={
          {
            backgroundImage: `url(${single.file})`,
            "--arena-w": single.width,
            "--arena-h": single.height,
          } as CSSProperties
        }
      />
    ) : (
      <div className="stage__arena stage__arena--bare" />
    );
  }

  const size = { "--arena-w": layers.width, "--arena-h": layers.height };
  return (
    <>
      <div
        className="stage__arena"
        style={{ ...size, backgroundImage: `url(${layers.back})` } as CSSProperties}
      />
      {crowd ? (
        <div
          className="stage__crowd"
          data-cheer={cheer ? "true" : undefined}
          style={
            {
              ...size,
              "--crowd-h": crowd.height,
              "--crowd-frames": crowd.frames,
              backgroundImage: `url(${crowd.file})`,
            } as CSSProperties
          }
        />
      ) : null}
      <div
        className="stage__arena"
        style={{ ...size, backgroundImage: `url(${layers.ring})` } as CSSProperties}
      />
      <div className="stage__air" data-air={AIR[opponentId] ?? "motes"} />
      <div className="stage__light" />
    </>
  );
}
