import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  PROGRAM_BUILDER_DRAFT_VERSION,
  parseProgramBuilderDraft,
  programBuilderDraftKey,
  type ProgramBuilderDraftV1,
} from "./programBuilderDraft";

/**
 * The storage side of the builder draft.
 *
 * Kept apart from `programBuilderDraft.ts` so the parsing and copy stay pure and
 * reachable from the logic harness, which cannot import AsyncStorage. Every
 * function here is a thin wrapper; all the judgement lives in the pure module.
 *
 * NOTHING HERE EVER THROWS INTO THE BUILDER. A draft is a convenience — losing
 * one costs the coach a re-type, while an exception during autosave would lose
 * the session they are in the middle of. Failures are reported by return value.
 */

export const loadProgramBuilderDraft = async (
  coachId: string,
  traineeId: string,
): Promise<ProgramBuilderDraftV1 | null> => {
  if (!coachId || !traineeId) return null;
  try {
    const raw = await AsyncStorage.getItem(programBuilderDraftKey(coachId, traineeId));
    // Untrusted content: the parser rejects another coach/client pair, an
    // unknown version, or a shape that would crash the builder.
    return parseProgramBuilderDraft(raw, coachId, traineeId);
  } catch (error) {
    console.warn("[ProgramBuilderDraft] Could not read draft:", error);
    return null;
  }
};

/** Returns false when the write failed, so the header can stay "unsaved". */
export const saveProgramBuilderDraft = async (
  draft: Omit<ProgramBuilderDraftV1, "version" | "updatedAtMillis">,
): Promise<boolean> => {
  if (!draft?.coachId || !draft?.traineeId) return false;
  try {
    const payload: ProgramBuilderDraftV1 = {
      ...draft,
      version: PROGRAM_BUILDER_DRAFT_VERSION,
      updatedAtMillis: Date.now(),
    };
    await AsyncStorage.setItem(
      programBuilderDraftKey(draft.coachId, draft.traineeId),
      JSON.stringify(payload),
    );
    return true;
  } catch (error) {
    /*
     * Reported, not thrown, and NOT silently swallowed either: the caller keeps
     * the "Unsaved changes" chip visible, which is the honest state. Claiming
     * "Autosaved" over a failed write is how a coach loses an evening's work
     * and finds out on the next launch.
     */
    console.warn("[ProgramBuilderDraft] Could not save draft:", error);
    return false;
  }
};

export const clearProgramBuilderDraft = async (
  coachId: string,
  traineeId: string,
): Promise<boolean> => {
  if (!coachId || !traineeId) return false;
  try {
    await AsyncStorage.removeItem(programBuilderDraftKey(coachId, traineeId));
    return true;
  } catch (error) {
    console.warn("[ProgramBuilderDraft] Could not clear draft:", error);
    return false;
  }
};
