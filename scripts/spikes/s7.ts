import { spikeSyncClear, spikeSyncWait } from "../../src/inngest/spikes/sync";
import { s7Requested } from "../../src/inngest/spikes/events";
import { makeClient, parseMode, printJson, sleep, trialId } from "./_lib";

const TRIALS = Number(process.env.S7_TRIALS ?? "10");

type OrderEntry = {
  at: number;
  role: string;
  seq: number;
  mode: string;
};

async function oneTrial(
  mode: ReturnType<typeof parseMode>,
  concurrencyMode: "keyed" | "unkeyed",
  n: number,
): Promise<{ expressBeforeAllStandards: boolean; order: OrderEntry[] }> {
  const client = makeClient(mode);
  const id = trialId(`s7-${concurrencyMode}-${n}`);
  const lane = `${concurrencyMode}:${id}`;
  spikeSyncClear(`s7:${id}:order`);

  // 1) Blocker first so a queue exists
  await client.send(
    s7Requested.create({
      trialId: id,
      lane,
      mode: concurrencyMode,
      role: "blocker",
      seq: 0,
    }),
  );
  // Wait until blocker has started working
  await spikeSyncWait(`s7:${id}:start:blocker:0`, 30_000);
  await sleep(200);

  // 2) Three standard jobs
  for (let seq = 1; seq <= 3; seq++) {
    await client.send(
      s7Requested.create({
        trialId: id,
        lane,
        mode: concurrencyMode,
        role: "standard",
        seq,
      }),
    );
  }
  await sleep(150);

  // 3) One express job
  await client.send(
    s7Requested.create({
      trialId: id,
      lane,
      mode: concurrencyMode,
      role: "express",
      seq: 99,
    }),
  );

  // Wait until all 5 have started (blocker + 3 std + express)
  const deadline = Date.now() + 60_000;
  let order: OrderEntry[] = [];
  while (Date.now() < deadline) {
    try {
      const hit = await spikeSyncWait<OrderEntry[]>(`s7:${id}:order`, 2_000);
      order = hit.value;
      if (order.length >= 5) break;
    } catch {
      /* keep polling */
    }
    await sleep(200);
  }

  // Express started before all queued standards finished starting?
  // Meaning: among the non-blocker starts, is express earlier than the last standard?
  const afterBlocker = order.filter((o) => o.role !== "blocker");
  const expressIdx = afterBlocker.findIndex((o) => o.role === "express");
  const standardIdxs = afterBlocker
    .map((o, i) => (o.role === "standard" ? i : -1))
    .filter((i) => i >= 0);
  const lastStandardIdx = Math.max(...standardIdxs, -1);
  const expressBeforeAllStandards =
    expressIdx >= 0 && expressIdx < lastStandardIdx;

  // More precise: express started before at least one standard that was already queued
  // (i.e. express is not last among the 4)
  const expressNotLast =
    expressIdx >= 0 && expressIdx < afterBlocker.length - 1;

  return {
    expressBeforeAllStandards: expressBeforeAllStandards || expressNotLast,
    order,
  };
}

async function main() {
  const mode = parseMode();
  console.log(`S7 priority under concurrency=1 (${mode}) trials=${TRIALS}`);

  const results: Record<
    string,
    { wins: number; total: number; samples: OrderEntry[][] }
  > = {
    keyed: { wins: 0, total: 0, samples: [] },
    unkeyed: { wins: 0, total: 0, samples: [] },
  };

  for (const concurrencyMode of ["keyed", "unkeyed"] as const) {
    for (let n = 0; n < TRIALS; n++) {
      process.stdout.write(`  ${concurrencyMode} ${n + 1}/${TRIALS}\r`);
      try {
        const r = await oneTrial(mode, concurrencyMode, n);
        results[concurrencyMode]!.total++;
        if (r.expressBeforeAllStandards) results[concurrencyMode]!.wins++;
        results[concurrencyMode]!.samples.push(r.order);
      } catch (e) {
        console.warn(`\n${concurrencyMode} trial ${n} failed`, e);
        results[concurrencyMode]!.total++;
      }
    }
    console.log(
      `\n  ${concurrencyMode}: express-before-queued-standards ${results[concurrencyMode]!.wins}/${results[concurrencyMode]!.total}`,
    );
  }

  printJson("S7 answer", {
    question:
      "Does priority reorder queued runs under keyed concurrency limit 1 on free plan?",
    mode,
    trials: TRIALS,
    keyed: {
      wins: results.keyed!.wins,
      total: results.keyed!.total,
      rate: results.keyed!.total
        ? results.keyed!.wins / results.keyed!.total
        : 0,
      sampleOrders: results.keyed!.samples.slice(0, 3).map((o) =>
        o.map((e) => `${e.role}#${e.seq}@${e.at}`),
      ),
    },
    unkeyed: {
      wins: results.unkeyed!.wins,
      total: results.unkeyed!.total,
      rate: results.unkeyed!.total
        ? results.unkeyed!.wins / results.unkeyed!.total
        : 0,
      sampleOrders: results.unkeyed!.samples.slice(0, 3).map((o) =>
        o.map((e) => `${e.role}#${e.seq}@${e.at}`),
      ),
    },
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
