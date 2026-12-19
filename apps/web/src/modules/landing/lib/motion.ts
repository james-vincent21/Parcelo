/**
 * Animation delay offset by --intro, the length of the intro splash (0s when
 * there is none). Use for every hero entrance delay set inline.
 */
export const introDelay = (ms: number) => ({
  animationDelay: `calc(var(--intro, 0s) + ${ms}ms)`,
});
