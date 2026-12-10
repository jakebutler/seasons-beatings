/**
 * Headless player for M1b. Starts a punch, answers prompts, cancels / misses
 * the round-5 alarm, picks express for round 10, then exits.
 *
 * Answers from what a player sees (control hint / coachTip), never from seed.
 *
 * Usage:
 *   pnpm exec tsx scripts/autoplay.ts [--base http://localhost:3000] [--timeout 300000]
 *   pnpm exec tsx scripts/autoplay.ts --round10-choice standard
 *   pnpm exec tsx scripts/autoplay.ts --miss-cancel false   # cancel in time on attempt 1
 */
import { ConvexHttpClient } from "convex/browser";
import { api } from "../convex/_generated/api";

type View = {
  status: "active" | "completed" | "abandoned";
  abandonedReason?: "idle" | "outage";
  round: number;
  attempt: number;
  mercy: boolean;
  opponent: { id: string; name: string; health: number };
  control:
    | { type: "watch" }
    | {
        type: "prompt";
        options: { id: string; label: string }[];
        hint?: string;
        enabledAt: number;
      }
    | { type: "cancel"; landsAt: number }
    | { type: string };
  evidence: {
    primitive: number;
    status: "observed" | "missing";
    facts: Record<string, unknown>;
    runIds: string[];
  }[];
  coachTip?: "block" | "dodge";
  runId?: string;
};

function arg(name: string, fallback: string): string {
  const idx = process.argv.indexOf(name);
  if (idx >= 0 && process.argv[idx + 1]) return process.argv[idx + 1]!;
  return fallback;
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

/** Pick from the visible hint ("Coach said: block" / "the coach says dodge"). */
function choiceFromHint(
  hint: string | undefined,
  options: { id: string }[],
): string | undefined {
  if (!hint) return undefined;
  const m =
    /(?:Coach said:|coach says)\s+(\w+)/i.exec(hint) ??
    /says\s+(\w+)/i.exec(hint);
  const id = m?.[1]?.toLowerCase();
  if (id && options.some((o) => o.id === id)) return id;
  return undefined;
}

async function main() {
  const base = arg("--base", "http://localhost:3000").replace(/\/$/, "");
  const timeoutMs = Number(arg("--timeout", "300000"));
  const round10Choice = arg("--round10-choice", "express");
  // Default: miss cancel once (attempt 1), then cancel in time on attempt 2.
  const missCancelFirst = arg("--miss-cancel", "true") !== "false";
  const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
  if (!convexUrl) {
    throw new Error("NEXT_PUBLIC_CONVEX_URL is not set");
  }

  const started = Date.now();
  const punchRes = await fetch(`${base}/api/punch`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ mode: "autoplay" }),
  });
  if (!punchRes.ok) {
    throw new Error(`punch failed: ${punchRes.status} ${await punchRes.text()}`);
  }
  const { token } = (await punchRes.json()) as { token: string };
  console.log(`token=${token}`);

  const convex = new ConvexHttpClient(convexUrl);
  let wrongOnce = false;
  let cancelledRound5 = false;
  const roundResults: Array<{
    round: number;
    status: string;
    attempt: number;
  }> = [];
  let lastRound = 0;
  let lastAttempt = 0;

  while (Date.now() - started < timeoutMs) {
    const view = (await convex.query(api.campaigns.view, {
      token,
    })) as View | null;
    if (!view) {
      await sleep(500);
      continue;
    }

    if (view.round !== lastRound || view.attempt !== lastAttempt) {
      if (lastRound > 0) {
        roundResults.push({
          round: lastRound,
          status: "advanced",
          attempt: lastAttempt,
        });
      }
      lastRound = view.round;
      lastAttempt = view.attempt;
      console.log(
        `round=${view.round} attempt=${view.attempt} opponent=${view.opponent.name} status=${view.status}`,
      );
    }

    if (view.status === "completed" || view.status === "abandoned") {
      console.log(
        JSON.stringify(
          {
            status: view.status,
            abandonedReason: view.abandonedReason,
            runId: view.runId,
            durationMs: Date.now() - started,
            evidence: view.evidence,
            roundResults,
          },
          null,
          2,
        ),
      );
      process.exit(view.status === "completed" ? 0 : 2);
    }

    if (view.control.type === "cancel") {
      const control = view.control as { type: "cancel"; landsAt: number };
      const shouldMiss =
        missCancelFirst && view.attempt === 1 && !cancelledRound5;
      if (shouldMiss) {
        const wait = Math.max(0, control.landsAt - Date.now() + 1500);
        console.log(
          `round5 miss-cancel: waiting ${wait}ms past landsAt=${control.landsAt}`,
        );
        await sleep(Math.min(wait, 10_000));
        continue;
      }

      // Cancel in time (attempt 2 after a miss, or attempt 1 when miss disabled).
      // Brief delay so the parent's waitForEvent is registered (same idea as prompt enable).
      await sleep(800);
      const inputId = crypto.randomUUID();
      const res = await fetch(`${base}/api/input`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          token,
          inputId,
          kind: "cancel",
        }),
      });
      cancelledRound5 = true;
      console.log(
        `input kind=cancel attempt=${view.attempt} status=${res.status} landsAt=${control.landsAt}`,
      );
      if (!res.ok) {
        console.log(await res.text());
      }
      await sleep(400);
      continue;
    }

    if (view.control.type === "prompt") {
      const control = view.control as {
        type: "prompt";
        options: { id: string; label: string }[];
        hint?: string;
        enabledAt: number;
      };
      const wait = Math.max(0, control.enabledAt - Date.now());
      if (wait > 0) {
        await sleep(wait + 50);
        continue;
      }

      let choice = control.options[0]?.id;
      if (!choice) {
        await sleep(200);
        continue;
      }

      const hinted = choiceFromHint(control.hint, control.options);
      const tip = view.coachTip;

      // Round 4: answer wrong once on attempt 1 to exercise a replay.
      if (view.round === 4 && view.attempt === 1 && !wrongOnce) {
        const right = tip ?? hinted;
        const wrong = control.options.find((o) => o.id !== right);
        if (wrong) {
          choice = wrong.id;
          wrongOnce = true;
          console.log(
            `deliberate wrong answer: ${choice} (visible tip/hint was ${right ?? "unknown"})`,
          );
        }
      } else if (view.round === 4) {
        choice = tip ?? hinted ?? choice;
      } else if (view.round === 10) {
        const preferred = control.options.find((o) => o.id === round10Choice);
        choice = preferred?.id ?? hinted ?? choice;
        console.log(`round10 choice=${choice}`);
      } else if (hinted) {
        choice = hinted;
      }

      const inputId = crypto.randomUUID();
      const res = await fetch(`${base}/api/input`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          token,
          inputId,
          kind: "answer",
          choice,
        }),
      });
      console.log(`input kind=answer choice=${choice} status=${res.status}`);
      if (!res.ok) {
        console.log(await res.text());
      }
      await sleep(400);
      continue;
    }

    await sleep(400);
  }

  console.error("autoplay timed out");
  process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
