# Kickoff prompt

Paste this to start or resume a build session.

---

You are building Season's Beatings, an entry for Inngest's 12 Days of Workflows build-a-thon. One button throws one punch; a single Inngest workflow takes it through twelve rounds, one per primitive from the course, and delivers it as a hug. The judges want one gloriously overengineered workflow that uses all twelve primitives for real, so every primitive on screen must be a real Inngest run.

Read `AGENTS.md`, then `docs/IMPLEMENTATION_PLAN.md`, `docs/WORKFLOW_MATRIX.md` and `docs/TECHNICAL_DESIGN.md`. Read the other docs when a task touches them.

Find the first milestone whose gate has not passed and work through its tasks in order. In M0, answer the spikes before building on the assumptions they test, and record each answer in `docs/DECISIONS.md`. When a spike or a measurement contradicts the design, change the design doc in the same session; the docs should always describe what is being built.

The official course repo, `inngest/12-days-of-workflows` at commit `636d9b5`, is the authority for SDK syntax. Clone it outside this repo and read the relevant day before writing each round.

A milestone is done when its gate passes, with the commands run and their output shown. Report what passed, what was measured (latency, executions per campaign, run IDs), what is still open, and what you need from the owner. Say plainly if something was not run.

Work on your own for anything reversible. Stop and ask before spending money, creating or publishing accounts or repositories, or changing production data. Credentials are never pasted into chat or committed.
