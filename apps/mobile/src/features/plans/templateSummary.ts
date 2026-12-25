import { say, sayCount } from "../../i18n/say";

/**
 * One line describing a saved template, whatever kind it is.
 *
 * The three kinds store their contents in different shapes, and every place
 * that listed templates assumed the WORKOUT one — a flat `data.exercises`
 * array. A program keeps its exercises three levels down, in
 * `weeks[].sessions[].exercises[]`, so `data.exercises?.length || 0` reported
 * "0 exercises" for a program that plainly had some. A meal has no exercises
 * at all and reported the same zero.
 *
 * Everything here is COUNTED from what the document actually holds. In
 * particular the week count comes from the stored weeks rather than
 * `durationWeeks`: the two disagree when a coach shortens a program after
 * building it, and the array is the thing that will be assigned.
 */

type TemplateLike = {
  type?: string | null;
  data?: any;
};

/** Exercises anywhere inside a program's week/session tree. */
export const programExerciseCount = (data: any): number => {
  const weeks = Array.isArray(data?.weeks) ? data.weeks : [];
  return weeks.reduce(
    (total: number, week: any) =>
      total +
      (Array.isArray(week?.sessions) ? week.sessions : []).reduce(
        (weekTotal: number, session: any) =>
          weekTotal + (Array.isArray(session?.exercises) ? session.exercises.length : 0),
        0,
      ),
    0,
  );
};

export const programSessionCount = (data: any): number => {
  const weeks = Array.isArray(data?.weeks) ? data.weeks : [];
  return weeks.reduce(
    (total: number, week: any) => total + (Array.isArray(week?.sessions) ? week.sessions.length : 0),
    0,
  );
};

/** "3 weeks · 9 sessions · 27 exercises", "5 exercises", "480 kcal · 40g protein". */
export const templateSummary = (template: TemplateLike): string => {
  const data = template?.data;

  if (template?.type === "program") {
    const weeks = Array.isArray(data?.weeks) ? data.weeks : [];
    if (weeks.length === 0) return say("forms.summary.emptyProgram");
    return [
      sayCount("forms.unit.weeks", weeks.length),
      sayCount("forms.unit.sessions", programSessionCount(data)),
      sayCount("forms.unit.exercises", programExerciseCount(data)),
    ].join(" · ");
  }

  if (template?.type === "meal") {
    const macros = data?.macros ?? {};
    const calories = Math.round(Number(macros.calories) || 0);
    const protein = Math.round(Number(macros.protein) || 0);
    // A meal with no macros says so, rather than claiming "0 kcal" as a fact.
    if (!calories && !protein) return say("forms.summary.noMacros");
    return say("forms.summary.meal", { calories, protein });
  }

  const exercises = Array.isArray(data?.exercises) ? data.exercises.length : 0;
  return exercises === 0 ? say("forms.program.noExercises") : sayCount("forms.unit.exercises", exercises);
};
