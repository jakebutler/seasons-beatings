import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { api } from "../convex/_generated/api";
import schema from "../convex/schema";
import { nextMeters } from "../src/domain/meters";

const modules = import.meta.glob("../convex/**/*.ts");
const SECRET = "test-service-secret";
const meta = { fn: "test", runId: "r", step: "work", attempt: 1, roundAttempt: 1 };
const token = "meters-test-token";
async function seed(t: ReturnType<typeof convexTest>, round = 1) {
  const { campaignId } = await t.mutation(api.campaigns.create, { secret: SECRET, token, mode: "play", seed: "s" });
  await t.mutation(api.campaigns.beginRound, { secret: SECRET, campaignId, round, attempt: 1, roundState: {}, meta });
  return campaignId;
}

describe("transactional meter stamps", () => {
  beforeEach(() => { process.env.SERVICE_SECRET = SECRET; });
  afterEach(() => { delete process.env.SERVICE_SECRET; });

  it("a keyed stored hit applies once, and replaying the round resets health once", async () => {
    const t = convexTest(schema, modules);
    const campaignId = await seed(t);
    const args = { secret: SECRET, campaignId, key: "r1-a1-wind-up", expectedRound: 1, expectedAttempt: 1, roundState: { kind: "checkpoint", windUpDone: true, hitCount: 1, followThroughAttempts: 0 }, kind: "step.completed", data: { step: "wind-up", hits: 1, executionAttempt: 1 }, meta };
    expect(await t.mutation(api.campaigns.patchRoundState, args)).toMatchObject({ applied: true });
    expect(await t.mutation(api.campaigns.patchRoundState, args)).toMatchObject({ applied: false });
    const hurt = await t.query(api.campaigns.view, { token });
    expect(hurt?.opponent.health).toBe(20);
    expect(hurt?.feed.filter((e) => e.kind === "step.completed")).toHaveLength(1);
    expect(hurt?.feed.at(-1)).toMatchObject({ health: 20, spirit: 100 });

    await t.mutation(api.campaigns.beginRound, { secret: SECRET, campaignId, round: 1, attempt: 2, roundState: {}, meta: { ...meta, roundAttempt: 2 } });
    const replayed = await t.query(api.campaigns.view, { token });
    expect(replayed?.opponent.health).toBe(100);
    expect(replayed?.feed.filter((e) => e.kind === "round.begun").map((e) => [e.health, e.spirit])).toEqual([[100, 100], [100, 100]]);
    expect(replayed?.feed.find((e) => e.kind === "step.completed")?.health).toBe(20);
  });

  it.each([6, 7, 8, 9, 10, 11])("round %i uses real job event data and repeated start/finish cannot double count", async (round) => {
    const t = convexTest(schema, modules);
    const campaignId = await seed(t, round);
    const kind = ({ 6: "twin", 7: "jab", 8: "charge-release", 9: "clone", 10: "entrance", 11: "combo-batch" } as Record<number, string>)[round]!;
    const jobId = `${campaignId}:r${round}:a1:job`;
    const base = { secret: SECRET, campaignId, jobId, expectedRound: round, expectedAttempt: 1, meta };
    await t.mutation(api.jobs.create, { ...base, roundKey: `${campaignId}:r${round}:a1`, kind, result: { role: "mike", express: true } });
    await t.mutation(api.jobs.start, base);
    await t.mutation(api.jobs.start, base);
    await t.mutation(api.jobs.finish, { ...base, status: "done" });
    await t.mutation(api.jobs.finish, { ...base, status: "done" });
    const view = await t.query(api.campaigns.view, { token });
    const expected = round === 6 || round === 7 ? 84 : round === 9 ? 76 : 20;
    expect(view?.opponent.health).toBe(expected);
    expect(view?.feed.filter((e) => e.kind === "job.started")).toHaveLength(1);
    expect(view?.feed.filter((e) => e.kind === "job.finished")).toHaveLength(1);
    // Each stamped value must be reconstructible from the actual mutation output.
    let meters = { health: 100, spirit: 100 };
    for (const event of view!.feed) {
      meters = nextMeters(meters, event);
      expect(event).toMatchObject(meters);
    }
  });

  it.each(["cancelled", "failed"] as const)("a %s finish never applies contact damage", async (status) => {
    const t = convexTest(schema, modules);
    const campaignId = await seed(t, 6);
    const base = { secret: SECRET, campaignId, jobId: "failed-twin", expectedRound: 6, expectedAttempt: 1, meta };
    await t.mutation(api.jobs.create, { ...base, roundKey: `${campaignId}:r6:a1`, kind: "twin" });
    await t.mutation(api.jobs.finish, { ...base, status });
    expect((await t.query(api.campaigns.view, { token }))?.opponent.health).toBe(100);
  });

  it("missing evidence preserves partial health and observed repair clears it", async () => {
    const t = convexTest(schema, modules);
    const campaignId = await seed(t, 6);
    await t.mutation(api.campaigns.recordStep, { secret: SECRET, campaignId, key: "contact", kind: "job.finished", data: { jobId: "j", kind: "twin", status: "done", endedAt: 1, attempts: 1 }, meta });
    const base = { secret: SECRET, campaignId, primitive: 6, facts: {}, runIds: ["r"], meta };
    await t.mutation(api.evidence.write, { ...base, status: "missing" });
    const missing = await t.query(api.campaigns.view, { token });
    expect(missing?.opponent.health).toBe(84);
    expect(missing?.feed.at(-1)).toMatchObject({ kind: "evidence.written", health: 84, spirit: 100 });
    await t.mutation(api.campaigns.beginRound, { secret: SECRET, campaignId, round: 6, attempt: 2, roundState: {}, meta: { ...meta, roundAttempt: 2 } });
    await t.mutation(api.evidence.write, { ...base, meta: { ...meta, roundAttempt: 2 }, status: "observed" });
    expect((await t.query(api.campaigns.view, { token }))?.feed.at(-1)).toMatchObject({ health: 0, spirit: 100 });
  });

  it.each(["m0", "m1a", "m1b", "m1c", "m3-bell"])("%s campaigns never gain stamps and keep their historical view", async (rulesVersion) => {
    const t = convexTest(schema, modules);
    const { campaignId } = await t.mutation(api.campaigns.create, { secret: SECRET, token, mode: "play", seed: "s" });
    await t.run((ctx) => ctx.db.patch(campaignId, { rulesVersion, spirit: 80 }));
    await t.mutation(api.campaigns.beginRound, { secret: SECRET, campaignId, round: 6, attempt: 1, roundState: {}, meta });
    await t.mutation(api.campaigns.recordStep, { secret: SECRET, campaignId, key: "old-hit", kind: "job.finished", data: { kind: "twin", status: "done" }, meta });
    await t.mutation(api.evidence.write, { secret: SECRET, campaignId, primitive: 6, status: "observed", facts: {}, runIds: ["r"], meta });
    const view = await t.query(api.campaigns.view, { token });
    expect(view?.opponent.health).toBe(Math.round(100 - 5 * 100 / 12));
    expect(view?.spirit).toBe(80);
    for (const event of view!.feed) {
      expect(event).not.toHaveProperty("health");
      expect(event).not.toHaveProperty("spirit");
    }
    const campaign = await t.run((ctx) => ctx.db.get(campaignId));
    expect(campaign).not.toHaveProperty("health");
    expect(campaign?.spirit).toBe(80);
    await t.mutation(api.campaigns.beginRound, { secret: SECRET, campaignId, round: 12, attempt: 1, roundState: {}, meta });
    await t.mutation(api.rounds.santa.commitHug, { secret: SECRET, campaignId, expectedRound: 12, expectedAttempt: 1, meta });
    expect((await t.query(api.campaigns.view, { token }))?.spirit).toBe(100);
  });

  it("a combo aggregate replay after roundState was replaced does not append another event", async () => {
    const t = convexTest(schema, modules);
    const campaignId = await seed(t, 11);
    const args = { secret: SECRET, campaignId, roundKey: `${campaignId}:r11:a1`, eventCount: 5, inputIds: ["a", "b", "c", "d", "e"], expectedRound: 11, expectedAttempt: 1, meta };
    const first = await t.mutation(api.inputs.applyComboBatch, args);
    await t.mutation(api.campaigns.beginRound, { secret: SECRET, campaignId, round: 12, attempt: 1, roundState: {}, meta });
    const again = await t.mutation(api.inputs.applyComboBatch, args);
    expect(again).toMatchObject({ applied: false, eventCount: 5, aggregateWriteAt: first.aggregateWriteAt });
    const view = await t.query(api.campaigns.view, { token });
    expect(view?.feed.filter((event) => event.kind === "batch.aggregate")).toHaveLength(1);
    expect((await t.run((ctx) => ctx.db.get(campaignId)))?.roundState).toEqual({});
  });

  it("the view returns stored values instead of deriving them from round or final evidence", async () => {
    const t = convexTest(schema, modules);
    const campaignId = await seed(t, 6);
    await t.run((ctx) => ctx.db.patch(campaignId, { health: 37, spirit: 61 }));
    const view = await t.query(api.campaigns.view, { token });
    expect(view?.opponent.health).toBe(37);
    expect(view?.spirit).toBe(61);
    expect(view?.feed.at(-1)).toMatchObject({ health: 100, spirit: 100 });
  });

  it("real wrong answers and haymakers apply spirit once; the hug preserves it and completion adds its bonus once", async () => {
    const t = convexTest(schema, modules);
    const campaignId = await seed(t, 4);
    const wrong = { secret: SECRET, campaignId, key: "r4-a1-resolve", expectedRound: 4, expectedAttempt: 1, roundState: { kind: "listener", correct: false }, kind: "step.failed", data: { choice: "dodge", correct: false, wokeBy: "ledger" }, meta };
    await t.mutation(api.campaigns.patchRoundState, wrong);
    await t.mutation(api.campaigns.patchRoundState, wrong);
    expect((await t.query(api.campaigns.view, { token }))?.spirit).toBe(80);
    await t.mutation(api.campaigns.beginRound, { secret: SECRET, campaignId, round: 5, attempt: 1, roundState: {}, meta });
    const windupId = `${campaignId}:r5:a1:windup`;
    await t.mutation(api.rounds.snooze.openWindup, { secret: SECRET, campaignId, windupId, jobId: "haymaker", expectedRound: 5, expectedAttempt: 1, sleepMs: 6000, meta });
    const land = { secret: SECRET, campaignId, windupId, expectedRound: 5, expectedAttempt: 1, meta };
    await t.mutation(api.rounds.snooze.landHaymaker, land);
    await t.mutation(api.rounds.snooze.landHaymaker, land);
    expect((await t.query(api.campaigns.view, { token }))?.spirit).toBe(60);
    await t.mutation(api.campaigns.beginRound, { secret: SECRET, campaignId, round: 12, attempt: 1, roundState: {}, meta });
    const hug = { secret: SECRET, campaignId, expectedRound: 12, expectedAttempt: 1, meta };
    await t.mutation(api.rounds.santa.commitHug, hug);
    await t.mutation(api.rounds.santa.commitHug, hug);
    const hugged = await t.query(api.campaigns.view, { token });
    expect(hugged?.spirit).toBe(60);
    expect(hugged?.feed.at(-1)).toMatchObject({ kind: "hug.committed", health: 100, spirit: 60 });
    await t.mutation(api.campaigns.completeCampaign, { secret: SECRET, campaignId, meta });
    await t.mutation(api.campaigns.completeCampaign, { secret: SECRET, campaignId, meta });
    const completed = await t.query(api.campaigns.view, { token });
    expect(completed?.spirit).toBe(80);
    expect(completed?.feed.at(-1)).toMatchObject({ kind: "campaign.completed", health: 100, spirit: 80 });
  });
});
