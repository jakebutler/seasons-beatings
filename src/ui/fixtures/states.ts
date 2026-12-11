export const fightStates = [
  "corner-play",
  "corner-autoplay",
  "prompt",
  "mash",
  "alarm",
  "watch",
  "receipt",
] as const;
export const sceneStates = [
  "first-bell",
  "twins-midfight",
  "ko",
  "contained",
  "cleared",
  "dodge",
] as const;
export const statusStates = [
  "abandoned-idle",
  "abandoned-outage",
  "connection-lost",
  "input-rejected",
  "capacity",
  "rate-limit",
] as const;
export type FixtureState =
  | (typeof fightStates)[number]
  | (typeof sceneStates)[number]
  | (typeof statusStates)[number];
export type CampaignState = Exclude<FixtureState, "capacity" | "rate-limit">;

export function isFixtureState(state: string): state is FixtureState {
  return [...fightStates, ...sceneStates, ...statusStates].some(
    (name) => name === state,
  );
}
