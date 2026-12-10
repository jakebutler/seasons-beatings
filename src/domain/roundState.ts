/** Typed roundState unions. Rounds 5–12 are stubs until M1b. */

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

/** Placeholders so later rounds can extend without reshaping the union. */
export type RoundLaterState = {
  kind:
    | "snooze"
    | "twins"
    | "dasher"
    | "kraken"
    | "carl"
    | "queue"
    | "cassidy"
    | "santa";
};

export type RoundState =
  | Round1State
  | Round2State
  | Round3State
  | Round4State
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
