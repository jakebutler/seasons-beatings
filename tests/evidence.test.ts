import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { api } from "../convex/_generated/api";
import schema from "../convex/schema";

const modules = import.meta.glob("../convex/**/*.ts");
const secret = "test-service-secret";
const meta = { fn: "test", runId: "run", step: "evidence", attempt: 1, roundAttempt: 1 };

describe("evidence across round attempts", () => {
  beforeEach(() => { process.env.SERVICE_SECRET = secret; });
  afterEach(() => { delete process.env.SERVICE_SECRET; });

  async function setup() {
    const t = convexTest(schema, modules);
    const token = "token-evidence-aaaaaaaaaaaaaaaaaaaaaaaa";
    const { campaignId } = await t.mutation(api.campaigns.create, { secret, token, seed: "s", mode: "play" });
    const write = (roundAttempt: number, status: "missing" | "observed") => t.mutation(api.evidence.write, {
      secret, campaignId, primitive: 7, status, facts: { roundAttempt },
      runIds: [`run-${roundAttempt}`], meta: { ...meta, roundAttempt },
    });
    const view = () => t.query(api.campaigns.view, { token });
    return { write, view, t, campaignId };
  }

  it("repairs missing with a later observation, retaining both feed events", async () => {
    const { write, view } = await setup();
    await write(1, "missing");
    await write(2, "observed");
    const result = await view();
    expect(result?.evidence).toEqual([{ primitive: 7, status: "observed", facts: { roundAttempt: 2 }, runIds: ["run-2"] }]);
    expect(result?.feed.map((e) => [e.roundAttempt, e.data?.status, e.data?.runIds])).toEqual([
      [1, "missing", ["run-1"]], [2, "observed", ["run-2"]],
    ]);
  });

  it("writes only one event per attempt, even if a step is retried", async () => {
    const { write, view } = await setup();
    await write(1, "missing");
    expect((await write(1, "observed")).applied).toBe(false);
    expect((await view())?.feed).toHaveLength(1);
    expect((await view())?.evidence[0]?.status).toBe("missing");
  });

  it("never downgrades observed evidence on another attempt", async () => {
    const { write, view } = await setup();
    await write(1, "observed");
    expect((await write(2, "missing")).applied).toBe(false);
    expect((await view())?.evidence[0]).toMatchObject({ status: "observed", facts: { roundAttempt: 1 } });
    expect((await view())?.feed).toHaveLength(1);
  });

  it("can repair legacy evidence keyed only by primitive", async () => {
    const { write, view, t, campaignId } = await setup();
    await t.run(async (ctx) => {
      await ctx.db.insert("evidence", { campaignId, primitive: 7, status: "missing", facts: {}, runIds: [], key: "evidence:r7" });
    });
    await write(2, "observed");
    expect((await view())?.evidence).toHaveLength(1);
    expect((await view())?.evidence[0]?.status).toBe("observed");
  });

  it("keeps legacy same-attempt step retries idempotent across a deploy", async () => {
    const { write, view, t, campaignId } = await setup();
    await t.run(async (ctx) => {
      await ctx.db.insert("evidence", { campaignId, primitive: 7, status: "missing", facts: {}, runIds: [], key: "evidence:r7" });
      await ctx.db.insert("runtimeEvents", { campaignId, seq: 1, round: 7, at: 0, source: "inngest", kind: "evidence.written", roundAttempt: 1, key: "evidence:r7", data: { status: "missing", facts: {} } });
      await ctx.db.patch(campaignId, { seq: 1 });
    });
    expect((await write(1, "observed")).applied).toBe(false);
    expect((await view())?.feed).toHaveLength(1);
    expect((await write(2, "observed")).applied).toBe(true);
    expect((await view())?.feed).toHaveLength(2);
    expect((await view())?.evidence[0]?.status).toBe("observed");
  });
});
