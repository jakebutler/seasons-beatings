import { spikeSyncClear, spikeSyncWait } from "../../src/inngest/spikes/sync";
import { s10Requested } from "../../src/inngest/spikes/events";
import { makeClient, parseMode, printJson, sleep, trialId } from "./_lib";

const CONFIGS = [
  "limit1-period1s",
  "limit1-period1s-burst1",
  "limit1-period1s-burst3",
  "limit2-period2s",
] as const;

async function runConfig(
  mode: ReturnType<typeof parseMode>,
  config: (typeof CONFIGS)[number],
) {
  const client = makeClient(mode);
  const id = trialId(`s10-${config}`);
  spikeSyncClear(`s10:${id}:order`);

  const sendAt = Date.now();
  for (let seq = 1; seq <= 6; seq++) {
    await client.send(
      s10Requested.create({ trialId: id, config, seq }),
    );
  }

  const deadline = Date.now() + 45_000;
  let order: { at: number; seq: number }[] = [];
  while (Date.now() < deadline) {
    try {
      const hit = await spikeSyncWait<Array<{ at: number; seq: number }>>(
        `s10:${id}:order`,
        2_000,
      );
      order = hit.value;
      if (order.length >= 6) break;
    } catch {
      /* continue */
    }
    await sleep(200);
  }

  const starts = order.map((o) => o.at - sendAt);
  const gaps = order.slice(1).map((o, i) => o.at - order[i]!.at);

  return {
    config,
    trialId: id,
    startOffsetsMs: starts,
    gapsMs: gaps,
    count: order.length,
  };
}

async function main() {
  const mode = parseMode();
  console.log(`S10 throttle pacing (${mode})`);

  const results = [];
  for (const config of CONFIGS) {
    console.log(`  running ${config}…`);
    results.push(await runConfig(mode, config));
  }

  printJson("S10 answer", {
    question: "What throttle setting gives a visible, steady pace for six jabs?",
    mode,
    results,
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
