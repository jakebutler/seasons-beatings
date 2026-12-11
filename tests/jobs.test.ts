import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { api } from "../convex/_generated/api";
import schema from "../convex/schema";

const modules = import.meta.glob("../convex/**/*.ts");
const SECRET = "test-service-secret";

const meta = {
  fn: "test",
  runId: "run-1",
  step: "s",
  attempt: 1,
  roundAttempt: 1,
};

async function seed(t: ReturnType<typeof convexTest>, round = 6, attempt = 1) {
  const { campaignId } = await t.mutation(api.campaigns.create, {
    secret: SECRET,
    token: `token-jobs-${round}-${attempt}-aaaaaaaaaaaaaaaaaaaa`,
    mode: "play",
    seed: "s",
  });
  await t.mutation(api.campaigns.beginRound, {
    secret: SECRET,
    campaignId,
    round,
    attempt,
    roundState: {},
    meta,
  });
  return campaignId;
}

describe("job ledger", () => {
  beforeEach(() => {
    process.env.SERVICE_SECRET = SECRET;
  });
  afterEach(() => {
    delete process.env.SERVICE_SECRET;
  });

  it("create is idempotent by jobId", async () => {
    const t = convexTest(schema, modules);
    const campaignId = await seed(t);
    const first = await t.mutation(api.jobs.create, {
      secret: SECRET,
      campaignId,
      jobId: "j1",
      roundKey: `${campaignId}:r6:a1`,
      kind: "twin",
      lane: "left",
      expectedRound: 6,
      expectedAttempt: 1,
      meta,
    });
    expect(first.applied).toBe(true);

    const second = await t.mutation(api.jobs.create, {
      secret: SECRET,
      campaignId,
      jobId: "j1",
      roundKey: `${campaignId}:r6:a1`,
      kind: "twin",
      lane: "left",
      expectedRound: 6,
      expectedAttempt: 1,
      meta,
    });
    expect(second.applied).toBe(false);
    expect(second.status).toBe("pending");
  });

  it("finish reports roundComplete exactly once, including a repeated final call", async () => {
    const t = convexTest(schema, modules);
    const campaignId = await seed(t);
    const roundKey = `${campaignId}:r6:a1`;

    for (const jobId of ["a", "b"]) {
      await t.mutation(api.jobs.create, {
        secret: SECRET,
        campaignId,
        jobId,
        roundKey,
        kind: "twin",
        expectedRound: 6,
        expectedAttempt: 1,
        meta,
      });
    }

    const first = await t.mutation(api.jobs.finish, {
      secret: SECRET,
      campaignId,
      jobId: "a",
      status: "done",
      expectedRound: 6,
      expectedAttempt: 1,
      meta: { ...meta, runId: "run-a" },
    });
    expect(first.roundComplete).toBe(false);

    const completing = await t.mutation(api.jobs.finish, {
      secret: SECRET,
      campaignId,
      jobId: "b",
      status: "done",
      expectedRound: 6,
      expectedAttempt: 1,
      meta: { ...meta, runId: "run-b" },
    });
    expect(completing.roundComplete).toBe(true);

    const repeat = await t.mutation(api.jobs.finish, {
      secret: SECRET,
      campaignId,
      jobId: "b",
      status: "done",
      expectedRound: 6,
      expectedAttempt: 1,
      meta: { ...meta, runId: "run-b" },
    });
    expect(repeat.roundComplete).toBe(true);

    const other = await t.mutation(api.jobs.finish, {
      secret: SECRET,
      campaignId,
      jobId: "a",
      status: "done",
      expectedRound: 6,
      expectedAttempt: 1,
      meta: { ...meta, runId: "run-a" },
    });
    expect(other.roundComplete).toBe(false);

    const closed = await t.mutation(api.jobs.closeRound, {
      secret: SECRET,
      campaignId,
      roundKey,
    });
    expect(closed.roundComplete).toBe(true);
    expect(closed.jobCount).toBe(2);
  });
});

