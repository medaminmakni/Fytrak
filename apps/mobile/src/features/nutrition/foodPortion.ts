/**
 * How much of a food was eaten.
 *
 * Packaged foods are published per 100 g. Those figures used to go straight
 * into the log, so a 250 g plate was recorded as 100 g and the coach read less
 * than half of what the client ate.
 */
export type PortionBase = "100g" | "serving";

type Macros = { calories: number; protein: number; carbs: number; fats: number };

/** The amount the published figures describe, and so the starting amount. */
export const baseAmount = (base: PortionBase): number => (base === "100g" ? 100 : 1);

export const macrosForAmount = (food: Macros, base: PortionBase, amount: number): Macros => {
  const factor = amount / baseAmount(base);
  const scale = (value: number) => Math.round((value || 0) * factor);
  return {
    calories: scale(food.calories),
    protein: scale(food.protein),
    carbs: scale(food.carbs),
    fats: scale(food.fats),
  };
};
