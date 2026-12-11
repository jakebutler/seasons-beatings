/**
 * Corner portraits for the two support characters, 40×40 each, drawn at the
 * same pixel density as the fighters so they sit beside the ring unscaled.
 *
 * Coach Orch: an elderly trainer with a grey moustache, a flat cap, a teal
 * tracksuit and the corner of his workflow clipboard. He looks right, into
 * the ring.
 *
 * Ref Scheduler: a striped robot referee whose face is a digital clock. The
 * amber segments read as eyes and a colon, never as digits. He looks left.
 */
import { M } from "./lib/kit";
import { Sprite, flat, material } from "./lib/sprite";

const SIZE = 40;

// ---------------------------------------------------------------- Coach Orch

const TEAL = material("coach-teal", "#2b8f8a");
const GREY = material("coach-grey", "#b9c3cf");
const CAP = material("coach-cap", "#5f7390");
const TOWEL = M.ivory;
const NODE = flat("#65dde5");

export function coachPortrait(): Sprite {
  const s = new Sprite(SIZE, SIZE);

  // Tracksuit shoulders, running off the bottom of the frame.
  s.slab(2, 29, 35, 15, 6, TEAL);
  // A snow chest stripe and the zip.
  s.rect(3, 35, 33, 2, M.snow, { over: TEAL });
  s.rect(20, 31, 1, 9, M.gold, { tone: 2, contour: "none" });
  // Collar, turned up.
  s.poly(
    [
      [11, 27],
      [20, 32],
      [19, 35],
      [9, 31],
    ],
    TEAL,
    { bias: 0.3 },
  );
  s.poly(
    [
      [30, 27],
      [21, 32],
      [22, 35],
      [32, 31],
    ],
    TEAL,
    { bias: -0.05 },
  );

  // Towel round the neck: one end over each shoulder.
  s.part(() => {
    s.ball(8, 29.5, 3.6, 2.6, TOWEL);
    s.limb(6, 30, 5, 36, 2.6, 2.8, TOWEL);
  });
  s.ball(32.5, 29.5, 3.4, 2.4, TOWEL);

  // Head, turned a little to the right: the near ear shows on the left.
  s.ball(11, 19, 2.4, 3, M.skin);
  s.ball(21, 18, 10, 10, M.skin);
  // Grey side hair under the cap.
  s.ball(11.5, 14.5, 2.6, 3, GREY);
  s.ball(30.5, 15, 1.8, 2.6, GREY);

  // Flat cap with a short peak pointing right.
  s.part(() => {
    s.ball(20.5, 8.5, 11, 4.8, CAP);
    s.limb(24, 11, 34, 12.5, 2.4, 1.6, CAP);
  });

  // Bushy brows over kind, determined eyes.
  s.stamp(15, 15, [".###", "####"], { "#": [GREY, 3] });
  s.stamp(24, 15, ["###.", "####"], { "#": [GREY, 3] });
  s.px(15, 16, GREY, 1).px(27, 16, GREY, 1);
  s.rect(17, 18, 2, 2, M.eye).px(17, 18, M.white);
  s.rect(25, 18, 2, 2, M.eye).px(25, 18, M.white);
  // Nose.
  s.ball(22, 21, 1.9, 1.9, M.skin, { bias: 0.35, contour: "none" });
  s.px(23, 22, M.skin, 1);
  // The moustache.
  s.part(() => {
    s.ball(18, 24.4, 4.4, 2.3, GREY);
    s.ball(26, 24.4, 4.4, 2.3, GREY);
  });
  s.px(22, 24, GREY, 1).px(22, 25, GREY, 1);

  // The corner of the workflow clipboard, lower right.
  s.rect(27, 29, 11, 11, CAP, { tone: 1, contour: "none" });
  s.rect(28, 30, 9, 10, TOWEL, { tone: 3, contour: "none" });
  s.rect(30, 28, 5, 2, CAP, { tone: 3, contour: "none" });
  // Four steps and the lines between them.
  s.line(30, 33, 34, 33, CAP, 1).line(34, 33, 34, 37, CAP, 1).line(34, 37, 30, 37, CAP, 1);
  s.rect(29, 32, 2, 2, NODE, { contour: "none" });
  s.rect(34, 32, 2, 2, NODE, { contour: "none" });
  s.rect(33, 37, 2, 2, NODE, { contour: "none" });
  s.rect(29, 37, 2, 2, NODE, { contour: "none" });

  return s.finish();
}

// ------------------------------------------------------------- Ref Scheduler

const SHELL = material("ref-shell", "#cfdbe6", { shiny: true });
const STRIPE = material("ref-stripe", "#27324d");
const SHIRT = M.snow;
const SCREEN = M.obsidian;
const AMBER = flat("#f2a94b");
const AMBER_HOT = flat("#ffe3ae");
const AMBER_MAT = material("ref-amber", "#f2a94b", { shiny: true });

export function refPortrait(): Sprite {
  const s = new Sprite(SIZE, SIZE);

  // Striped shirt: snow with midnight stripes that keep the cloth's shading.
  s.slab(3, 29, 34, 15, 6, SHIRT);
  s.recolor(SHIRT, STRIPE, (x) => Math.floor((x + 1) / 3) % 2 === 0);
  // Collar band.
  s.poly(
    [
      [13, 28],
      [27, 28],
      [23, 31],
      [17, 31],
    ],
    STRIPE,
    { shade: "flat", tone: 0 },
  );
  // Amber shoulder tabs.
  s.rect(5, 31, 5, 2, AMBER_MAT, { tone: 2 });
  s.rect(30, 31, 5, 2, AMBER_MAT, { tone: 2 });

  // Neck joint.
  s.rect(16, 24, 8, 5, SCREEN, { tone: 1 });
  s.rect(16, 26, 8, 1, SCREEN, { tone: 3 });

  // Head: a clock housing, turned a little to the left.
  s.ball(31.5, 15, 2.4, 3.4, AMBER_MAT);
  s.slab(6, 5, 25, 20, 5, SHELL);
  // Screen.
  s.slab(8, 8, 20, 12, 2, SCREEN, { tone: 0 });
  s.rect(9, 9, 18, 1, SCREEN, { tone: 2 });
  // Segments: two level eyes and a colon between them.
  s.rect(10, 12, 5, 2, AMBER);
  s.rect(20, 12, 5, 2, AMBER);
  s.px(10, 12, AMBER_HOT).px(20, 12, AMBER_HOT);
  s.rect(17, 11, 1, 1, AMBER).rect(17, 14, 1, 1, AMBER);
  // A flat segment mouth: all business.
  s.rect(13, 17, 9, 1, AMBER);
  // Speaker slots under the screen.
  for (let i = 0; i < 4; i++) s.rect(12 + i * 3, 22, 2, 1, SHELL, { tone: 0 });
  // Beacon on top.
  s.rect(17, 3, 3, 2, SCREEN, { tone: 1 });
  s.ball(18.5, 3.4, 2, 1.4, AMBER_MAT);

  // Whistle on a cord.
  s.line(15, 31, 19, 35, AMBER).line(25, 31, 21, 35, AMBER);
  s.ball(19.5, 37, 2.6, 2.2, M.gold);
  s.rect(21, 35, 4, 2, M.gold, { tone: 3 });
  s.px(19, 37, SCREEN, 0);

  return s.finish();
}
