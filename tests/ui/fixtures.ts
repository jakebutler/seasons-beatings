import type { CampaignView, RuntimeFeedEvent } from "@/src/ui/types";

let at = 1_000;

export function ev(
  seq: number,
  round: number,
  kind: string,
  extra: Partial<RuntimeFeedEvent> = {},
): RuntimeFeedEvent {
  at += 10;
  return { seq, at, round, source: "inngest", kind, ...extra };
}

export function makeView(over: Partial<CampaignView> = {}): CampaignView {
  return {
    status: "active",
    mode: "autoplay",
    round: 1,
    attempt: 1,
    mercy: false,
    spirit: 100,
    opponent: {
      id: "frank-n-checkpoint",
      name: "Frank N. Checkpoint",
      health: 100,
    },
    control: { type: "watch" },
    feed: [],
    evidence: [],
    ...over,
  } as CampaignView;
}
