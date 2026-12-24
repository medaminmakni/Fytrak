import { libraryLabel } from "../../../i18n/say";
import i18n from "../../../i18n";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { colors } from "../../../theme/colors";
import { Typography } from "../../../components/Typography";
import { t as tEx, type ExerciseLibraryItem } from "../../../constants/exercises";
import {
  createCustomLabel,
  groupByMuscleGroup,
  resolveSearchStatus,
  searchFailureMessage,
  type SearchFailureScope,
} from "../exerciseSearchState";

type ExerciseSearchModalProps = {
  visible: boolean;
  query: string;
  onQueryChange: (value: string) => void;
  isSearching: boolean;
  results: ExerciseLibraryItem[];
  onClose: () => void;
  onOpenDetails: (exercise: ExerciseLibraryItem) => void;
  onSelectExercise: (exercise: ExerciseLibraryItem) => void;
  onAddCustom: (name: string) => void;
  /**
   * Optional so existing callers are untouched.
   *
   * Without it an outage renders as "No matches found", and a coach who trusts
   * that types a custom name — which then fails to match the library when their
   * own session review tries to line the log up against the prescription.
   */
  searchFailure: SearchFailureScope | null;
  onRetry: () => void;
  /** Embedded avoids presenting a native Modal over another native Modal. */
  presentation?: "modal" | "embedded";
  /** How short a query is left unsearched. Matches the hook's own default. */
  minQueryLength?: number;
  /**
   * Paging, all optional so the four existing callers are untouched.
   *
   * The list is capped at a page rather than rendered whole: the library runs
   * past a thousand entries and this is a ScrollView, which mounts every row
   * it is given.
   */
  onLoadMore?: () => void;
  hasMore?: boolean;
  isLoadingMore?: boolean;
};

