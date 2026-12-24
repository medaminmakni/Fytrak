import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  type TextInputProps,
  type StyleProp,
  type TextStyle,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { colors } from "../theme/colors";
import { radius, spacing, typography } from "../theme/tokens";
import { ToastService } from "./Toast";
import type { WorkoutSet, WorkoutSetType } from "../types/domain";
import { parseRpeInput } from "../features/workouts/workoutPerformance";
import { parseDecimal } from "../utils/decimal";

interface WorkoutSetRowProps {
  set: WorkoutSet;
  sIdx: number;
  type: WorkoutSetType;
  /**
   * The first incomplete set: the one being worked right now.
   *
   * Every row looked identical before, so on a five-set exercise the trainee had
   * to re-find their place after every rest. The design tints exactly one.
   */
  isActive?: boolean;
  /**
   * `log` is a trainee recording what they DID: it completes, it takes an RPE,
   * and a finished set locks. `prescribe` is a coach writing what they are
   * ASKING for: there is nothing to complete, nothing to rate, and no set is
   * ever locked.
   *
   * One row for both so the geometry, the 52pt thumb target and the set-type
   * columns are defined once. Defaults to `log`, so every existing caller —
   * including the trainee's live logging screen — behaves exactly as before.
   */
  mode?: "log" | "prescribe";
  onUpdateSet: (field: keyof WorkoutSet, value: any) => void;
  onToggleSet?: () => void;
}

/**
 * One set.
 *
 * RPE IS A COLUMN NOW, AND THAT IS THE SUBSTANTIVE CHANGE.
 *
 * `rpe` has existed on `WorkoutSet` since the type was written, and nothing in
 * the app ever wrote it — no field on this row, and no way for a coach to
 * prescribe one either. It is the value that later tells a coach the load was
 * wrong: RPE 10 against an asked 8 is a different conversation from RPE 7, and
 * without it the coach's session review can only compare weights, which move
 * for reasons that have nothing to do with how hard the set was.
 *
 * It is OPTIONAL and never blocks completion. A trainee who does not rate a set
 * leaves it blank and the cell shows an em dash — absence stated, not a zero
 * invented. Only weight, reps and duration gate the tick, exactly as before.
 */
/**
 * A centred set input whose caret lands where the text will.
 *
 * THE INPUT HAS NO `placeholder` PROP. THAT IS THE FIX.
 *
 * React Native issue #27658 (open since 2016, reproduced in #10030, #28794,
 * #38528): on Android a `TextInput` with `textAlign: "center"` positions the
 * caret against the PLACEHOLDER's measured box rather than the value's, so an
 * empty field puts the cursor at the right edge.
 *
 * The obvious dodge — swapping the hint for `""` while focused — does not
 * work, and was tried here first. An empty string is still a hint as far as
 * Android's EditText is concerned, and it does not re-measure. The hint has to
 * not exist.
 *
 * So the dash is drawn as an overlaid `Text` instead, and the input is handed
 * no placeholder at all. `pointerEvents="none"` keeps the whole cell tappable,
 * which the alternative fixes in that thread (shrinking the input's width)
 * give up.
 */
type SetInputProps = TextInputProps & {
  style?: StyleProp<TextStyle>;
  /** Keystrokes this refuses never reach the field. */
  accepts?: (text: string) => boolean;
};

function SetInput({ style, placeholder, value, onChangeText, accepts, ...props }: SetInputProps) {
  const [focused, setFocused] = useState(false);
  /*
   * What is being typed, kept as typed. The parent stores a NUMBER, so "62."
   * came back as "62" and the next 5 made it 625 kg.
   */
  const [draft, setDraft] = useState("");
  const text = focused ? draft : value ?? "";

  /*
   * Hidden on FOCUS, not merely when a value arrives.
   *
   * `value` is a prop, so a typed digit only clears the hint after the change
   * has gone up to the parent's state and come back down. The native field
   * shows the digit immediately, so for that one render the dash sat on top of
   * the number the reader had just typed.
   *
   * Focus happens before any of that, so the cell is clear before there is
   * anything to obscure. The dash returns on blur if the field is still empty.
   */
  const showHint = !focused && text.length === 0 && Boolean(placeholder);

  return (
    <View style={styles.inputCell}>
      <TextInput
        {...props}
        value={text}
        onChangeText={(next) => {
          if (accepts && !accepts(next)) return;
          setDraft(next);
          onChangeText?.(next);
        }}
        style={[style, styles.inputFill]}
        onFocus={(event) => { setDraft(value ?? ""); setFocused(true); props.onFocus?.(event); }}
        onBlur={(event) => { setFocused(false); props.onBlur?.(event); }}
      />
      {showHint ? (
        <View pointerEvents="none" style={styles.hintOverlay}>
          <Text style={styles.hintText}>{placeholder}</Text>
        </View>
      ) : null}
    </View>
  );
}

