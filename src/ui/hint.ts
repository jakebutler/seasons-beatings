/**
 * Read the coach's tip out of a prompt hint, the way a player would: the
 * hint is the text on screen ("Flurry telegraphs high. Coach said: block.",
 * or on a mercy pass "Mercy: the coach says dodge."). Returns the option the
 * hint names, or undefined when it names none. Used by autoplay in the app
 * and by the headless player, which must answer from what is shown.
 */
export function choiceFromHint(
  hint: string | undefined,
  options: readonly { id: string }[],
): string | undefined {
  if (!hint) return undefined;
  const m =
    /(?:Coach said:|coach says)\s+(\w+)/i.exec(hint) ??
    /says\s+(\w+)/i.exec(hint);
  const id = m?.[1]?.toLowerCase();
  if (id && options.some((o) => o.id === id)) return id;
  return undefined;
}
