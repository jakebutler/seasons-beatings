/**
 * Read back a campaign view and print evidence + distinct run ids.
 * Usage: pnpm exec tsx scripts/count-campaign.ts <token>...
 */
import { ConvexHttpClient } from "convex/browser";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";

function campaignIdFromEvidence(view: {
  evidence: { facts: Record<string, unknown> }[];
}): string | null {
  for (const e of view.evidence) {
    const statuses = e.facts.jobStatuses as { jobId?: string }[] | undefined;
    const attempts = e.facts.attempts as { jobId?: string }[] | undefined;
    const intervals = e.facts.intervals as { jobId?: string }[] | undefined;
    const jobId =
      statuses?.[0]?.jobId ?? attempts?.[0]?.jobId ?? intervals?.[0]?.jobId;
    if (jobId) {
      const id = jobId.split(":")[0];
      if (id) return id;
    }
    const promptId = e.facts.promptId;
    if (typeof promptId === "string" && promptId.includes(":")) {
      return promptId.split(":")[0] ?? null;
    }
  }
  return null;
}

async function main() {
  const url = process.env.NEXT_PUBLIC_CONVEX_URL;
  const secret = process.env.SERVICE_SECRET;
  if (!url) throw new Error("NEXT_PUBLIC_CONVEX_URL missing");
  if (!secret) throw new Error("SERVICE_SECRET missing");
  const client = new ConvexHttpClient(url);
  for (const token of process.argv.slice(2)) {
    const view = await client.query(api.campaigns.view, { token });
    if (!view) {
      console.log(JSON.stringify({ token: token.slice(0, 8), missing: true }));
      continue;
    }
    const runIds = new Set<string>();
    if (view.runId) runIds.add(view.runId);
    for (const e of view.feed) if (e.runId) runIds.add(e.runId);
    for (const e of view.evidence) for (const id of e.runIds) runIds.add(id);

    const campaignId = campaignIdFromEvidence(view);
    let executionLogCount: number | null = null;
    if (campaignId) {
      const counted = await client.mutation(api.executions.countForCampaign, {
        secret,
        campaignId: campaignId as Id<"campaigns">,
      });
      executionLogCount = counted.count;
    }

    console.log(
      JSON.stringify(
        {
          token: token.slice(0, 8),
          status: view.status,
          parentRunId: view.runId,
          distinctRunIds: runIds.size,
          executionLogRows: executionLogCount,
          feedEvents: view.feed.length,
          evidence: view.evidence.map((e) => ({
            p: e.primitive,
            s: e.status,
            expressJumped: e.facts.expressJumped,
            cancelledRunId: e.facts.cancelledRunId,
            damageApplied: e.facts.damageApplied,
            startOrder:
              e.primitive === 10
                ? (e.facts.startOrder as string[] | undefined)?.map((x) =>
                    x.split(":").pop(),
                  )
                : undefined,
          })),
        },
        null,
        2,
      ),
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
