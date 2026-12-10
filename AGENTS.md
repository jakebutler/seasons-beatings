# Season's Beatings

Entry for the build-a-thon in Inngest's 12 Days of Workflows (due Dec 23, 2026). The spec is in `docs/`; start with `docs/IMPLEMENTATION_PLAN.md`. Record decisions and deviations in `docs/DECISIONS.md`.

- Inngest TypeScript SDK v4 only (4.8+). The syntax authority is `inngest/12-days-of-workflows@636d9b5`, not memory: triggers go inside the config object, events use `eventType()`, there is no `EventSchemas`.
- Each of the twelve primitives must be exercised by a real Inngest function. Never simulate one in the UI or show a run, retry, score or metric that did not happen.
- Function bodies replay: time, randomness and I/O go inside `step.run`.
- Convex is the source of truth; the browser never computes outcomes. Mutations called from steps must be idempotent, because steps retry.
- Ask before spending money or touching production data; otherwise proceed.

## Commands

Dev (three processes):

- `pnpm exec convex dev`
- `pnpm dev`
- `pnpm exec inngest-cli dev -u http://localhost:3000/api/inngest`

Checks:

- `pnpm test` — Vitest
- `pnpm typecheck` — `tsc --noEmit`
- `pnpm lint` — ESLint
- `pnpm check` — typecheck, lint, and test
- `pnpm e2e` — Playwright Chromium against a live base URL (default localhost); needs the three dev processes; not in CI

<!-- BEGIN:convex-agent-rules -->

## This is NOT the Convex you know

<!-- prettier-ignore -->
This version of Convex may differ from your training data: APIs, conventions and
recommended components may all have changed. Before writing any Convex code,
read `node_modules/convex/docs/what-to-use-when.md` first, then the relevant
guide in `node_modules/convex/docs/`. They match the installed version.

`node_modules/convex/docs/index.md` lists every page.

`npx convex dev` adds this block back if it's removed, so commit it with your
work.

<!-- To turn this off, run npx convex ai-files disable. -->
<!-- END:convex-agent-rules -->
