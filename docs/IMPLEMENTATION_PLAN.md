# Implementation plan

The order is chosen so that a valid submission exists as early as possible. After M1 the app is ugly but complete: all twelve primitives, real, deployed. Everything after M1 improves something that already works.

| Milestone | Dates | Outcome |
|---|---|---|
| M0 Foundation | Dec 10 | Scaffold, first production deploy, spikes answered |
| M1 Twelve rounds | Dec 11 to 13 | The whole workflow, real, with a placeholder UI. Submittable. |
| M2 Game feel | Dec 14 to 17 | Fight screen, runtime panel, receipt, limits, replay |
| M3 Art | Dec 12 to 19, in parallel | Fighter art and the hug, made by the owner |
| Feature freeze | Dec 19 | Fixes only after this |
| M4 Release | Dec 20 to 22 | Public repo, smoke tests, pitch, submit on Dec 22 |

One agent builds M0 and M1 in sequence. The rounds share four patterns and one schema, so parallel agents would mostly produce merge work. From M2, UI work and art can run alongside each other.

## Needed from the owner

| What | Needed by | Notes |
|---|---|---|
| Inngest Cloud account with an event key and signing key | M0 task 5 | Set them in Vercel yourself, or supply them through a secret prompt. Not in chat. |
| Convex project (dev and production deployments) | M0 task 3 | `convex dev` opens a browser login the first time |
| Vercel project linked to the GitHub repo | M0 task 5 | The Vercel CLI is not installed locally; linking through the dashboard is enough |
| A decision on when the GitHub repo goes public | M0 task 1 | Decided: public from the start, for free Actions minutes, and not publicised |

| Art generation | M3 | See [ART_DIRECTION](ART_DIRECTION.md) |

## Local setup notes

- npm's cache on this machine points at an external drive that is no longer mounted, so `npm` and `npx` fail. Use pnpm for everything; its store is on the local disk. Where npm is unavoidable, pass `--cache ./.cache/npm`.
- Install `inngest-cli` as a dev dependency and run it with `pnpm exec`, which also pins its version.
- Three processes run during development: `pnpm exec convex dev`, `pnpm dev`, and `pnpm exec inngest-cli dev -u http://localhost:3000/api/inngest`. The course notes that a leftover Dev Server from an earlier session silently moves the next one to another port; check what is listening on 8288 if nothing seems to happen.

## M0 Foundation (Dec 10)

### Tasks

1. **Repository.** `git init`, a `.gitignore` covering `.env*`, `node_modules`, `.next` and `.cache`, and a first commit of the docs. Create the GitHub repo once the owner confirms visibility.
2. **Scaffold.** Run `pnpm create next-app` in a temporary sibling directory with TypeScript, Tailwind and the App Router, and without the `src/` directory option, so `app/` sits at the root as in [TECHNICAL_DESIGN](TECHNICAL_DESIGN.md). Move the result in without overwriting `README.md`, `AGENTS.md` or `docs/`. Add `inngest`, `convex`, `zod`; dev dependencies `inngest-cli`, `vitest`, `convex-test`, `@playwright/test`. Pin exact versions. Set `strict` and `noEmit`; the course found the scoring middleware's types break declaration output.
3. **Convex.** `pnpm exec convex dev` to create the project. Add the schema from the design with `campaigns` and `runtimeEvents` only, the `service.ts` secret wrapper, and `campaigns.create` and `campaigns.view`.
4. **Hello workflow.** `src/inngest/client.ts` with `scoreMiddleware()`, `events.ts` with `punchRequested`, a `holiday-punch` function with two steps that write runtime events to Convex, `/api/inngest`, `/api/punch`, and a bare page that starts a punch and lists the feed from the reactive query.
5. **Deploy.** Vercel production build with `convex deploy --cmd "pnpm build"`, environment variables set, the app synced in Inngest Cloud. Start a punch on the public URL and see the feed update.
6. **Scripts.** `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm check` (all three). Add the commands to `AGENTS.md`.
7. **Spikes.** Answer each question below with a throwaway function in `src/inngest/spikes/`, record the answer in [DECISIONS](DECISIONS.md), then delete the spike.

### Spikes

