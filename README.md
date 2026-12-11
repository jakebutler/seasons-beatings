# Season's Beatings

**Inngest's Most Difficult Holiday Punch.** An entry for the build-a-thon in Inngest's [12 Days of Workflows](https://www.inngest.com/12-days-of-workflows). Independent hackathon entry, not an official Inngest product.

**Play it:** https://seasons-beatings-eta.vercel.app

The North Pole has adopted enterprise software architecture. Rookie boxer Mike Retry wants to throw one punch. Pressing the button starts one durable workflow that drags that punch through twelve rounds, one for each primitive taught in the course, against twelve opponents who are each a production incident wearing gloves.

Choose *Throw the punch* to play, or *Watch it throw itself* to let autoplay run the whole thing in about three and a half minutes, or under three on the Brisk pace.

## Nothing is simulated

Every retry, cancellation, queue, batch and score you see on screen is a real Inngest run. The runtime panel shows each round's real function config and a feed of what the functions recorded as they ran. The receipt at the end lists, for each primitive, what was measured and the run IDs that prove it. If a primitive does not behave, its row says "missing" instead of passing.

One honesty note: the scripted failures in rounds 1, 3 and 9 are real thrown errors, but they throw `RetryAfterError` asking Inngest to retry in about a second. Normal retry backoff spreads retries over minutes, which would make the game unwatchable.

## The twelve rounds

| # | Opponent | Primitive | What happens | Code |
|---|---|---|---|---|
| 1 | Frank N. Checkpoint | Durable steps | The follow-through fails and retries; the wind-up step does not run again, so Frank is hit once | [01-checkpoint.ts](src/inngest/rounds/01-checkpoint.ts) |
| 2 | Cole Hardstop | Fail fast | Cole has banned both punches. `NonRetriableError` stops after one attempt despite three retries configured, and `onFailure` runs | [02-hardstop.ts](src/inngest/rounds/02-hardstop.ts) |
| 3 | Don Delegato | Invoke | Don's office loses the message twice. The invoked corner retries on its own budget and returns a tip | [03-delegato.ts](src/inngest/rounds/03-delegato.ts) |
| 4 | Flurry the Listener | Wait for event | The workflow waits for the player to choose block or dodge | [04-listener.ts](src/inngest/rounds/04-listener.ts) |
| 5 | Snooze Bruise | Sleep and cancel | A haymaker sleeps for six seconds; ringing the alarm cancels the sleeping run | [05-snooze.ts](src/inngest/rounds/05-snooze.ts) |
| 6 | Mutex Twins | Concurrency keys | Six punches, three per head; each head takes one at a time while the heads overlap | [06-twins.ts](src/inngest/rounds/06-twins.ts) |
| 7 | Turbo Dasher | Throttling | Mash jab: every tap is accepted at once, but the jabs land at one per second | [07-dasher.ts](src/inngest/rounds/07-dasher.ts) |
| 8 | Mash Kraken | Debounce | Mash charge: nothing fires until you stop for two seconds, then only the last charge counts | [08-kraken.ts](src/inngest/rounds/08-kraken.ts) |
| 9 | Copycat Carl | Fan-out | Four clones, four runs from one `step.sendEvent`; one fails and retries on its own | [09-carl.ts](src/inngest/rounds/09-carl.ts) |
| 10 | King Queue | Priority | Choose express to move your punch ahead of the King's waiting court | [10-queue.ts](src/inngest/rounds/10-queue.ts) |
| 11 | Batch Cassidy | Batching | Cassidy sends short orders back. Five punches arrive as one batched run | [11-cassidy.ts](src/inngest/rounds/11-cassidy.ts) |
| 12 | S.A.N.T.A. | Agent evals | An experiment picks one of two coach pep talks; your reaction to the ending is scored and credited to that pep talk | [12-santa.ts](src/inngest/rounds/12-santa.ts) |

The parent workflow is [holiday-punch.ts](src/inngest/holiday-punch.ts). Every flow-control setting lives in [config.ts](src/inngest/config.ts), which the runtime panel imports, so the config you see is the config that ran.

## How it works

```text
browser -> Next.js route -> Convex (state) -> Inngest event
Inngest -> holiday-punch and its child functions -> Convex mutations
browser <- Convex reactive query
```

- **Inngest** owns orchestration: the order of rounds, waiting, retries, scheduling and flow control.
- **Convex** owns state: the campaign, player inputs, a job ledger and the evidence the receipt is built from. Every mutation a step calls is idempotent, because steps retry.
- **Events wake, the ledger decides.** `waitForEvent` only sees events sent after it starts waiting, so every player input is written to Convex first, and the workflow reads Convex after each wait.
- **No LLM.** The coach's lines are fixed text, so the game can be public without abuse or cost risk. The round 12 experiment measures which pep talk players like more.

Design docs are in [docs/](docs/). Start with [WORKFLOW_MATRIX](docs/WORKFLOW_MATRIX.md) for the workflow and [DECISIONS](docs/DECISIONS.md) for what was measured and why things are the way they are.

## Run it locally

Needs Node 22 or later and pnpm 9.

```sh
pnpm install
pnpm exec convex dev        # creates a dev deployment on first run
pnpm dev                    # http://localhost:3000
pnpm exec inngest-cli dev -u http://localhost:3000/api/inngest
```

Create `.env.local` with `INNGEST_DEV=1` and a `SERVICE_SECRET` of your choice, and set the same `SERVICE_SECRET` on the Convex deployment with `pnpm exec convex env set SERVICE_SECRET <value>`.

| Command | Does |
|---|---|
| `pnpm check` | Typecheck, lint and unit tests |
| `pnpm verify:campaign [--url <base>]` | Plays a whole campaign headlessly and asserts all twelve primitives were observed |
| `pnpm e2e` | Playwright: autoplay from the title screen to the receipt |

## Built with

Inngest TypeScript SDK 4, Convex, Next.js 16, Vercel, Zod, Vitest and Playwright.
