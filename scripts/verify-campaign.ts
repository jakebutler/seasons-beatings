/**
 * Headless campaign verification for the M1 gate.
 *
 * Usage:
 *   pnpm verify:campaign
 *   pnpm verify:campaign --url http://localhost:3000
 *
 * Uses only public routes (/api/punch, /api/input) and campaigns.view.
 */
import { spawn, type ChildProcess } from "node:child_process";
import { ConvexHttpClient } from "convex/browser";
import { api } from "../convex/_generated/api";

function arg(name: string, fallback: string): string {
  const idx = process.argv.indexOf(name);
  if (idx >= 0 && process.argv[idx + 1]) return process.argv[idx + 1]!;
  return fallback;
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

type View = {
  status: string;
  evidence: {
    primitive: number;
    status: "observed" | "missing";
    facts: Record<string, unknown>;
    runIds: string[];
  }[];
  scores?: Array<{ name: string; value: unknown; at: number }>;
  finale?: {
    variant: "classic" | "warm";
    pepTalk: string;
    reaction?: "loved" | "humbug";
  };
  runId?: string;
  feed: Array<{ runId?: string; fn?: string; kind: string }>;
};

async function runAutoplay(base: string): Promise<{
  code: number;
  stdout: string;
  stderr: string;
  durationMs: number;
}> {
  const started = Date.now();
  return new Promise((resolve) => {
    const child: ChildProcess = spawn(
      "pnpm",
      [
        "exec",
        "tsx",
        "scripts/autoplay.ts",
        "--base",
        base,
        "--timeout",
        "420000",
      ],
      {
        env: process.env,
        cwd: process.cwd(),
      },
    );
    let stdout = "";
    let stderr = "";
    child.stdout?.on("data", (d: Buffer) => {
      const s = d.toString();
      stdout += s;
      process.stdout.write(s);
    });
    child.stderr?.on("data", (d: Buffer) => {
      const s = d.toString();
      stderr += s;
      process.stderr.write(s);
    });
    child.on("close", (code) => {
      resolve({
        code: code ?? 1,
        stdout,
        stderr,
        durationMs: Date.now() - started,
      });
    });
  });
}

function tokenFromStdout(stdout: string): string | null {
  const m = /^token=(.+)$/m.exec(stdout);
  return m?.[1]?.trim() ?? null;
}

async function main() {
  const base = arg("--url", arg("--base", "http://localhost:3000")).replace(
    /\/$/,
    "",
  );
  const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
  if (!convexUrl) {
    throw new Error("NEXT_PUBLIC_CONVEX_URL is not set");
  }

  console.log(`verify:campaign against ${base}`);
  const result = await runAutoplay(base);
  if (result.code !== 0) {
    console.error(`autoplay exited ${result.code}`);
    process.exit(result.code);
  }

  const token = tokenFromStdout(result.stdout);
  if (!token) {
    console.error("could not parse token from autoplay output");
    process.exit(1);
  }

  const convex = new ConvexHttpClient(convexUrl);
  let view: View | null = null;
  for (let i = 0; i < 40; i++) {
    view = (await convex.query(api.campaigns.view, { token })) as View | null;
    if (
      view?.status === "completed" &&
      (view.scores ?? []).some((s) => s.name === "player-loved-the-ending")
    ) {
      break;
    }
    await sleep(500);
  }

  if (!view) {
    console.error("campaign view missing");
    process.exit(1);
  }
  if (view.status !== "completed") {
    console.error(`expected completed, got ${view.status}`);
    process.exit(1);
  }

  const observed = view.evidence.filter((e) => e.status === "observed");
  if (observed.length !== 12) {
    console.error(
      `expected 12 observed evidence rows, got ${observed.length}`,
      view.evidence.map((e) => ({
        p: e.primitive,
        s: e.status,
        facts: e.facts,
      })),
    );
    process.exit(1);
  }
  for (let n = 1; n <= 12; n++) {
    const row = view.evidence.find((e) => e.primitive === n);
    if (!row || row.status !== "observed") {
      console.error(`primitive ${n} not observed`, row);
      process.exit(1);
    }
  }

  const deferred = (view.scores ?? []).find(
    (s) => s.name === "player-loved-the-ending",
  );
  if (!deferred) {
    console.error("deferred score player-loved-the-ending not recorded", view.scores);
    process.exit(1);
  }

  const runIds = new Set<string>();
  if (view.runId) runIds.add(view.runId);
  for (const e of view.evidence) {
    for (const id of e.runIds) runIds.add(id);
  }
  for (const ev of view.feed) {
    if (ev.runId) runIds.add(ev.runId);
  }

  const r7 = view.evidence.find((e) => e.primitive === 7)!;
  const r8 = view.evidence.find((e) => e.primitive === 8)!;
  const r11 = view.evidence.find((e) => e.primitive === 11)!;
  const r12 = view.evidence.find((e) => e.primitive === 12)!;

  console.log(
    JSON.stringify(
      {
        ok: true,
        token,
        durationMs: result.durationMs,
        distinctRunIds: runIds.size,
        executionsEstimate:
          "counted distinct Inngest run ids from evidence+feed (not step executions)",
        evidence: view.evidence,
        round7: {
          starts: r7.facts.starts,
          gaps: r7.facts.gaps,
          runIds: r7.runIds,
        },
        round8: {
          eventsAccepted: r8.facts.eventsAccepted,
          runCount: r8.facts.runCount,
          runIds: r8.runIds,
        },
        round11: {
          eventCount: r11.facts.eventCount,
          runCount: r11.facts.runCount,
          runIds: r11.runIds,
        },
        round12: {
          variant: r12.facts.variant,
          scores: view.scores,
          finale: view.finale,
        },
      },
      null,
      2,
    ),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
