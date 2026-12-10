# Season's Beatings

**Inngest's Most Difficult Holiday Punch.** An entry for the build-a-thon in Inngest's [12 Days of Workflows](https://www.inngest.com/12-days-of-workflows). This is an independent entry, not an official Inngest product.

You press one button to throw one punch. A single Inngest workflow then drags that punch through twelve rounds, one for each primitive taught in the course, and delivers it as a hug.

**Status (2026-12-09):** specification only. No application code exists yet. Start with [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md).

## Docs

| Doc | What it holds |
|---|---|
| [PRODUCT_SPEC](docs/PRODUCT_SPEC.md) | What the player does, the twelve rounds, priorities |
| [WORKFLOW_MATRIX](docs/WORKFLOW_MATRIX.md) | The one workflow: every round's Inngest mechanism and the evidence it must produce |
| [TECHNICAL_DESIGN](docs/TECHNICAL_DESIGN.md) | Stack, command path, data model, limits, file layout |
| [EVENT_CONTRACTS](docs/EVENT_CONTRACTS.md) | Events, player inputs and the read model |
| [IMPLEMENTATION_PLAN](docs/IMPLEMENTATION_PLAN.md) | Milestones, tasks, gates and schedule |
| [TEST_PLAN](docs/TEST_PLAN.md) | What is tested and the release gate |
| [WIREFRAMES](docs/WIREFRAMES.md) | Screens and UI rules |
| [ART_DIRECTION](docs/ART_DIRECTION.md), [CHARACTER_ROSTER](docs/CHARACTER_ROSTER.md) | Look, asset pipeline, fighters and prompts |
| [DEMO_SCRIPT](docs/DEMO_SCRIPT.md) | Judge-facing demo and the submission pitch |
| [DECISIONS](docs/DECISIONS.md), [SOURCES](docs/SOURCES.md) | Decision log; what was verified and where |

## Dates

- Feature freeze: December 19.
- Submit: December 22. The official deadline is December 23 with no stated timezone, so we do not cut it close.
- Winners are picked live on CodeTV on December 29, so the app must stay up and within quota through then.

The submission needs a public playable URL and a public GitHub repo. Keep the hug ending out of public marketing, but public source is not spoiler-proof.