export function ExerciseSearchModal({
  visible,
  query,
  onQueryChange,
  isSearching,
  results,
  onClose,
  onOpenDetails,
  onSelectExercise,
  onAddCustom,
  searchFailure,
  onRetry,
  presentation = "modal",
  minQueryLength = 2,
  onLoadMore,
  hasMore = false,
  isLoadingMore = false,
}: ExerciseSearchModalProps) {
  const trimmedQuery = query.trim();
  const status = resolveSearchStatus({
    query,
    minQueryLength,
    isSearching,
    resultCount: results.length,
    failure: searchFailure,
  });
  const { t } = useTranslation();
  // Same rule as `searchFailureMessage`, in the reader's language.
  const failureText = searchFailureMessage(searchFailure, results.length) === null
    ? null
    : searchFailure === "all" || results.length === 0
      ? t("exerciseSearch.failedAll")
      : t("exerciseSearch.failedPartial");
  // Grouped by muscle group. There is no "Recent" row: no such data exists, and
  // a heading claiming recency over library rows would be an invented fact.
  const groups = groupByMuscleGroup(results);

  const content = (
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Typography variant="h2" style={styles.modalTitle}>
              {t("exerciseSearch.title")}
            </Typography>
            <Pressable accessibilityRole="button" accessibilityLabel={t("a11y.close")} onPress={onClose} hitSlop={8} style={styles.closeBtn}>
              <Ionicons name="close" size={24} color="#fff" />
            </Pressable>
          </View>

          <TextInput accessibilityLabel={t("exerciseSearch.placeholder")}
            style={[styles.input, { marginTop: 20, marginBottom: 10 }]}
            placeholder={t("exerciseSearch.placeholder")}
            placeholderTextColor={colors.textMuted}
            value={query}
            onChangeText={onQueryChange}
          />

          {isSearching && (
            <View style={styles.searchingRow}>
              <ActivityIndicator size="small" color={colors.primary} />
            </View>
          )}

          {/*
            Shown ABOVE the list, because a partial failure still has results
            and the coach needs to know the list under it is incomplete.
          */}
          {failureText && status !== "error" ? (
            <View style={styles.noticeRow}>
              <Ionicons name="cloud-offline-outline" size={16} color={colors.warning} />
              <Typography variant="label" color={colors.textSecondary} style={{ flex: 1 }}>
                {failureText}
              </Typography>
            </View>
          ) : null}

          <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled">
            {status === "error" ? (
              /* An outage is not "no matches". It says so, and offers a way back. */
              <View style={styles.emptyResults}>
                <Ionicons name="cloud-offline-outline" size={28} color={colors.danger} />
                <Typography variant="label" color={colors.textSecondary} style={styles.centeredText}>
                  {failureText ?? t("exerciseSearch.failedAll")}
                </Typography>
                <Pressable
                  style={[styles.loadBtn, { marginTop: 12, backgroundColor: colors.surface }]}
                  onPress={onRetry}
                  accessibilityRole="button"
                  accessibilityLabel={t("exerciseSearch.retryA11y")}
                >
                  <Ionicons name="refresh" size={18} color={colors.primary} />
                  <Text style={styles.loadBtnText}>{t("exerciseSearch.tryAgain")}</Text>
                </Pressable>
              </View>
            ) : status === "empty" ? (
              <View style={styles.emptyResults}>
                <Typography variant="label" color={colors.textDim} style={styles.centeredText}>
                  {trimmedQuery ? t("exerciseSearch.nothingMatches", { query: trimmedQuery }) : t("exerciseSearch.noMatches")}
                </Typography>
                <Typography variant="label" color={colors.textDim} style={styles.centeredText}>
                  {t("exerciseSearch.emptyHint")}
                </Typography>
                <Pressable accessibilityRole="button"
                  style={[styles.loadBtn, { marginTop: 12, backgroundColor: colors.surface }]}
                  onPress={() => onAddCustom(trimmedQuery || t("workout.customExercise"))}
                >
                  <Ionicons name="add" size={18} color={colors.primary} />
                  <Text style={styles.loadBtnText}>
                    {createCustomLabel(trimmedQuery)
                      ? t("exerciseSearch.createNamed", { query: trimmedQuery.toUpperCase() })
                      : t("exerciseSearch.createCustom")}
                  </Text>
                </Pressable>
              </View>
            ) : (
              groups.flatMap((group) => [
                <View key={`group-${group.title}`} style={styles.groupHeading}>
                  <Typography variant="label" color={colors.textDim}>
                    {libraryLabel(group.title)}
                  </Typography>
                </View>,
                ...group.exercises.map((exercise) => (
                <View key={exercise.id} style={styles.exerciseSelectItem}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.modalItemTitle}>{tEx(exercise.name)}</Text>
                    <View style={styles.tagRow}>
                      <View style={styles.tag}>
                        <Text style={styles.tagText}>
                          {exercise.muscleGroup ? libraryLabel(exercise.muscleGroup) : t("exerciseSearch.unknown")}
                        </Text>
                      </View>
                      <View style={styles.tag}>
                        <Text style={styles.tagText}>
                          {exercise.equipment ? libraryLabel(exercise.equipment) : t("exerciseSearch.unknown")}
                        </Text>
                      </View>
                    </View>
                  </View>
                  <View style={styles.actionRow}>
                    <Pressable accessibilityRole="button" accessibilityLabel={i18n.t("a11y.exerciseDetails", { name: tEx(exercise.name) })}
                      hitSlop={8} style={styles.infoIconBtn}
                      onPress={() => onOpenDetails(exercise)}
                    >
                      <Ionicons
                        name="information-circle-outline"
                        size={22}
                        color={colors.primary}
                      />
                    </Pressable>
                    <Pressable accessibilityRole="button" accessibilityLabel={i18n.t("a11y.addExercise", { name: tEx(exercise.name) })}
                      hitSlop={8} style={styles.addIconCircle}
                      onPress={() => onSelectExercise(exercise)}
                    >
                      <Ionicons name="add" size={20} color="#000" />
                    </Pressable>
                  </View>
                </View>
                )),
              ])
            )}

            {/* Rendered only when a caller wired paging AND more exists, so
                nothing appears at the end of a complete list. */}
            {onLoadMore && hasMore && results.length > 0 ? (
              <Pressable
                style={styles.loadMoreBtn}
                onPress={onLoadMore}
                disabled={isLoadingMore}
                accessibilityRole="button"
                accessibilityLabel={t("exerciseSearch.loadMoreA11y")}
                accessibilityState={{ busy: isLoadingMore, disabled: isLoadingMore }}
              >
                {isLoadingMore ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <>
                    <Ionicons name="chevron-down" size={16} color={colors.primary} />
                    {/* States the count so the tap has a knowable cost. */}
                    <Text style={styles.loadMoreText}>{t("exerciseSearch.loadMore", { count: results.length })}</Text>
                  </>
                )}
              </Pressable>
            ) : null}
          </ScrollView>

          {/*
           * The permanent "ADD CUSTOM EXERCISE" button was removed.
           *
           * It sat below the list on every open, competing with the library
           * before anyone had searched it, and offering to invent an entry
           * from a picker holding well over a thousand. The escape hatch now
           * lives only in the empty state, where not finding something is the
           * problem actually being solved.
           */}
        </View>
      </View>
  );

  if (presentation === "embedded") {
    if (!visible) return null;
    return (
      <View style={styles.embeddedRoot} accessibilityViewIsModal>
        {content}
      </View>
    );
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      {/* The sheet lifts with the keyboard; without this it opens over the search field. */}
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {content}
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  embeddedRoot: { ...StyleSheet.absoluteFillObject, zIndex: 20, elevation: 20 },
  noticeRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 8 },
  centeredText: { textAlign: "center" },
  groupHeading: { paddingTop: 12, paddingBottom: 6 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.8)", justifyContent: "flex-end" },
  modalContent: { backgroundColor: "#000", borderTopLeftRadius: 32, borderTopRightRadius: 32, height: "85%", padding: 24, borderWidth: 1, borderColor: colors.surfaceInset },
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  modalTitle: { color: "#fff" },
  closeBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  input: { backgroundColor: colors.surfaceInset, borderRadius: 14, padding: 14, color: "#fff", fontSize: 14, borderWidth: 1, borderColor: colors.surfaceInset },
  searchingRow: { paddingVertical: 10, alignItems: "center" },
  emptyResults: { paddingVertical: 40, alignItems: "center" },
  exerciseSelectItem: { flexDirection: "row", alignItems: "center", backgroundColor: colors.surfaceInset, borderRadius: 20, padding: 16, marginBottom: 10, borderWidth: 1, borderColor: colors.surfaceInset },
  modalItemTitle: { color: "#fff", fontSize: 16, fontWeight: "800" },
  tagRow: { flexDirection: "row", gap: 8, marginTop: 4 },
  tag: { backgroundColor: colors.surfaceInset, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: colors.surfaceInset },
  tagText: { color: "#aaa", fontSize: 12, fontWeight: "900" },
  actionRow: { flexDirection: "row", gap: 12 },
  infoIconBtn: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.surfaceInset, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.surfaceInset },
  addIconCircle: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  loadBtn: { flexDirection: "row", alignItems: "center", backgroundColor: colors.surface, padding: 16, borderRadius: 20, borderWidth: 1, borderColor: colors.surfaceInset, gap: 12 },
  loadBtnText: { color: colors.primary, fontSize: 13, fontWeight: "900" },
  /* `addExBtn` / `addExText` were dropped with the permanent custom-exercise
     button. WorkoutLogScreen has its own same-named styles; these were local
     to this file and are now unreferenced. */
  /* Deliberately quiet: continuing a list is not an action worth the same
     visual weight as adding an exercise. */
  loadMoreBtn: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 8,
    marginBottom: 4,
  },
  loadMoreText: { color: colors.primary, fontWeight: "700", fontSize: 13 },
});
