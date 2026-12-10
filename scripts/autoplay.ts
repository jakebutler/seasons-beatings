/**
 * Headless player for M1a. Starts a punch, answers prompts through /api/input,
 * deliberately answers round 4 wrong once to exercise a replay, then exits.
 *
 * Answers from what a player sees (control hint / coachTip), never from seed.
 *
 * Usage:
 *   pnpm exec tsx scripts/autoplay.ts [--base http://localhost:3000] [--timeout 180000]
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
  const timeoutMs = Number(arg("--timeout", "180000"));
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
