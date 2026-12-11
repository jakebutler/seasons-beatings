# Technical design

## Stack

Next.js App Router on Vercel, Convex, Inngest, TypeScript (strict), Tailwind, Zod, Vitest with `convex-test`, Playwright. Node 22 or later (24.4.1 is installed locally) and pnpm 9.15.

Versions current on 2026-12-09, to pin at scaffold time: `inngest` 4.27.0, `inngest-cli` 1.53.0, `convex` 1.51.2, `next` 16.5.1, `react` 19.3.1, `zod` 4.6.7, `vitest` 5.1.2, `typescript` 7.0.2.

Not used: a game engine, Redis, a websocket server, React Flow, any LLM, user accounts.

## Who owns what

- **Inngest** owns orchestration: the order of rounds, waiting, retrying, scheduling and flow control.
- **Convex** owns state: the campaign, inputs, the job ledger, the runtime feed and evidence. It is the only source the browser reads.
- **Next.js** is the gateway: it serves the Inngest endpoint and two command routes. Convex never calls out.
- **Domain code** in `src/domain` is pure. It imports nothing from Convex, Inngest or Next, and is called from Convex mutations.

## Command path

```text
start:   browser -> POST /api/punch -> Convex campaigns.create -> inngest.send(punch.requested)
input:   browser -> POST /api/input -> Convex inputs.accept    -> inngest.send(events the mutation returned)
work:    Inngest -> POST /api/inngest (steps) -> Convex service mutations
read:    browser <- Convex reactive query campaigns.view(token)
```

The routes write to Convex and then send to Inngest. That is a dual write, and it is handled without an outbox:

- `inputs.accept` is idempotent by `inputId` and returns the events to send, each with a deterministic ID.
- If the send fails, the route returns an error and the browser retries with the same `inputId`. The mutation returns the same events and Inngest drops duplicates by event ID.
- If the browser gives up, the round's wait times out, the parent reads Convex and the round resolves from the ledger.

Convex cannot reach a local Inngest Dev Server from its cloud backend, which is why sends go through Next rather than a Convex action. This keeps local development to three processes with no tunnel.

## Access control

There are no accounts and no cookies. A campaign is protected by its token: 32 random bytes, base64url, generated in `/api/punch` and stored on the campaign row.

- Browser queries and inputs pass the token. Convex looks the campaign up by token; no other key is accepted from a browser.
- The token is in the URL (`/punch/[token]`) and in `localStorage` for *Continue*. Sharing the URL of a finished run is harmless, and is how replays are shared.
- Mutations that Inngest steps call take a `secret` argument checked against `SERVICE_SECRET` in the Convex environment. They are public Convex functions by necessity; the secret lives only in Vercel and Convex environment variables. No admin or deploy key is used at runtime.
- No client-supplied seed, priority, fault or event name is trusted. The browser sends an input kind and a small payload; the mutation decides what events result.

## Data model

Eight tables. Convex indexes are not unique constraints, so every "insert if absent" is a query and insert in the same mutation.

| Table | Purpose | Key fields | Indexes |
|---|---|---|---|
| `campaigns` | One row per punch | `token`, `status` (active, completed, abandoned), `mode`, `seed`, `rulesVersion`, `round`, `attempt`, `roundState`, `spirit`, `seq`, `runId`, `variant`, `pepTalk`, `huggedAt`, `reaction`, `scores`, `mercyPasses` | `by_token` |
| `inputs` | Every accepted player input | `campaignId`, `inputId`, `round`, `attempt`, `kind`, `payload`, `status` (accepted, applied, superseded, rejected) | `by_campaign_input`, `by_campaign_round` |
| `jobs` | The join ledger: one row per unit of child work | `campaignId`, `roundKey`, `jobId`, `kind`, `lane`, `status`, `startedAt`, `endedAt`, `runId`, `attempts` | `by_job`, `by_round`, `by_campaign` |
| `runtimeEvents` | The feed for the runtime panel and replays | `campaignId`, `seq`, `round`, `at`, `source` (app, inngest), `kind`, `fn`, `runId`, `step`, `attempt`, `data` | `by_campaign_seq` |
| `evidence` | One row per primitive per campaign, for the receipt | `campaignId`, `primitive`, `status` (observed, missing), `facts`, `runIds` | `by_campaign` |
| `executions` | Append-only log of step-body and fault executions; evidence counts come from here | `campaignId`, `key`, `at`, `attempt`, `fn`, `runId` | by campaign and key |
| `settings` | Optional operational daily cap override | `name` (`dailyCampaignCap`), `cap` (non-negative integer) | `by_name` |
| `limits` | Fixed-window counters for rate limits and the budget | `key`, `windowStart`, `count` | `by_key` |

