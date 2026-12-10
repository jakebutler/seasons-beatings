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

/** Placeholders so later rounds can extend without reshaping the union. */
export type RoundLaterState = {
  kind: "dasher" | "kraken" | "cassidy" | "santa";
};

export type RoundState =
  | Round1State
  | Round2State
  | Round3State
  | Round4State
  | Round5State
  | Round6State
  | Round9State
  | Round10State
  | RoundLaterState
  | Record<string, never>;

export const ILLEGAL_MOVES: PromptOption[] = [
  { id: "low-blow", label: "Low blow" },
  { id: "rabbit-punch", label: "Rabbit punch" },
];

export const BLOCK_DODGE: PromptOption[] = [
  { id: "block", label: "Block" },
  { id: "dodge", label: "Dodge" },
];

export const QUEUE_LANE: PromptOption[] = [
  { id: "standard", label: "Standard entrance" },
  { id: "express", label: "Express lane" },
];
