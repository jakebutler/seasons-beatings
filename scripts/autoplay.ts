/**
 * Headless player for M1c. Starts a punch, answers prompts, mashes windows,
 * cancels / misses the round-5 alarm, picks express for round 10, approves
 * the hug, and rates the ending.
 *
 * Answers from what a player sees (control hint / coachTip), never from seed.
 *
 * Usage:
 *   pnpm exec tsx scripts/autoplay.ts [--base http://localhost:3000] [--timeout 300000]
 *   pnpm exec tsx scripts/autoplay.ts --round10-choice standard
 *   pnpm exec tsx scripts/autoplay.ts --miss-cancel false
 *   pnpm exec tsx scripts/autoplay.ts --partial-combo true   # default: underfill r11 once
 *   pnpm exec tsx scripts/autoplay.ts --react loved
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
    | {
        type: "mash";
        kind: "jab" | "charge" | "combo";
        accepted: number;
        cap: number;
        closesAt?: number;
      }
    | { type: "bell"; forRound: number; enabledAt: number; closesAt: number }
    | { type: "cancel"; landsAt: number }
    | { type: "react" }
    | { type: string };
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

async function postInput(
  base: string,
  token: string,
  body: Record<string, unknown>,
) {
  const res = await fetch(`${base}/api/input`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ token, inputId: crypto.randomUUID(), ...body }),
  });
  return res;
}

async function main() {
  const base = arg("--base", "http://localhost:3000").replace(/\/$/, "");
  const timeoutMs = Number(arg("--timeout", "420000"));
  const round10Choice = arg("--round10-choice", "express");
  const missCancelFirst = arg("--miss-cancel", "true") !== "false";
  const partialComboFirst = arg("--partial-combo", "true") !== "false";
  const reactChoice = arg("--react", "loved");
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
  let partialComboDone = false;
  let reacted = false;
  const mashSent = new Map<string, number>();
  const bellsRung = new Set<string>();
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
      if (view.status === "completed" && !reacted && view.control.type === "react") {
        const res = await postInput(base, token, {
          kind: "react",
          choice: reactChoice,
        });
        reacted = true;
        console.log(`input kind=react choice=${reactChoice} status=${res.status}`);
        await sleep(500);
        continue;
      }

      // Wait briefly for deferred score after reaction.
      if (view.status === "completed" && reacted) {
        const scores = view.scores ?? [];
        const hasDeferred = scores.some((s) => s.name === "player-loved-the-ending");
        if (!hasDeferred && Date.now() - started < timeoutMs - 2000) {
          await sleep(500);
          continue;
        }
      }

      console.log(
        JSON.stringify(
          {
            status: view.status,
            abandonedReason: view.abandonedReason,
            runId: view.runId,
            durationMs: Date.now() - started,
            evidence: view.evidence,
            scores: view.scores,
            finale: view.finale,
            roundResults,
          },
          null,
          2,
        ),
      );
      process.exit(view.status === "completed" ? 0 : 2);
    }

    if (view.control.type === "bell") {
      const control = view.control as {
        type: "bell";
        forRound: number;
        enabledAt: number;
      };
      const bellKey = `bell:${control.forRound}`;
      if (!bellsRung.has(bellKey)) {
        const wait = Math.max(0, control.enabledAt - Date.now());
        if (wait > 0) await sleep(wait + 50);
        const res = await postInput(base, token, { kind: "bell" });
        if (res.status === 202) bellsRung.add(bellKey);
        console.log(`input kind=bell forRound=${control.forRound} status=${res.status}`);
      }
      await sleep(150);
      continue;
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

      await sleep(800);
      const res = await postInput(base, token, { kind: "cancel" });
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

    if (view.control.type === "mash") {
      const control = view.control as {
        type: "mash";
        kind: "jab" | "charge" | "combo";
        accepted: number;
        cap: number;
        closesAt?: number;
      };
      const mashKey = `${view.round}:${view.attempt}:${control.kind}`;
      const already = mashSent.get(mashKey) ?? 0;

      // After underfilling combo on attempt 1, wait for the replay — do not top up.
      if (
        control.kind === "combo" &&
        partialComboDone &&
        view.attempt === 1
      ) {
        await sleep(300);
        continue;
      }

      let target = control.cap;
      if (
        control.kind === "combo" &&
        partialComboFirst &&
        view.attempt === 1 &&
        !partialComboDone
      ) {
        target = Math.min(2, control.cap);
      } else if (control.kind === "charge") {
        // Enough taps for debounce evidence (≥2), leave quiet for the period.
        target = Math.min(5, control.cap);
      }

      if (already >= target || control.accepted >= target) {
        if (
          control.kind === "combo" &&
          view.attempt === 1 &&
          target < control.cap
        ) {
          partialComboDone = true;
        }
        await sleep(200);
        continue;
      }

      // Brief settle so the window is fully open / child listeners registered.
      if (already === 0) {
        await sleep(300);
      }

      const res = await postInput(base, token, { kind: control.kind });
      mashSent.set(mashKey, already + 1);
      console.log(
        `input kind=${control.kind} sent=${already + 1}/${target} status=${res.status}`,
      );
      if (!res.ok) {
        console.log(await res.text());
      }
      // Jab: fire as fast as accepted (throttle spaces run starts).
      // Charge: rapid mash then stop so debounce can fire.
      await sleep(control.kind === "charge" ? 80 : 40);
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
      } else if (view.round === 12) {
        const approve = control.options.find((o) => o.id === "approve");
        choice = approve?.id ?? choice;
        console.log(`round12 choice=${choice}`);
      } else if (hinted) {
        choice = hinted;
      }

      const res = await postInput(base, token, {
        kind: "answer",
        choice,
      });
      console.log(`input kind=answer choice=${choice} status=${res.status}`);
      if (!res.ok) {
        console.log(await res.text());
      }
      await sleep(400);
      continue;
    }

    if (view.control.type === "react") {
      const res = await postInput(base, token, {
        kind: "react",
        choice: reactChoice,
      });
      reacted = true;
      console.log(`input kind=react choice=${reactChoice} status=${res.status}`);
      await sleep(500);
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
