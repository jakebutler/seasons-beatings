# Sources and verification status

Last checked 2026-12-09.

## Read

| Source | What it settled |
|---|---|
| https://www.inngest.com/12-days-of-workflows | The four build-a-thon rules, the twelve topics, the Dec 23 deadline (no timezone), prizes, the submission form fields, winners picked live on CodeTV on Dec 29 |
| https://github.com/inngest/12-days-of-workflows at `636d9b5` | Every day's `functions.ts`, the Day 12 README, the shared chaos middleware, and the retry, race and Dev Server notes in `BUILD_LOG.md` and `SPEC.md`. The `finale/` directory is an empty scaffold. |
| https://www.inngest.com/docs/durable-execution/flow-control and its pages for batching, concurrency, priority, debounce and throttling | Config shapes, limits and which controls cannot be combined |
| https://www.inngest.com/docs/agent-evals/experiments, `/deferred-scoring`, `/limits` | The experiment and scoring API, beta status, free-plan score allowance |
| https://www.inngest.com/pricing and https://www.inngest.com/docs/usage-limits/inngest | Free-plan limits |
| https://www.inngest.com/docs/reference/typescript/v4/migrations/v3-to-v4 | What changed in v4: triggers in the config object, `EventSchemas` removed, cloud mode by default, checkpointing on by default, middleware rewritten |
| https://www.inngest.com/docs/features/realtime | Exists and is free-plan capable; not used |

The course repo is the authority for SDK syntax. Its code was read, not run.

## Not yet verified

Nothing in this project has been compiled, run or deployed. These points are assumptions until the M0 spikes answer them:

- That a failed `step.invoke` is catchable in the parent in SDK 4.x.
- The name and payload of Inngest's function-cancelled system event. *(Settled in M0 S3: `inngest/function.cancelled`, original event at `data.event`, app-prefixed `function_id`.)*
- `if` expressions with a literal in `waitForEvent`. *(Settled in M0 S4: works.)*
- Priority under a keyed concurrency limit on the free plan.
- That experiments, `defer` and `createScorer` are available on the free plan in Cloud.
- Whether `step.invoke` works against a batched or debounced function. The design avoids needing it.
- Per-step latency on Vercel.

Also unverified: the build-a-thon's "own terms", which the raffle rules mention but the event page does not link.

## Reference material

Game references in [ART_DIRECTION](ART_DIRECTION.md) are for study only. No third-party images are in this repo.