| # | Question | If the answer is no |
|---|---|---|
| S1 | Does `RetryAfterError` with 1000ms retry in about a second, locally and on Cloud? | Raise the delay; rounds 1, 3 and 9 get slower |
| S2 | Is a failed `step.invoke` of a child that threw `NonRetriableError` catchable in the parent, and does the child's `onFailure` run? | Start the child with `step.sendEvent` and learn the outcome through the job ledger |
| S3 | Does `inngest/function.cancelled` fire for a run cancelled by `cancelOn`, carry the original event, and accept a filter on function ID? | Resolve round 5 from the Convex windup state after the parent's wait times out |
| S4 | Does `waitForEvent` accept an `if` expression comparing `async.data` to a literal? | Put the key on the triggering event and use `match`, or match on `campaignId` and check the key after waking |
| S5 | How long after the preceding step completes is a wait registered? Measure 20 times. | Lengthen the 800ms delay before prompt buttons enable |
| S6 | Do `debounce` with `key` and `timeout`, and `batchEvents` with `key`, behave the same on the Dev Server and Cloud? | Note the difference; test those rounds on Cloud |
| S7 | Does `priority` reorder queued runs under a keyed `concurrency` limit of 1 on the free plan? Ten trials each, keyed and unkeyed. | Use the unkeyed limit |
| S8 | On Cloud: do `group.experiment`, `step.score`, `defer` and `createScorer` work on the free plan, and does a pending deferred score delay or disturb the parent run? | Send scores with `step.score` only, after the player reacts, in a short follow-up function |
| S9 | What is the per-step latency on Vercel with checkpointing on, and is `maxRuntime` needed? | Merge steps where the trace does not need them separate |
| S10 | What throttle setting gives a visible, steady pace for six jabs? | Tune `limit`, `period` and `burst` |

### Gate

- A punch started on the production URL produces a run in Inngest Cloud and feed rows in the browser.
- `pnpm check` passes.
- Every spike has an answer in DECISIONS.

## M1 Twelve rounds (Dec 11 to 13)

Build order follows dependency, not round number: shared machinery first, then rounds grouped by the pattern they use.

### Tasks

1. **Domain** (`src/domain`). Types for `roundState` per round, the round table (opponent, caps, timeouts), seeded choices (Flurry's telegraph, the coach's tip, which clone fails), and the evidence checks as pure functions: no overlap within a lane, observed start order, one write per batch. Unit tests for each.
2. **Schema and service layer.** All six tables. The service wrapper: secret check, active-campaign guard, `meta`, runtime-event append. `tripFault`, `openPrompt`, `readAnswer`, `openWindow`, `closeWindow`, job `create`, `start`, `finish`, and `closeRound`. `convex-test` cases for idempotency and token scoping.
3. **Input route.** `/api/input` and `inputs.accept` for all six kinds, with caps. Tests for repeat `inputId`, wrong kind for the round, and cap reached.
4. **Patterns.** `src/inngest/patterns.ts`: `prompt()`, `waitForRound()`, `withFault()`, and `playRound()` with the mercy loop and idle abandonment.
5. **Rounds 1 to 4.** Durable steps, fail fast, invoke, wait for event. These need only prompts and faults.
6. **Rounds 5, 6 and 9.** Sleep and cancel with its listener, concurrency, fan-out. These need the job ledger.
7. **Rounds 7, 8 and 11.** Throttle, debounce, batch. These need input windows.
8. **Rounds 10 and 12.** Priority, then the experiment, the hug commit, the deferred scorer and the `react` input.
9. **Placeholder UI.** One page: round number and opponent name, the control the view asks for (prompt buttons, a mash button, a cancel button, or nothing), the feed as a list, and the evidence rows as a list. No art, no layout work.
10. **Autoplay.** The `useAutoplay` hook in the browser and `scripts/autoplay.ts` for headless runs. Both submit through `/api/input`.
11. **Verification scripts.** `pnpm verify:campaign [--url <base>]` runs a headless autoplay campaign and asserts twelve observed evidence rows. It prints run count, duration and an execution estimate.
12. **Cloud run.** Deploy, run `verify:campaign` against production, and check the experiment and scores appear in Inngest Cloud.

Each round is done when its row in [TEST_PLAN](TEST_PLAN.md) passes on the Dev Server.

### Gate

- `verify:campaign` passes locally three times in a row and once against production.
- The receipt shows twelve observed primitives with run IDs, for a played run and an autoplay run.
- A round replayed after a wrong answer leaves no duplicate effects in the ledger.
- Refreshing mid-round restores the screen.
- Measured executions per campaign and autoplay duration are recorded in DECISIONS, and the daily cap is set from them.

At this gate the project can be submitted as it stands.

**Status, 2026-12-10:** passed in production; see DECISIONS. Still to do from this gate: measure billed executions per campaign and set the daily cap.

## M2 Game feel (Dec 14 to 17)

