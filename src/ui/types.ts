export type CampaignControl =
  | { type: "watch" }
  | {
      /** The workflow is waiting (step.waitForEvent) for the bell. */
      type: "bell";
      /** The round that starts when the bell is rung. */
      forRound: number;
      openedAt: number;
      enabledAt: number;
      /** When the workflow stops waiting and starts the round anyway. */
      closesAt: number;
    }
  | {
      type: "prompt";
      options: { id: string; label: string }[];
      hint?: string;
      enabledAt: number;
    }
  | {
      type: "mash";
      kind: "jab" | "charge" | "combo";
      accepted: number;
      cap: number;
      closesAt?: number;
    }
  | { type: "cancel"; landsAt: number }
  | { type: "react" };

export type RuntimeFeedEvent = {
  seq: number;
  at: number;
  round: number;
  source: "app" | "inngest";
  kind: string;
  fn?: string;
  runId?: string;
  step?: string;
  attempt?: number;
  roundAttempt?: number;
  health?: number;
  spirit?: number;
  data?: Record<string, unknown>;
};

export type CampaignJob = {
  jobId: string;
  roundKey: string;
  kind: string;
  lane?: string;
  status: "pending" | "running" | "done" | "cancelled" | "failed";
  startedAt?: number;
  endedAt?: number;
  runId?: string;
  attempts: number;
  result?: Record<string, unknown>;
};

export type CampaignInputRow = {
  inputId: string;
  round: number;
  kind: string;
  status: "accepted" | "applied" | "superseded" | "rejected";
  payload?: Record<string, unknown>;
};

export type CampaignView = {
  status: "active" | "completed" | "abandoned";
  abandonedReason?: "idle" | "outage";
  mode: "play" | "autoplay";
  round: number;
  attempt: number;
  mercy: boolean;
  spirit: number;
  opponent: { id: string; name: string; health: number };
  control: CampaignControl;
  feed: RuntimeFeedEvent[];
  evidence: {
    primitive: number;
    status: "observed" | "missing";
    facts: Record<string, unknown>;
    runIds: string[];
  }[];
  jobs?: CampaignJob[];
  inputs?: CampaignInputRow[];
  finale?: {
    variant: "classic" | "warm";
    pepTalk: string;
    reaction?: "loved" | "humbug";
  };
  scores?: Array<{ name: string; value: unknown; at: number }>;
  coachTip?: "block" | "dodge";
  runId?: string;
  createdAt?: number;
  huggedAt?: number;
};

export type FighterPose =
  | "idle"
  | "windup"
  | "block"
  | "dodge"
  | "attack"
  | "hit"
  | "defeated"
  | "hug";

export type PunchStartError =
  | { kind: "capacity" }
  | { kind: "rate" }
  | { kind: "network"; message: string }
  | { kind: "other"; message: string };
