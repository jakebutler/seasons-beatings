# Product specification

## Premise

The North Pole has adopted enterprise software architecture. Rookie boxer Mike Retry wants to deliver one holiday punch. Pressing the button starts a single durable workflow that takes the punch through twelve rounds, each against an opponent who personifies one workflow primitive. In the last round the punch lands as a consensual hug that restores holiday spirit.

Original characters only. Cartoon impacts, no gore.

## What the build-a-thon asks for

These four rules are the whole brief, so every scope decision is measured against them:

1. The workflow uses all twelve primitives from the course.
2. It does one simple thing in the most complicated way that works.
3. It is deployed somewhere public, with the code in a public GitHub repo.
4. It is weird, silly and kind.

No judging criteria, video requirement or team rules are published. The submission form asks "Why is it weird, and why does it work?" Winners are picked live on a stream, so the first two minutes of the experience matter more than depth.

## The experience

1. **Title.** One primary button: *Throw the punch*. Secondary: *Watch it throw itself* (autoplay), *Continue* when a run is in progress.
2. **The punch.** A fight screen with the arena on one side and the live runtime on the other. The twelve rounds play in order inside one workflow run. Some rounds are spectacle the player watches; others ask for a choice or for button mashing.
3. **The hug.** Round 12 ends with the mystery ultimate move, which is the hug.
4. **The receipt.** Twelve primitives, each with what was actually observed and the run IDs that prove it. The player rates the ending, and that rating becomes a real score in an Inngest experiment.

Autoplay takes about three and a half minutes on its default pace and under three on Brisk (measured 3:28 and 2:50 on production on 2026-12-11; see [DEMO_SCRIPT](DEMO_SCRIPT.md)). A hand-played run takes as long as the player takes to read.

## The twelve rounds

Each round's mechanic is its primitive. The Inngest mechanism and the evidence for each are in [WORKFLOW_MATRIX](WORKFLOW_MATRIX.md).

| # | Opponent | Primitive | What the player does and sees |
|---|---|---|---|
| 1 | Frank N. Checkpoint | Durable steps | Watches. The punch lands, then the follow-through fails and retries. Frank is hit once, not twice. |
| 2 | Cole Hardstop | Fail fast | Picks one of two punches Cole has already banned. The referee throws it out after one attempt. Cole stays standing and the fight goes on. |
| 3 | Don Delegato | Invoke | Watches. Mike asks Coach Orch's corner. Don's office loses the message four times, as many attempts as Mike's own function has. The corner has a larger budget of its own and returns a tip on the fifth. |
| 4 | Flurry the Listener | Wait for event | Flurry telegraphs a snowball and waits. The player picks block or dodge using the coach's tip. A wrong choice costs the attempt. |
| 5 | Snooze Bruise | Sleep and cancel | Snooze schedules a haymaker for a time six seconds away. The player rings his alarm clock to cancel it. |
| 6 | Mutex Twins | Concurrency keys | Watches. Five punches go out to the left head and then one to the right. Each head takes one at a time, and the right head's punch does not wait behind the left head's queue. |
| 7 | Turbo Dasher | Throttling | Mashes jab for four seconds. Every tap is accepted at once, but the jabs land at a fixed pace. |
| 8 | Mash Kraken | Debounce | Mashes charge. Nothing fires until the player stops for two seconds, and then only the last charge counts. |
| 9 | Copycat Carl | Fan-out | Watches. Carl splits into four clones, the punch fans out into four runs, one fails and retries on its own. |
| 10 | King Queue | Priority | Chooses a standard or express entrance for a punch stuck behind the King's courtiers. Mike joins the line last. Express moves him ahead of the courtiers still waiting, never ahead of the one already in the ring. The standard entrance waits behind the whole court and costs the attempt. |
| 11 | Batch Cassidy | Batching | Taps punch five times. Cassidy sends short orders back, so the five punches arrive as one batch. |
| 12 | S.A.N.T.A. | Agent evals | Hears one of two coach pep talks (a live experiment), approves the mystery ultimate move, hugs, then rates the ending. |

## Winning, losing and idling

- Opponent health and Mike's "spirit" bar are presentation. They are derived from committed events, never simulated in the browser.
- A round that goes wrong (wrong choice, missed cancel, too few taps) is replayed as a new attempt.
- On the third attempt the Ref Scheduler grants a mercy pass: the coach shouts the answer or the Ref acts for the player. The primitive is still exercised for real, so every completed run can show all twelve.
- If the player gives no input at all for 90 seconds, the run ends as abandoned. An idle tab must not spend quota.

## Modes

- **Play:** the player supplies every input.
- **Autoplay:** a bot in the browser submits the same inputs through the same route. It never bypasses the workflow. Runs are labelled as autoplay.
- **Replay (P1):** plays back a completed run from its stored events, labelled as a replay of a real run with its date.
- **Lab (P1):** run any single round on its own, with its real function config shown.

## Priorities

- **P0:** all twelve primitives real in one workflow; placeholder fight screen; runtime panel; receipt; hug; public deployment; budget cap.
- **P1:** fighter art and hug cinematic; motion; replay; capacity fallback page; lab; audio.
- **P2:** ~~three arenas~~ (twelve were drawn on 2026-12-23); announcer lines; LLM-voiced coach.

Out of scope: accounts, multiplayer, leaderboards, a game engine, any LLM call in P0 or P1.

## Honesty rules

- The runtime panel and receipt show only what happened: function IDs, run IDs, attempt counts, observed order and timing.
- Scripted faults are real thrown errors that cause real Inngest retries. The README says that retries are asked to come back in about a second, where normal backoff takes minutes.
- If a primitive's evidence is missing, the receipt says so. It never marks a round as verified by default.
- Experiment results are whatever real players produced. Both pep talks lead to the hug; the experiment measures how players rate it.
