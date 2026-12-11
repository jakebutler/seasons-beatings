/**
 * Corner portraits for the two support characters, 40×40 each, drawn at the
 * same pixel density as the fighters so they sit beside the ring unscaled.
 *
 * Coach Orch: a snowy owl in a dispatcher's headset and a quilted teal vest,
 * with the corner of the workflow clipboard under one wing. Steel brow tufts
 * sweep up past the head, the gold eyes look right, into the ring, and the
 * microphone sits at the beak: Coach is the voice of the orchestrator.
 *
 * Ref Scheduler: a striped robot referee whose face is a digital clock. The
 * amber segments read as eyes and a colon, never as digits. He looks left.
 */
import { M } from "./lib/kit";
import { Sprite, flat, material } from "./lib/sprite";

const SIZE = 40;

// ---------------------------------------------------------------- Coach Orch

const TEAL = material("coach-teal", "#2b8f8a");
const TUFT = material("coach-tuft", "#7d8fa8");
const BOARD = material("coach-board", "#5f7390");
const FEATHER = M.snow;
const DISC = M.ivory;
const PAPER = M.ivory;
const HEADSET = M.obsidian;
const IRIS = flat("#f5c66a");
const IRIS_RIM = flat("#b8783f");
const BEAK = material("coach-beak", "#8a5a34");
const NODE = flat("#65dde5");

export function coachPortrait(): Sprite {
  const s = new Sprite(SIZE, SIZE);

  // Quilted vest over the shoulders, running off the bottom of the frame.
  s.slab(3, 30, 34, 14, 6, TEAL);
  s.shift((x, y) => (y === 34 || y === 37) && x > 3 && x < 37, -1, TEAL);
  // Puffed collar.
  s.ball(10.5, 30.5, 4.6, 3, TEAL, { bias: 0.25 });
  s.ball(29.5, 30.5, 4.6, 3, TEAL, { bias: -0.05 });
  // Chest feathers showing where the vest is open, flecked.
  s.poly(
    [
      [14, 29],
      [26, 29],
      [23.5, 40],
      [16.5, 40],
    ],
    FEATHER,
    { curve: 0.7 },
  );
  s.px(18, 33, TUFT, 1).px(22, 34, TUFT, 1).px(20, 36, TUFT, 1).px(18, 38, TUFT, 1).px(22, 38, TUFT, 1);
  s.rect(26, 31, 1, 9, M.gold, { tone: 2, contour: "none" });

  // Head: wide and round, with barred feathers on the crown.
  s.ball(20, 17.5, 13, 12, FEATHER, { bias: 0.3 });
  for (let y = 7; y <= 12; y += 2) {
    for (let x = 10; x <= 30; x++) {
      if (s.matAt(x, y) === FEATHER && (x * 5 + y * 3) % 9 === 0) s.px(x, y, TUFT, 1);
    }
  }

  // Headset: the band over the crown and the cup on the near side.
  s.arc(20, 17.5, 12.5, 205, 335, HEADSET, 1, 12);
  s.arc(20, 18.5, 12.5, 205, 335, HEADSET, 1, 12);

  // Facial discs, then the eyes: gold, looking right.
  s.ball(14.5, 18.5, 6.2, 6.2, DISC, { tone: 2, contour: "shadow" });
  s.ball(25.5, 18.5, 6.2, 6.2, DISC, { tone: 2, contour: "shadow" });
  for (const ex of [14, 25]) {
    s.ball(ex + 0.5, 18.5, 3.7, 3.7, IRIS_RIM);
    s.ball(ex + 0.5, 18.5, 2.8, 2.8, IRIS);
    s.rect(ex + 1, 17, 2, 3, M.eye);
    s.px(ex + 1, 17, M.white);
  }
  // Beak.
  s.poly(
    [
      [18.2, 20.5],
      [21.8, 20.5],
      [20, 25.5],
    ],
    BEAK,
    { shade: "flat", tone: 2 },
  );
  s.px(20, 21, BEAK, 3);

  // Brow tufts: one V from the beak out past the head on each side.
  s.limb(18.5, 14.5, 7.5, 5.5, 2.3, 1, TUFT);
  s.limb(21.5, 14.5, 32.5, 5.5, 2.3, 1, TUFT);

  // Ear cup and the microphone boom round to the beak.
  s.slab(4, 14, 5, 9, 2, HEADSET);
  s.px(6, 17, NODE).px(6, 19, NODE);
  s.line(7, 23, 11, 27, HEADSET, 1).line(11, 27, 15, 27, HEADSET, 1);
  s.rect(15, 26, 3, 2, HEADSET, { tone: 1 });
  s.rect(17, 26, 2, 2, NODE);

  // The corner of the workflow clipboard, lower right.
  s.rect(27, 29, 11, 11, BOARD, { tone: 1, contour: "none" });
  s.rect(28, 30, 9, 10, PAPER, { tone: 3, contour: "none" });
  s.rect(30, 28, 5, 2, BOARD, { tone: 3, contour: "none" });
  // Four steps and the lines between them.
  s.line(30, 33, 34, 33, BOARD, 1).line(34, 33, 34, 37, BOARD, 1).line(34, 37, 30, 37, BOARD, 1);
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
