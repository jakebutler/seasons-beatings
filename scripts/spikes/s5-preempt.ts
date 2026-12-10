/**
 * Supplementary S5: send the answer relative to the triggering event
 * (not after observing the mark), to expose the registration race.
 */
import { spikeSyncClear, spikeSyncWait } from "../../src/inngest/spikes/sync";
import { s5Answered, s5Requested } from "../../src/inngest/spikes/events";
import { makeClient, parseMode, printJson, sleep, trialId } from "./_lib";

const DELAYS = [0, 10, 25, 50, 100, 200];
const TRIALS = Number(process.env.S5_TRIALS ?? "10");

async function main() {
  const mode = parseMode();
  const client = makeClient(mode);
  const summary = [];

  console.log(`S5 preempt from-trigger (${mode}) trials=${TRIALS}`);
  for (const delayMs of DELAYS) {
    let caught = 0;
    for (let n = 0; n < TRIALS; n++) {
      const id = trialId(`s5p-${delayMs}-${n}`);
      spikeSyncClear(`s5:${id}:marked`);
      spikeSyncClear(`s5:${id}:result`);
      await client.send(s5Requested.create({ trialId: id }));
      if (delayMs > 0) await sleep(delayMs);
      await client.send(s5Answered.create({ trialId: id, sentAt: Date.now() }));
      const result = await spikeSyncWait<{ caught: boolean }>(
        `s5:${id}:result`,
        15_000,
      );
      if (result.value.caught) caught++;
    }
    summary.push({
      delayFromTriggerMs: delayMs,
      catchRate: caught / TRIALS,
      caught,
      total: TRIALS,
    });
    console.log(`  from-trigger delay=${delayMs}ms catch=${caught}/${TRIALS}`);
  }

  printJson("S5 preempt answer", { mode, summary });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