describe("cancel / land race", () => {
  beforeEach(() => {
    process.env.SERVICE_SECRET = SECRET;
  });
  afterEach(() => {
    delete process.env.SERVICE_SECRET;
  });

  async function openWindup(t: ReturnType<typeof convexTest>) {
    const campaignId = await seed(t, 5, 1);
    const windupId = `${campaignId}:r5:a1:windup`;
    const jobId = `${campaignId}:r5:a1:haymaker`;
    await t.mutation(api.jobs.create, {
      secret: SECRET,
      campaignId,
      jobId,
      roundKey: `${campaignId}:r5:a1`,
      kind: "haymaker",
      expectedRound: 5,
      expectedAttempt: 1,
      meta,
    });
    await t.mutation(api.rounds.snooze.openWindup, {
      secret: SECRET,
      campaignId,
      windupId,
      jobId,
      expectedRound: 5,
      expectedAttempt: 1,
      sleepMs: 6000,
      meta,
    });
    return { campaignId, windupId, jobId };
  }

  it("cancel then land: cancel wins, land is a no-op", async () => {
    const t = convexTest(schema, modules);
    const { campaignId, windupId } = await openWindup(t);

    const cancel = await t.mutation(api.rounds.snooze.cancelWindup, {
      secret: SECRET,
      campaignId,
      windupId,
      expectedRound: 5,
      expectedAttempt: 1,
      source: "input",
    });
    expect(cancel.ok).toBe(true);

    const land = await t.mutation(api.rounds.snooze.landHaymaker, {
      secret: SECRET,
      campaignId,
      windupId,
      expectedRound: 5,
      expectedAttempt: 1,
      meta,
    });
    expect(land.landed).toBe(false);
  });

  it("land then cancel: land wins, cancel is a no-op", async () => {
    const t = convexTest(schema, modules);
    const { campaignId, windupId } = await openWindup(t);

    const land = await t.mutation(api.rounds.snooze.landHaymaker, {
      secret: SECRET,
      campaignId,
      windupId,
      expectedRound: 5,
      expectedAttempt: 1,
      meta,
    });
    expect(land.landed).toBe(true);
    expect(land.damage).toBe(1);

    const cancel = await t.mutation(api.rounds.snooze.cancelWindup, {
      secret: SECRET,
      campaignId,
      windupId,
      expectedRound: 5,
      expectedAttempt: 1,
      source: "input",
    });
    expect(cancel.ok).toBe(false);
    if (!cancel.ok) {
      expect(cancel.reason).toBe("already-landed");
    }
  });

  it("cancel input accepted only while windup is pending", async () => {
    const t = convexTest(schema, modules);
    const { windupId } = await openWindup(t);
    const token = `token-jobs-5-1-aaaaaaaaaaaaaaaaaaaa`;

    const first = await t.mutation(api.inputs.accept, {
      secret: SECRET,
      token,
      inputId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      kind: "cancel",
    });
    expect(first.status).toBe("accepted");
    if (first.status === "accepted") {
      expect(first.events[0]?.name).toBe("game/windup.cancelled");
      expect(first.events[0]?.data.windupId).toBe(windupId);
    }

    const second = await t.mutation(api.inputs.accept, {
      secret: SECRET,
      token,
      inputId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      kind: "cancel",
    });
    expect(second.status).toBe("not-open");
  });
});

describe("self-contained job feed events", () => {
  beforeEach(() => { process.env.SERVICE_SECRET = SECRET; });
  afterEach(() => { delete process.env.SERVICE_SECRET; });

  it("includes stored kind, lane and role on start and the final result role on finish", async () => {
    const t = convexTest(schema, modules);
    const campaignId = await seed(t, 10);
    await t.mutation(api.jobs.create, { secret: SECRET, campaignId, jobId: "entrance", roundKey: `${campaignId}:r10:a1`, kind: "entrance", lane: "ring", result: { role: "mike" }, expectedRound: 10, expectedAttempt: 1, meta });
    await t.mutation(api.jobs.start, { secret: SECRET, campaignId, jobId: "entrance", expectedRound: 10, expectedAttempt: 1, meta });
    await t.mutation(api.jobs.finish, { secret: SECRET, campaignId, jobId: "entrance", status: "done", result: { role: "courtier" }, expectedRound: 10, expectedAttempt: 1, meta });
    const view = await t.query(api.campaigns.view, { token: "token-jobs-10-1-aaaaaaaaaaaaaaaaaaaa" });
    expect(view?.feed.find((e) => e.kind === "job.started")?.data).toMatchObject({ kind: "entrance", lane: "ring", role: "mike" });
    expect(view?.feed.find((e) => e.kind === "job.finished")?.data).toMatchObject({ kind: "entrance", lane: "ring", role: "courtier" });
  });

  it("preserves a stored role when finish supplies no result", async () => {
    const t = convexTest(schema, modules);
    const campaignId = await seed(t);
    await t.mutation(api.jobs.create, { secret: SECRET, campaignId, jobId: "stored", roundKey: `${campaignId}:r6:a1`, kind: "twin", result: { role: "left" }, expectedRound: 6, expectedAttempt: 1, meta });
    await t.mutation(api.jobs.finish, { secret: SECRET, campaignId, jobId: "stored", status: "done", expectedRound: 6, expectedAttempt: 1, meta });
    const view = await t.query(api.campaigns.view, { token: "token-jobs-6-1-aaaaaaaaaaaaaaaaaaaa" });
    expect(view?.feed.find((e) => e.kind === "job.finished")?.data).toMatchObject({ kind: "twin", role: "left" });
  });
});