`campaigns.bell` (optional) is the bell the run is waiting on between rounds: `bellId`, `forRound`, `openedAt`, and `rungAt`, `inputId` or `closedAt` once it is rung or times out.

`roundState` is a typed union per round, defined in `src/domain`. `seed` and `rulesVersion` are fixed when the campaign is created; anything random in a round is derived from the seed, round and attempt.

Timestamps are taken inside Convex mutations. They are the time the application observed something, not Inngest's scheduler time, and the UI labels them that way.

## Service mutations

Every mutation called from a step follows three rules:

1. It is idempotent, keyed by something stable such as `roundKey`, `jobId` or `promptId`. A retried step must not change the outcome.
2. It takes a `meta` argument (`fn`, `runId`, `step`, `attempt`) and appends its own `runtimeEvents` rows in the same transaction. The feed needs no separate calls and cannot disagree with state.
3. It checks the campaign is still active and on the expected round and attempt, and returns a no-op result if not.

## Runtime feed and evidence

- The feed is written by the functions themselves, through the mutations above, plus the listener for Inngest's cancellation event in round 5.
- Evidence rows are computed by each round's close step from the `jobs` and `inputs` ledgers, not asserted by the workflow.
- The receipt is derived from `evidence`. The in-app experiment tally (variant against reaction) is derived from `campaigns`; the authoritative view is in Inngest Cloud.
- Inngest's free plan keeps traces for 24 hours and judges cannot see our dashboard, so everything a judge needs is stored in Convex and shown in the app.

## Limits and budget

Abuse here means spending the execution quota, so limits sit on campaign creation and on inputs.

| Limit | Default | Where |
|---|---|---|
| Campaign starts per IP | 3 per hour in production; 1000/hour in development (`NODE_ENV=development` or `INNGEST_DEV=1`); override with `PER_IP_CAMPAIGN_LIMIT` | `/api/punch`, counter keyed by `sha256(secret:ip)` |
| Campaign starts per day, all users | Convex `settings.dailyCampaignCap` override; else `DAILY_CAMPAIGN_CAP`, default 40; zero closes starts | `limits.consumeStart`, called by `/api/punch` |
| Inputs per window | The round's cap (6 jabs, 12 charges, 5 combo punches) | `inputs.accept` |
| Inputs per campaign | 100 | `inputs.accept` |
| Idle timeout | 90s with no input ends the run | parent function |
| Bell wait | 3 minutes with no ring starts the round anyway | parent function |

When the daily cap is reached, `/api/punch` returns 429 with reason `capacity`, and the title screen shows "The North Pole is at capacity" with a featured replay (`FEATURED_REPLAY_TOKEN`). The daily override is read transactionally on every start, so it changes immediately without a deploy. A zero effective cap returns capacity before reading or writing either counter; it leaves existing campaigns running. Missing, empty or invalid environment values (anything but plain digits) fall back to 40 and log a warning. The per-IP limit remains an environment setting.

