import { spikeSyncClear, spikeSyncWait } from "../../src/inngest/spikes/sync";
import { s5Answered, s5Requested } from "../../src/inngest/spikes/events";
import { makeClient, parseMode, printJson, sleep, trialId } from "./_lib";

const DELAYS = [0, 100, 250, 500, 800, 1200];
const TRIALS = Number(process.env.S5_TRIALS ?? "20");

async function oneTrial(
  mode: ReturnType<typeof parseMode>,
  delayMs: number,
  n: number,
): Promise<{ delayMs: number; caught: boolean; gapMs: number | null }> {
  const client = makeClient(mode);
  const id = trialId(`s5-${delayMs}-${n}`);
  spikeSyncClear(`s5:${id}:marked`);
  spikeSyncClear(`s5:${id}:result`);

  await client.send(s5Requested.create({ trialId: id }));
  const marked = await spikeSyncWait<{ at: number }>(`s5:${id}:marked`, 30_000);

  const target = marked.at + delayMs;
  const waitMore = target - Date.now();
  if (waitMore > 0) await sleep(waitMore);

  const sentAt = Date.now();
  await client.send(s5Answered.create({ trialId: id, sentAt }));

  const result = await spikeSyncWait<{
    caught: boolean;
    gapMs: number | null;
  }>(`s5:${id}:result`, 15_000);

  return {
    delayMs,
    caught: result.value.caught,
    gapMs: result.value.gapMs,
  };
}

async function main() {
  const mode = parseMode();
  console.log(`S5 wait registration (${mode}) trialsPerDelay=${TRIALS}`);

  const byDelay: Record<
    number,
    { caught: number; total: number; gaps: number[] }
  > = {};

  for (const delayMs of DELAYS) {
    byDelay[delayMs] = { caught: 0, total: 0, gaps: [] };
    for (let n = 0; n < TRIALS; n++) {
      process.stdout.write(`  delay=${delayMs} trial=${n + 1}/${TRIALS}\r`);
      try {
        const r = await oneTrial(mode, delayMs, n);
        byDelay[delayMs]!.total++;
        if (r.caught) byDelay[delayMs]!.caught++;
        if (r.gapMs !== null) byDelay[delayMs]!.gaps.push(r.gapMs);
      } catch (e) {
        console.warn(`\ntrial failed delay=${delayMs} n=${n}`, e);
        byDelay[delayMs]!.total++;
      }
    }
    console.log(
      `\n  delay=${delayMs}ms catch=${byDelay[delayMs]!.caught}/${byDelay[delayMs]!.total}`,
    );
  }

  const summary = DELAYS.map((d) => {
    const row = byDelay[d]!;
    return {
      delayMs: d,
      catchRate: row.total ? row.caught / row.total : 0,
      caught: row.caught,
      total: row.total,
    };
  });

  printJson("S5 answer", {
    question: "How long after preceding step completes is a wait registered?",
    mode,
    trialsPerDelay: TRIALS,
    summary,
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
