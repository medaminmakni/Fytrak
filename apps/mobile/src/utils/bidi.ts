/**
 * Keeps signs, numbers and symbols in their written order inside Arabic text.
 * Without the isolate marks, "8 × 60" and "-0.7" are shown the other way round.
 */
export const keepOrder = (text: string): string => `\u2066${text}\u2069`;