export function WorkoutSetRow({
  set, sIdx, type, isActive = false, mode = "log", onUpdateSet, onToggleSet,
}: WorkoutSetRowProps) {
  const { t } = useTranslation();
  const n = sIdx + 1;
  const prescribing = mode === "prescribe";
  /* A prescription has no completed state, so nothing here ever locks. */
  const locked = !prescribing && Boolean(set.isCompleted);
  const handleToggle = () => {
    // Unchanged. These are the only fields that gate completion.
    if (!set.isCompleted) {
      if (type === "WEIGHT_REPS" && (!set.reps || !set.weight)) {
        ToastService.info(t("workout.toast.missingDataTitle"), t("workout.toast.needWeightReps"));
        return;
      }
      if (type === "TIME" && !set.durationSec) {
        ToastService.info(t("workout.toast.missingDataTitle"), t("workout.toast.needDuration"));
        return;
      }
      if ((type === "BODYWEIGHT" || type === "REPS_ONLY") && !set.reps) {
        ToastService.info(t("workout.toast.missingDataTitle"), t("workout.toast.needReps"));
        return;
      }
    }
    onToggleSet?.();
  };

  /** The rule lives in `workoutPerformance` so it can be tested. */
  const handleRpe = (raw: string) => {
    const parsed = parseRpeInput(raw);
    if (parsed.ok) onUpdateSet("rpe", parsed.rpe);
  };

  return (
    <View
      style={[
        styles.setRow,
        !prescribing && set.isCompleted && styles.setRowCompleted,
        !prescribing && isActive && !set.isCompleted && styles.setRowActive,
      ]}
    >
      <Text style={[styles.setNumber, isActive && !set.isCompleted && styles.setNumberActive]}>
        {sIdx + 1}
      </Text>

      {type === "TIME" ? (
        <SetInput
          style={styles.setInput}
          value={set.durationSec?.toString()}
          keyboardType="number-pad"
          placeholder="—"
          onChangeText={(v) => onUpdateSet("durationSec", parseDecimal(v) ?? undefined)}
          editable={!locked}
          accessibilityLabel={t("exerciseCard.setDurationA11y", { n })}
        />
      ) : type === "BODYWEIGHT" || type === "REPS_ONLY" ? (
        <SetInput
          style={styles.setInput}
          value={set.reps?.toString()}
          keyboardType="number-pad"
          placeholder="—"
          onChangeText={(v) => onUpdateSet("reps", parseDecimal(v) ?? undefined)}
          editable={!locked}
          accessibilityLabel={t("exerciseCard.setRepsA11y", { n })}
        />
      ) : (
        <>
          <SetInput
            style={styles.setInput}
            value={set.weight?.toString()}
            keyboardType="decimal-pad"
            placeholder="—"
            onChangeText={(v) => onUpdateSet("weight", parseDecimal(v) ?? undefined)}
            editable={!locked}
            accessibilityLabel={t("exerciseCard.setWeightA11y", { n })}
          />
          <SetInput
            style={styles.setInput}
            value={set.reps?.toString()}
            keyboardType="number-pad"
            placeholder="—"
            onChangeText={(v) => onUpdateSet("reps", parseDecimal(v) ?? undefined)}
            editable={!locked}
            accessibilityLabel={t("exerciseCard.setRepsA11y", { n })}
          />
        </>
      )}

      <SetInput
        style={[styles.setInput, styles.rpeInput]}
        value={set.rpe ?? ""}
        keyboardType="number-pad"
        maxLength={2}
        placeholder="—"
        onChangeText={handleRpe}
          accepts={(text) => parseRpeInput(text).ok}
        editable={!locked}
        accessibilityLabel={prescribing
          ? t("exerciseCard.setTargetRpeA11y", { n })
          : t("exerciseCard.setRpeA11y", { n })}
      />

      {prescribing ? null : (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={set.isCompleted ? t("exerciseCard.uncompleteSetA11y", { n }) : t("exerciseCard.completeSetA11y", { n })}
        accessibilityState={{ checked: set.isCompleted }}
        hitSlop={8}
        style={styles.checkBtn}
        onPress={handleToggle}
      >
        <Ionicons
          name={set.isCompleted ? "checkmark-circle" : "ellipse-outline"}
          size={24}
          color={set.isCompleted ? colors.primary : colors.textTertiary}
        />
      </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  setRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surfaceInset,
    borderRadius: radius.nested,
    // 52pt rows: thumb-sized, per the design. Was 8pt padding around a 44 input.
    minHeight: 52,
    paddingHorizontal: spacing.sm,
    marginBottom: spacing.sm,
    gap: spacing.sm,
  },
  /* Done. Flat and quiet — a finished set is a record, not an action. */
  setRowCompleted: { backgroundColor: colors.surface },
  /* The one set being worked. The only tinted row in the table. */
  setRowActive: { backgroundColor: colors.primaryMuted },
  setNumber: { ...typography.bodyStrong, color: colors.textSecondary, flex: 0.65, textAlign: "center" },
  setNumberActive: { color: colors.primary },
  /*
   * The CELL now owns the row's flex share, so the input must give it up.
   *
   * `setInput` still declares `flex: 1` for any caller that uses it directly.
   * Inside this cell — a column — that flex would fight the input's own
   * `height: 40` and can collapse it to nothing. `flex: 0` comes later in the
   * style array, so it wins, and the explicit height governs.
   */
  inputCell: { flex: 1, justifyContent: "center" },
  inputFill: { flex: 0, width: "100%" },
  /* Absolutely positioned so the field itself carries no `placeholder`. */
  hintOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
  },
  hintText: { ...typography.bodyStrong, color: colors.textTertiary },
  setInput: {
    flex: 1,
    backgroundColor: colors.bg,
    borderRadius: radius.nested,
    height: 40,
    color: colors.text,
    ...typography.bodyStrong,
    textAlign: "center",
  },
  rpeInput: { fontVariant: ["tabular-nums"] },
  checkBtn: { flex: 0.5, height: 44, alignItems: "center", justifyContent: "center" },
});
