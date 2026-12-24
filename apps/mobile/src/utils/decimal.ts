/**
 * Reading a number the way people here type it.
 *
 * French keyboards write 62,5 and Arabic ones ٦٢٫٥. `Number("62,5")` is NaN, so
 * those entries were refused, saved as 0, or stored as NaN depending on the
 * screen.
 */
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

const toAsciiNumber = (text: string): string =>
  text
    .trim()
    .replace(/[٠-٩]/g, (digit) => String(ARABIC_DIGITS.indexOf(digit)))
    .replace(/[,٫]/g, ".");

/** The number typed, or null when it is empty or not a plain positive number. */
export const parseDecimal = (text: string): number | null => {
  const ascii = toAsciiNumber(text);
  if (!/^(\d+\.?\d*|\.\d+)$/.test(ascii)) return null;
  return Number(ascii);
};
