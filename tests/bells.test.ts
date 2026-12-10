import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { api } from "../convex/_generated/api";
import schema from "../convex/schema";
import { BELL_WAIT_MS, bellIdFor } from "../src/domain/bell";

const modules = import.meta.glob("../convex/**/*.ts");
const SECRET = "test-service-secret";
const TOKEN = "token-bell-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const META = { fn: "holiday-punch", runId: "run-1", step: "bell-r1-open", attempt: 1, roundAttempt: 1 };

async function seed(t: ReturnType<typeof convexTest>) {
  const { campaignId } = await t.mutation(api.campaigns.create, {
    secret: SECRET,
    token: TOKEN,
    mode: "play",
    seed: "seed-bell",
  });
  await t.mutation(api.campaigns.startCampaign, {
    secret: SECRET,
    campaignId,
    meta: { ...META, step: "start" },
  });
  return campaignId;
}

const view = (t: ReturnType<typeof convexTest>) =>
  t.query(api.campaigns.view, { token: TOKEN });

describe("the bell between rounds", () => {
  beforeEach(() => {
    process.env.SERVICE_SECRET = SECRET;
  });
  afterEach(() => {
    delete process.env.SERVICE_SECRET;
  });

  it("opens once, shows as the control, and is idempotent for a retried step", async () => {
    const t = convexTest(schema, modules);
    const campaignId = await seed(t);
    const bellId = bellIdFor(campaignId, 1);

    const first = await t.mutation(api.bells.openBell, {
      secret: SECRET,
      campaignId,
      bellId,
      forRound: 1,
      meta: META,
    });
    expect(first).toMatchObject({ applied: true, waiting: true });

    const again = await t.mutation(api.bells.openBell, {
      secret: SECRET,
      campaignId,
      bellId,
      forRound: 1,
      meta: META,
    });
    expect(again).toMatchObject({ applied: false, waiting: true });

    const v = await view(t);
    expect(v?.control).toMatchObject({ type: "bell", forRound: 1 });
    const control = v!.control as { openedAt: number; enabledAt: number; closesAt: number };
    expect(control.enabledAt).toBeGreaterThan(control.openedAt);
    expect(control.closesAt).toBe(control.openedAt + BELL_WAIT_MS);
    expect(v!.feed.filter((e) => e.kind === "bell.opened")).toHaveLength(1);
    expect(v!.feed.find((e) => e.kind === "bell.opened")).toMatchObject({
      round: 1,
      data: { bellId, forRound: 1 },
    });
  });

  it("a ring writes the ledger, returns one event, and repeats safely by inputId", async () => {
    const t = convexTest(schema, modules);
    const campaignId = await seed(t);
    const bellId = bellIdFor(campaignId, 1);
    await t.mutation(api.bells.openBell, { secret: SECRET, campaignId, bellId, forRound: 1, meta: META });

    const before = await t.mutation(api.bells.readBell, { secret: SECRET, campaignId, bellId });
    expect(before).toMatchObject({ rung: false, gone: false });

    const inputId = "22222222-2222-4222-8222-222222222222";
    const ring = await t.mutation(api.inputs.accept, {
      secret: SECRET,
      token: TOKEN,
      inputId,
      kind: "bell",
    });
    expect(ring).toEqual({
      status: "accepted",
      events: [
        {
          name: "game/bell.rung",
          data: { campaignId, bellId },
          id: `game/bell.rung:${bellId}`,
        },
      ],
    });

    const replay = await t.mutation(api.inputs.accept, {
      secret: SECRET,
      token: TOKEN,
      inputId,
      kind: "bell",
    });
    expect(replay).toEqual(ring);

    const second = await t.mutation(api.inputs.accept, {
      secret: SECRET,
      token: TOKEN,
      inputId: "33333333-3333-4333-8333-333333333333",
      kind: "bell",
    });
    expect(second).toEqual({ status: "not-open" });

    const after = await t.mutation(api.bells.readBell, { secret: SECRET, campaignId, bellId });
    expect(after).toMatchObject({ rung: true, gone: false });

    const v = await view(t);
    expect(v?.control.type).not.toBe("bell");
    expect(
      v!.feed.filter((e) => e.kind === "input.accepted" && e.data?.kind === "bell"),
    ).toHaveLength(1);
    expect(v!.inputs.filter((i) => i.kind === "bell")).toHaveLength(1);
  });

  it("rejects a ring when no bell is open", async () => {
    const t = convexTest(schema, modules);
    await seed(t);
    const res = await t.mutation(api.inputs.accept, {
      secret: SECRET,
      token: TOKEN,
      inputId: "44444444-4444-4444-8444-444444444444",
      kind: "bell",
    });
    expect(res).toEqual({ status: "not-open" });
  });

  it("a bell nobody rings is closed once and stops being the control", async () => {
    const t = convexTest(schema, modules);
    const campaignId = await seed(t);
    const bellId = bellIdFor(campaignId, 1);
    await t.mutation(api.bells.openBell, { secret: SECRET, campaignId, bellId, forRound: 1, meta: META });

    const closeMeta = { ...META, step: "bell-r1-close" };
    const closed = await t.mutation(api.bells.closeBell, { secret: SECRET, campaignId, bellId, meta: closeMeta });
    expect(closed).toMatchObject({ applied: true });
    const again = await t.mutation(api.bells.closeBell, { secret: SECRET, campaignId, bellId, meta: closeMeta });
    expect(again).toMatchObject({ applied: false });

    const v = await view(t);
    expect(v?.control.type).not.toBe("bell");
    expect(v!.feed.filter((e) => e.kind === "bell.timeout")).toHaveLength(1);

    const late = await t.mutation(api.inputs.accept, {
      secret: SECRET,
      token: TOKEN,
      inputId: "55555555-5555-4555-8555-555555555555",
      kind: "bell",
    });
    expect(late).toEqual({ status: "not-open" });
  });

  it("closing does nothing to a bell that was rung", async () => {
    const t = convexTest(schema, modules);
    const campaignId = await seed(t);
    const bellId = bellIdFor(campaignId, 1);
    await t.mutation(api.bells.openBell, { secret: SECRET, campaignId, bellId, forRound: 1, meta: META });
    await t.mutation(api.inputs.accept, {
      secret: SECRET,
      token: TOKEN,
      inputId: "66666666-6666-4666-8666-666666666666",
      kind: "bell",
    });
    const closed = await t.mutation(api.bells.closeBell, {
      secret: SECRET,
      campaignId,
      bellId,
      meta: { ...META, step: "bell-r1-close" },
    });
    expect(closed).toMatchObject({ applied: false });
    const v = await view(t);
    expect(v!.feed.some((e) => e.kind === "bell.timeout")).toBe(false);
  });

  it("does not open on a campaign that is no longer active, and reports it gone", async () => {
    const t = convexTest(schema, modules);
    const campaignId = await seed(t);
    await t.mutation(api.campaigns.abandonCampaign, {
      secret: SECRET,
      campaignId,
      reason: "idle",
      meta: { ...META, step: "abandon" },
    });
    const bellId = bellIdFor(campaignId, 2);
    const opened = await t.mutation(api.bells.openBell, { secret: SECRET, campaignId, bellId, forRound: 2, meta: META });
    expect(opened).toMatchObject({ applied: false, waiting: false });
    const read = await t.mutation(api.bells.readBell, { secret: SECRET, campaignId, bellId });
    expect(read).toMatchObject({ rung: false, gone: true });
  });
});
