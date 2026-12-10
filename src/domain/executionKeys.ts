/**
 * Stable execution-log keys shared by step bodies and evidence close steps.
 * Rounds 5–12 should reuse these helpers (or the same naming pattern).
 */

export function windUpKey(campaignId: string, attempt: number): string {
  return `${campaignId}:r1:a${attempt}:wind-up`;
}

export function followThroughKey(campaignId: string, attempt: number): string {
  return `${campaignId}:r1:a${attempt}:follow-through`;
}

export function checkNaughtyListKey(
  campaignId: string,
  round: number,
  attempt: number,
): string {
  return `${campaignId}:r${round}:a${attempt}:check-naughty-list`;
}

export function consultPlaybookKey(
  campaignId: string,
  attempt: number,
): string {
  return `${campaignId}:r3:a${attempt}:consult-playbook`;
}

export function parentInvokeKey(
  campaignId: string,
  round: number,
  attempt: number,
): string {
  return `${campaignId}:r${round}:a${attempt}:invoke`;
}

export function jobWorkKey(jobId: string): string {
  return `job-work:${jobId}`;
}

export function clonePunchKey(jobId: string): string {
  return `clone-punch:${jobId}`;
}

export function batchAggregateKey(roundKey: string): string {
  return `batch-aggregate:${roundKey}`;
}

export function pepTalkKey(campaignId: string, variant: string): string {
  return `${campaignId}:r12:pep:${variant}`;
}

export function hugKey(campaignId: string): string {
  return `${campaignId}:r12:hug`;
}
