# Season's Beatings

Entry for the build-a-thon in Inngest's 12 Days of Workflows (due Dec 23, 2026). The spec is in `docs/`; start with `docs/IMPLEMENTATION_PLAN.md`. Record decisions and deviations in `docs/DECISIONS.md`.

- Inngest TypeScript SDK v4 only (4.8+). The syntax authority is `inngest/12-days-of-workflows@636d9b5`, not memory: triggers go inside the config object, events use `eventType()`, there is no `EventSchemas`.
- Each of the twelve primitives must be exercised by a real Inngest function. Never simulate one in the UI or show a run, retry, score or metric that did not happen.
- Function bodies replay: time, randomness and I/O go inside `step.run`.
- Convex is the source of truth; the browser never computes outcomes. Mutations called from steps must be idempotent, because steps retry.
- Ask before spending money or touching production data; otherwise proceed.
