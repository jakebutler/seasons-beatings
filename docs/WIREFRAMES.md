# Wireframes and UI rules

## Routes

| Route | Screen | Priority |
|---|---|---|
| `/` | Title | P0 |
| `/punch/[token]` | Fight, then receipt | P0 |
| `/replay/[token]` | Replay of a completed run (1×/2× stored feed; labelled with date) | P1 |
| `/lab` | One round at a time | P1 |

## Screens

```text
TITLE
  Season's Beatings
  Inngest's Most Difficult Holiday Punch
  [ THROW THE PUNCH ]
  [ Watch it throw itself ]   [ Continue ]
  "Independent hackathon entry, not an official Inngest product."

  at capacity:  The North Pole is at capacity.  [ Watch a real run ]

FIGHT   desktop: arena ~60% | runtime ~40% (lg+).   mobile (< lg ≈1024px): arena on top, runtime in a drawer below (M2a; originally ~768).
  +----------------------------------------+---------------------------------+
  | Mike spirit [=====]   Round 7 of 12    | [1][2][3][4][5][6][7][8]...[12] |
  |                Turbo Dasher [====  ]   |  doors: cleared / current / shut|
  |                                        |---------------------------------|
  |            [ opponent ]                | throttled-jab                   |
  |                                        | throttle: { limit: 1,           |
  |         [ Mike, from behind ]          |   period: "1s", key: campaign } |
  | Coach: "Kid, watch your throughput."   | steps: land  x4  (1 attempt ea.)|
  |----------------------------------------|---------------------------------|
  | round presentation (feed/jobs driven)  | feed                            |
  |   queue strip / pace ticks / countdown | 12:01:07 input accepted  jab #5 |
  |----------------------------------------| 12:01:07 run started     01JF.. |
  | control area, one of:                  | ...                             |
  |   (watching) / prompts / mash / alarm  |                                 |
  +----------------------------------------+---------------------------------+

  On the receipt screen the runtime panel shows a campaign summary (evidence
  status per primitive) plus steps from the last round that had step events.

RECEIPT   replaces the control area and expands after the hug
  One punch, delivered as a hug.
  12 of 12 primitives observed.   Damage dealt by the final move: 0.
   1  Durable steps    wind-up ran once across 2 attempts          run 01JF..
   2  Fail fast        1 attempt, 3 retries configured             run 01JF..
   ...
  Your coach's pep talk: warm.    Did you love the hug?  [ Aww ]  [ Bah humbug ]
  Players so far: warm 12 of 17 loved it, classic 6 of 15.
  [ Share this run ]   [ Throw another ]   [ View the code ]
```

## Rules

- The control area renders whatever `view.control` says and nothing else. Buttons are never enabled by a local timer deciding an outcome; `enabledAt` and `closesAt` come from the server.
- The browser shows anticipation at once (a wind-up pose, a tap counter ticking) and shows impact only when the committed event arrives in the feed.
- Every line in the runtime panel maps to a stored runtime event. Function configs are imported from `src/inngest/config.ts`.
- Timings are labelled "observed by the app". Run IDs are shown shortened, with the full ID on hover or tap.
- On refresh, the screen rehydrates to the current state. Events that arrived before the page loaded are shown in the feed but not animated.
- Each input gets a UUID once. A network failure retries with the same UUID.
- The twelve-door strip is a fixed layout in CSS, not a graph library.
- The fight screen is fully usable with no image assets: the placeholder renderer draws the fighter's name and pose.

```ts
interface FighterPresentation {
  fighterId: string;
  pose: "idle" | "windup" | "attack" | "hit" | "defeated" | "hug";
  facing: "front" | "rear";
  health: number; // 0 to 100
}
```

## States every screen handles

Loading, unknown token, abandoned (idle), abandoned (outage), at capacity, rate limited, input rejected, connection lost and reconnected. None of them is a dead end: each offers *Throw another* or *Watch a real run*.

## Accessibility

Semantic HTML controls. Space or Enter for the primary action, 1 and 2 for prompt choices. Visible focus. Status is never colour alone. `prefers-reduced-motion` removes shakes and flashes. Feed updates are announced politely, not for every line during a mash.
