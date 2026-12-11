# Test plan

Tests exist to protect three things: no effect is applied twice, one player cannot touch another's run, and every primitive shown as observed really ran. Anything else is tested by playing.

## Layers

| Layer | Tool | Runs against | Covers |
|---|---|---|---|
| Domain | Vitest | nothing | Seeded choices are stable; evidence checks (lane overlap, start order, batch size) pass and fail on fixtures; round rules |
| Convex | Vitest with `convex-test` | in-memory Convex | Service mutations are idempotent; token scoping; input acceptance and caps; the join reports completion exactly once; limits |
| Workflow | `pnpm verify:campaign` | Dev Server, then production | A headless autoplay campaign ends with twelve observed evidence rows |
| Browser | Playwright | production | One autoplay run from title to receipt; refresh mid-run |

Workflow tests poll Convex until the expected state appears or a deadline passes. They never assert on a fixed sleep; the course measured large jitter in retry timing.

## Convex cases that must exist

- The same service mutation called twice with the same key changes state once and appends its runtime events once.
- A `finishJob` call for the last job returns `roundComplete: true`; a repeat of that call returns the same; a call for any other job returns false.
- `inputs.accept` with a repeated `inputId` returns the original result; with the same `inputId` and a different payload it is rejected.
- An input of the wrong kind for the current round is rejected with `not-open`.
- A window at its cap rejects further inputs.
- A cancel and a haymaker landing race: whichever mutation runs first decides, and the other is a no-op.
- A view query with an unknown token returns nothing, and no query accepts a campaign ID from the browser.
- A service mutation without the right secret is rejected.
- A service mutation for a stale round or attempt is a no-op.

## Per-round workflow checks

`verify:campaign` asserts these from the evidence rows and ledgers. Each must hold on the Dev Server; rounds 10 and 12 must also be checked on Cloud, where the scheduler and the experiment view are the real ones.

| Round | Assertion |
|---|---|
| 1 | `wind-up` executed once; `follow-through` attempted twice; one hit recorded |
| 2 | The child run failed after one attempt; `onFailure` recorded that the punch was thrown out; the parent continued |
| 3 | The child succeeded on its third attempt; the parent's invoke step ran once |
| 4 | The wait resolved with the matching prompt's answer. Separately: with no answer, the run is abandoned after the timeout |
| 5 | A cancelled run ID is recorded and applied no damage. Separately: with no cancel, the haymaker applies once and the round is replayed |
| 6 | Within each lane no two job intervals overlap; at least one pair across lanes overlaps |
| 7 | All accepted jabs landed; start times are spread, not simultaneous; gaps are reported |
| 8 | Several charge events were accepted and exactly one run fired, carrying the last count |
| 9 | Four distinct run IDs; exactly one shows a second attempt; four unique results |
| 10 | The observed start order is recorded. With express, Mike's job started before the queued standard jobs in at least 8 of 10 trials |
| 11 | One run received five events and made one aggregate write |
| 12 | A variant was assigned; the immediate score was sent; after a reaction, the deferred score was sent with the same experiment reference |

## Release gate

- `pnpm check` passes.
- `verify:campaign` passes against production.
- The Playwright run passes against production.
- A manual play on a phone and on desktop reaches the hug.
- The receipt shows twelve observed primitives, and the experiment shows both variants in Inngest Cloud.
- No secret appears in the repo history, the browser bundle or the network tab.
- The capacity screen works when the cap is set to zero.

Test reports say which results came from the Dev Server and which from Cloud.


## Primetime backend regressions (offline)

`pnpm check` includes unit tests and `convex-test`; none of these requires a dev server or production access.

- `tests/evidence.test.ts`: missing attempt 1 → observed attempt 2 replaces the row and retains both feed events; a repeated key writes one event; observed cannot downgrade; legacy primitive-only keys can be repaired while legacy same-attempt retries stay idempotent.
- `tests/limits.test.ts` and `tests/punch-route.test.ts`: environment zero/missing/invalid values; override present, absent, raised, cleared or zero; secret and integer validation; closure leaves new and existing counters untouched.
- `tests/workflow-regressions.test.ts`: all seven children use event attempt 2 and deterministic job ids without a campaign load; their first work step and conditional wake remain; round 7 retries a compressed app-clock burst except at mercy; the actual scorer returns and persists `player-loved-the-ending`.
- `tests/domain/rounds.test.ts`: round-key parser rejects malformed values; 2 s stall followed by 250/430 ms gaps fails app evidence; 1.05 s gaps pass; one jab fails; exactly 500 ms passes and 499 ms fails. The future Inngest clock is explicitly not implemented.
- `tests/jobs.test.ts` and `tests/ui/stageDirector.test.ts`: job kind/lane/role feed data, event-first classification and historical ledger fallback; missing evidence does not clear, then the repair does.
- `tests/campaigns.test.ts` and `tests/tally.test.ts`: `m4-primetime` only for new campaigns; renamed score idempotency and receipt persistence; existing name-agnostic reaction tally checks.

Deployment integration remains an owner-authorized follow-up: additive settings schema deploy, in-flight resume smoke, actual Cloud usage measurement and the Inngest-clock spike. Offline tests do not prove provider scheduling, billing or delivery.


## Stored meter regressions (offline)

- `tests/domain/meters.test.ts`: all twelve table rows; K.O. finish/evidence
  agreement; actual stored wind-up, job, wrong-answer and haymaker shapes;
  distinct integer partial hits; 4-health contact floor; failed/cancelled jobs;
  Mike-only entrance; missing evidence; unknown/malformed data; spirit floor;
  resets on every round; rules-version gate. A clean twelve-round sequence
  stays at 100 spirit, ends K.O. rounds at 0 health and all other rounds at 100,
  and produces the same meter snapshots on replay.
- `tests/meters.test.ts` with `convex-test`: same keyed hit twice applies once;
  each job contact type is stamped from real mutation output and repeated
  starts/finishes apply once; round replay resets health; failed/cancelled
  finishes and missing evidence do not clear; observed repair clears; each old
  rules version stays unstamped with the exact old view; stored campaign values
  reach the view; wrong-answer/haymaker damage is idempotent; hug preserves
  spirit under primetime rules and retains the old reset otherwise; completion
  bonus is stamped once. Combo aggregate retries after roundState replacement
  use their durable event key and do not append again or overwrite the new state.

These tests validate deterministic local storage and replay contracts. They do
not invoke an Inngest server or prove Cloud scheduling or delivery.
