/** Typed roundState unions. Rounds 7, 8, 11, 12 remain stubs until later M1. */

export type PromptOption = { id: string; label: string };

export type PromptState = {
  promptId: string;
  options: PromptOption[];
  hint?: string;
  openedAt: number;
  answer?: {
    choice: string;
    inputId: string;
    at: number;
  };
};

export type Round1State = {
  kind: "checkpoint";
  windUpDone: boolean;
  hitCount: number;
  followThroughAttempts: number;
};

export type Round2State = {
  kind: "hardstop";
  prompt?: PromptState;
  childRunId?: string;
  onFailureRecorded: boolean;
  disqualified: boolean;
};

export type CoachTip = "block" | "dodge";

export type Round3State = {
  kind: "delegato";
  tip?: CoachTip;
  childRunId?: string;
  childAttempts: number;
};

export type Round4State = {
  kind: "listener";
  telegraph: "high" | "low";
  tip: CoachTip;
  prompt?: PromptState;
  correct?: boolean;
  waitStartedAt?: number;
  waitEndedAt?: number;
  matchedEventId?: string;
  timedOut?: boolean;
  /** How waitForEvent resolved for the answering chunk. */
  wokeBy?: "event" | "ledger";
};

export type WindupStatus =
  | "pending"
  | "cancelled"
  | "landed"
  | "cancel-confirmed";

export type Round5State = {
  kind: "snooze";
  windupId: string;
  jobId: string;
  windupStatus: WindupStatus;
  openedAt: number;
  landsAt: number;
  cancelledAt?: number;
  confirmedAt?: number;
  landedAt?: number;
  damage?: number;
  cancelledRunId?: string;
  landedRunId?: string;
};

export type Round6State = {
  kind: "twins";
  roundKey: string;
  jobIds: string[];
};

export type Round9State = {
  kind: "carl";
  roundKey: string;
  jobIds: string[];
  failingClone: number;
};

export type Round10State = {
  kind: "queue";
  roundKey: string;
  prompt?: PromptState;
  express?: boolean;
  jobIds?: string[];
};

export type MashKind = "jab" | "charge" | "combo";

/** Shared mash-window fields for rounds 7, 8 and 11. */
export type InputWindow = {
  kind: MashKind;
  cap: number;
  accepted: number;
  openedAt: number;
  closesAt: number;
  closed: boolean;
  roundKey: string;
};

export type Round7State = {
  kind: "dasher";
  roundKey: string;
  window: InputWindow;
};

export type Round8State = {
  kind: "kraken";
  roundKey: string;
  window: InputWindow;
  /** Running charge count carried on each event (debounce sees only the last). */
  count: number;
  releaseJobId: string;
};

export type Round11State = {
  kind: "cassidy";
  roundKey: string;
  window: InputWindow;
  /** Accepted combo inputIds (order not relied on for the batch). */
  inputIds: string[];
  batchJobId: string;
  /** Set when the aggregate write lands (idempotent key). */
  aggregateWriteAt?: number;
  aggregateEventCount?: number;
};

export type PepVariant = "classic" | "warm";

export type Round12State = {
  kind: "santa";
  prompt?: PromptState;
  variant?: PepVariant;
  pepTalk?: string;
  hugged?: boolean;
};

export type RoundState =
  | Round1State
  | Round2State
  | Round3State
  | Round4State
  | Round5State
  | Round6State
  | Round7State
  | Round8State
  | Round9State
  | Round10State
  | Round11State
  | Round12State
  | Record<string, never>;

export const ILLEGAL_MOVES: PromptOption[] = [
  { id: "left-hook", label: "Left hook" },
  { id: "right-cross", label: "Right cross" },
];

export const BLOCK_DODGE: PromptOption[] = [
  { id: "block", label: "Block" },
  { id: "dodge", label: "Dodge" },
];

export const QUEUE_LANE: PromptOption[] = [
  { id: "standard", label: "Standard entrance" },
  { id: "express", label: "Express lane" },
];

export const ULTIMATE_APPROVE: PromptOption[] = [
  { id: "approve", label: "Approve the mystery move" },
  { id: "hesitate", label: "Hesitate" },
];

/** Caps from TECHNICAL_DESIGN. */
export const JAB_CAP = 6;
export const CHARGE_CAP = 12;
export const COMBO_CAP = 5;

export const CLASSIC_PEP =
  "This is it, kid. Everything you've got. One move. Make it count.";
export const WARM_PEP =
  "Look at him, kid. Nobody's hugged that robot in years. You know what to do.";