The default of 40 is a placeholder. [WORKFLOW_MATRIX](WORKFLOW_MATRIX.md#execution-budget) counts explicit operations on stated paths; it is not a bill. Set the real cap from measured account usage, the quota reset date, quota left and days remaining until December 29, with allowance for slow readers and round replays.

Owner commands. `setDailyCap` is an internal mutation: a browser cannot call it, and `convex run` reaches it with the deploy credentials it already has. Without `--prod` the CLI talks to the dev deployment; add `--prod` only with the owner's word.

```sh
# Set or raise the override immediately.
pnpm exec convex run limits:setDailyCap '{"cap":120}'
# Close new campaign starts immediately.
pnpm exec convex run limits:setDailyCap '{"cap":0}'
# Clear the override and go back to DAILY_CAMPAIGN_CAP.
pnpm exec convex run limits:setDailyCap '{}'
```

`setDailyCap` accepts only non-negative whole numbers; leaving `cap` out deletes the setting. Raising or clearing the override does not reset the count already used today.

Development runs on the local Dev Server, which costs no quota. Inngest Cloud is used for smoke tests and production. If the production account runs low before judging, the fallback agreed with the owner is to deploy against a fresh Inngest account.

## Failure handling

| Failure | Behaviour |
|---|---|
| A step fails transiently | Inngest retries it; mutations are idempotent |
| The parent exhausts its retries | `onFailure` marks the campaign abandoned with reason `outage`; the UI offers a new punch |
| An input's event is never sent | The wait times out and the parent resolves from Convex |
| A child never finishes | The round's wait times out, the close step finds the ledger incomplete, the round is replayed |
| The player leaves | The idle timeout abandons the run |
| The page is refreshed | The view query rehydrates the current state; past animations are skipped, never replayed as live |

## File layout

```text
app/
  page.tsx                    title
  punch/[token]/page.tsx      fight screen, runtime panel, receipt
  replay/[token]/page.tsx     P1
  lab/page.tsx                P1
  api/inngest/route.ts        serve()
  api/punch/route.ts          start a campaign
  api/input/route.ts          player input
convex/
  schema.ts
  campaigns.ts                create, view
  inputs.ts                   accept
  service.ts                  secret check, meta, runtime-event helper
  rounds/                     one file of service mutations per round
  limits.ts
src/
  domain/                     pure: types, round rules, seeded choices, evidence checks
  inngest/
    client.ts  events.ts  config.ts  patterns.ts  store.ts  index.ts
    holiday-punch.ts
    rounds/01-checkpoint.ts ... 12-santa.ts
  ui/                         arena, runtime panel, controls, receipt, autoplay hook
scripts/
  autoplay.ts                 headless player, used by tests and cloud smoke
  pixelate.ts                 art post-processing
tests/
```

## Environment

| Variable | Set in | Notes |
|---|---|---|
| `NEXT_PUBLIC_CONVEX_URL` | Vercel, `.env.local` | |
| `CONVEX_DEPLOY_KEY` | Vercel | Build only: `convex deploy --cmd "pnpm build"` |
| `INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY` | Vercel | From the Inngest Cloud environment |
| `INNGEST_DEV=1` | `.env.local` | SDK v4 defaults to cloud mode |
| `SERVICE_SECRET` | Vercel, Convex, `.env.local` | Same value in each |
| `DAILY_CAMPAIGN_CAP`, `FEATURED_REPLAY_TOKEN`, `PER_IP_CAMPAIGN_LIMIT` | Vercel (and `.env.local` for local overrides) | Featured token is read on the server and passed into the title / status screens |

Secrets never go in the repo, in chat or in event payloads.

## Known limitations, accepted

- The command routes dual-write without an outbox. A lost send is recovered by timeout, not instantly.
- The campaign token is a bearer credential in a URL. That is proportionate for an anonymous toy with no personal data.
- The free plan allows five concurrent steps across the account. Several simultaneous players will slow rounds 6, 9 and 10; the UI shows real timings whatever they are.
- Experiments and scoring are beta APIs and may change.


## Primetime meter storage

`appendRuntimeEvent` is the only meter update point: it loads the current
campaign, applies `nextMeters`, then writes the event's top-level optional
`health` / `spirit` and patches campaign `seq`, `health` and `spirit` in one
transaction. Callers check their idempotency keys or input/job transition before
appending. The combo aggregate also checks its durable feed key, so replacing
roundState cannot lose its idempotency guard. No campaign replacement is used.
Completion patches its existing spirit bonus before appending, so the event
captures the bonus. The hug no longer resets spirit for meter-enabled campaigns.

The additive schema leaves old rows valid. The rules gate shares the
`m4-primetime` boundary with evidence replay, and both ship in the same deploy:
no campaign was ever created under `m4-primetime` without stamping, so no
campaign has a partial history. If stamping is ever changed after release, give
it a new rules version of its own. Live views use stored health when present and keep the old formula
otherwise. Replay reads the latest visible snapshot, as specified in
[EVENT_CONTRACTS](EVENT_CONTRACTS.md#meter-snapshots-and-replay); the pure reducer
runs in the backend, never as a browser outcome calculator. Contact rules and
finish metadata are in [WORKFLOW_MATRIX](WORKFLOW_MATRIX.md#stored-health-and-spirit-primetime).