1. **Fight screen.** The layout in [WIREFRAMES](WIREFRAMES.md): arena with placeholder fighters that take a pose from the view, health and spirit bars, coach and referee dialogue lines per feed event.
2. **Runtime panel.** The twelve-door strip, the current function card with its real config from `src/inngest/config.ts`, step list with attempt counts, the feed.
3. **Round presentation.** For each round, map feed events to presentation: the queue strip for rounds 6 and 10, the tap counter and pace ticks for round 7, "waiting for quiet" for round 8, the sleep countdown for round 5.
4. **Receipt.** Twelve rows with facts and run IDs, the experiment variant and tally, the reaction buttons, a share link.
5. **Limits.** Per-IP and daily caps, the capacity screen, input caps surfaced in the UI.
6. **Replay (P1).** `/replay/[token]` plays a completed campaign's feed back through the same components, labelled as a replay with its date. Set a featured replay for the capacity screen.
7. **Accessibility and mobile.** Keyboard for every control, visible focus, reduced motion, no colour-only status, stacked layout on narrow screens.
8. **Lab (P1).** `/lab` runs one round through `lab-round`. Cut this first if time is short.
9. **Audio (P1).** A handful of effects with a mute control. Cut this second.

### Gate

- A first-time player completes a run without instructions.
- Autoplay is watchable from start to hug in about three and a half minutes (under three on Brisk; the first target of 90 seconds predates the bell between rounds), with every round's primitive legible in the runtime panel.
- The capacity screen appears at the cap and a replay plays from it.
- One Playwright run of autoplay passes against production.

## M3 Art (Dec 12 to 19, in parallel)

The owner generates images; the agent prepares prompts, post-processes and integrates. Detail is in [ART_DIRECTION](ART_DIRECTION.md).

| By | Deliverable |
|---|---|
| Dec 13 | Style lock: Mike, Frank N. Checkpoint, S.A.N.T.A. and the arena, approved together in one composition |
| Dec 17 | The roster: an idle and a hit pose for each of the twelve opponents, three poses for Mike, coach and referee portraits |
| Dec 18 | The hug: three frames |
| Dec 19 | Everything integrated through the manifest; placeholders remain for anything missing |

The game is complete without any of this. A missing asset falls back to the placeholder renderer.

## M4 Release (Dec 20 to 22)

**Deploy discipline.** The build deploys Convex before Vercel promotes the app; Inngest sync follows automatically, so versions may differ briefly. Make schema changes additive, do not deploy while campaigns are active, and freeze production from December 27.

`.github/workflows/post-deploy.yml` runs when Vercel reports a successful deployment of a commit on `main` (Vercel posts a commit status named "Vercel"; it creates no GitHub Deployment on this repo). It waits until the production alias serves that commit (`GET /api/version`), syncs Inngest with `PUT /api/inngest`, checks that an unsigned `GET /api/inngest` is refused with 401 (the SDK's answer in cloud mode with a signing key), and runs a title and replay smoke test that uses no executions. Set `FEATURED_REPLAY_TOKEN` as a repository secret or variable to check a completed 12-of-12 replay; without it, the replay check is skipped. The function count (12 functions, 14 configurations with the two generated failure handlers) is pinned by `tests/inngest/functions.test.ts`, because the count cannot be read from production without a signed request. On failure the workflow opens an issue assigned to the owner. The manual fallback is `curl -X PUT https://seasons-beatings-eta.vercel.app/api/inngest`.

`.github/workflows/prod-campaign.yml` is manually dispatched only. Set the repository variable `NEXT_PUBLIC_CONVEX_URL` to the production Convex URL, run it from `main`, and type `one campaign` to confirm. It runs `pnpm verify:campaign` once against production and consumes campaign executions. The current verifier uses public routes and the Convex URL; it does not require `SERVICE_SECRET` in GitHub.

1. **Production account check.** Read the Inngest usage page. If less than half the monthly quota remains, move production to a fresh account as agreed, then re-run the smoke test.
2. **Repository public.** Review history for secrets first. README covers what it is, how to run it, the twelve primitives with links to their code, and the honesty note about scripted faults and fast retries.
3. **Smoke.** `verify:campaign` against production, one manual play on a phone, one on desktop.
4. **Demo recording.** Not required by the rules, but a 90-second capture of a real run is the fallback if the app is at capacity during the stream.
5. **Submit on Dec 22** through the form on the event page: name, email, company, LinkedIn, deployed URL, repo URL, pitch, and the all-twelve confirmation. Pitch text is in [DEMO_SCRIPT](DEMO_SCRIPT.md).
6. **Through Dec 29.** Check quota daily. Raise `DAILY_CAMPAIGN_CAP` on the morning of the stream if budget allows.

## Risks

| Risk | Mitigation |
|---|---|
| Quota runs out during judging | Low executions per campaign, caps, capacity screen with replay, fresh account as fallback |
| A beta API (experiments, scoring) misbehaves on Cloud | S8 answers this on day one; the fallback keeps `step.score` and drops `defer` |
| Priority ordering is not reliable enough to show | S7 measures it; the round reports whatever order occurred and clears either way |
| Wait races stall a round | Convex is read after every wait; prompt buttons enable late |
| Art is late or inconsistent | Placeholder renderer is the default; art is additive |
| Five-step concurrency cap makes simultaneous players slow | Real timings are shown; the cap is raised only by a paid plan, which is not planned |
