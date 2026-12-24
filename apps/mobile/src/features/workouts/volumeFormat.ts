/**
 * Session volume, short enough to fit a third of the screen.
 *
 * Volume is the one live stat with no upper bound: sets multiply weight by
 * reps, so a normal session reaches four digits and a heavy one reaches five.
 * The stat card is a fixed third of the row, and the full number stopped
 * fitting long before it stopped being useful — it was rendering as "30…",
 * which is worse than a rounded figure because a truncated number still looks
 * like a number.
 *
 * Compact above a thousand, exact below it. Nobody reads live session volume
 * to the kilogram; they read it to know roughly how much work is done.
 */

/** "300", "4.5k", "12k". Never wider than five characters. */
export const formatVolume = (kg: number | null | undefined): string => {
  if (typeof kg !== "number" || !Number.isFinite(kg) || kg <= 0) return "0";

  /*
   * Rounded BEFORE the threshold test. Checking first would send 999.6 down
   * the exact branch, which then rounds to "1000" — the four-digit string this
   * function exists to avoid.
   */
  const rounded = Math.round(kg);
  if (rounded < 1000) return String(rounded);

  const thousands = rounded / 1000;

  /*
   * One decimal below 10k, none above.
   *
   * "9.7k" is a meaningful distinction at that scale; "24.3k" is noise in a
   * glanceable stat, and the extra glyph is exactly what costs the fit.
   */
  if (thousands < 10) {
    const oneDecimal = Math.round(thousands * 10) / 10;
    // `4.0k` reads as false precision. Trailing zero dropped.
    return Number.isInteger(oneDecimal) ? `${oneDecimal}k` : `${oneDecimal}k`.replace(/\.0k$/, "k");
  }

  return `${Math.round(thousands)}k`;
};
