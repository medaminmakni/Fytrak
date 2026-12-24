import React, { useState } from "react";
import { View, StyleSheet, Text, Image, Modal, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { radius, spacing } from "../../../theme/tokens";
import { Typography } from "../../../components/Typography";
import { toSafeDate } from "../../../utils/chartFilters";
import type { ProgressPhoto } from "../../../services/userSession";
import { colors } from "../../../theme/colors";

/**
 * The trainee's own view of what their coach will see today.
 *
 * WHERE CHOOSING BELONGS
 *
 * This section IS the daily report from the client's side, so it is where the
 * decision about which photo the coach sees is made. Burying that choice in a
 * viewer inside the Photos tab meant the one screen actually titled "visual
 * check-in" could not answer the only question it raises: which of these is
 * my coach looking at?
 *
 * It also takes ALL of today's photos rather than one. It used to receive a
 * single photo because only one could exist per day; several can now, and
 * picking an arbitrary one to display would show the client something other
 * than what their coach sees.
 */
type DailyVisualReportProps = {
  /** Every photo taken today, newest first. */
  todayPhotos?: ProgressPhoto[];
  /** Whether a given photo is the one shared with the coach. */
  isShared?: (photo: ProgressPhoto) => boolean;
  onShare?: (photo: ProgressPhoto, share: boolean) => void;
  isBusy?: boolean;
};

export function DailyVisualReport({
  todayPhotos = [],
  isShared,
  onShare,
  isBusy = false,
}: DailyVisualReportProps) {
  const { t } = useTranslation();
  const [viewerPhoto, setViewerPhoto] = useState<string | null>(null);

  /*
   * The shared photo leads. Falling back to the newest keeps the section
   * populated before anything is shared, but the caption below always says
   * which of the two situations the client is looking at — the picture alone
   * cannot distinguish "my coach sees this" from "this is just my latest".
   */
  const sharedPhoto = todayPhotos.find((photo) => isShared?.(photo)) ?? null;
  const todayPhoto = sharedPhoto ?? todayPhotos[0];

  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Ionicons name="camera" size={18} color="#10b981" />
        <Text style={[styles.sectionTitle, { color: "#10b981" }]}>{t("dailyReport.visualCheckIn")}</Text>
      </View>
      {todayPhoto ? (
        <View style={styles.card}>
          <Pressable accessibilityRole="button" accessibilityLabel={t("a11y.openPhoto")} onPress={() => setViewerPhoto(todayPhoto.url)}>
            <Image source={{ uri: todayPhoto.url }} style={styles.todayPhoto} resizeMode="cover" />
          </Pressable>
          <View style={styles.photoMeta}>
            <Typography variant="label" color={colors.textMuted}>
              {t("dailyReport.snapshotAt", {
                time: toSafeDate(todayPhoto.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
              })}
            </Typography>
          </View>

          {/*
            Says who can see it, in words, above the control that changes it.
            "Shared" as a bare state leaves the client guessing what it means.
          */}
          <View style={styles.shareRow}>
            <Ionicons
              name={sharedPhoto ? "eye" : "lock-closed"}
              size={14}
              color={sharedPhoto ? colors.primary : colors.textMuted}
            />
            <Typography variant="label" color={sharedPhoto ? colors.primary : colors.textMuted} style={styles.grow}>
              {sharedPhoto ? t("dailyReport.coachCanSee") : t("dailyReport.onlyYou")}
            </Typography>
          </View>

          {onShare && (
            <Pressable
              style={[styles.shareToggle, sharedPhoto && styles.shareToggleActive]}
              disabled={isBusy}
              onPress={() => onShare(todayPhoto, !sharedPhoto)}
              accessibilityRole="switch"
              accessibilityState={{ checked: Boolean(sharedPhoto), disabled: isBusy }}
            >
              <Typography variant="label" color={sharedPhoto ? "#000" : colors.primary}>
                {sharedPhoto ? t("dailyReport.stopSharing") : t("dailyReport.shareWithCoach")}
              </Typography>
            </Pressable>
          )}

          {/*
            The picker only appears when there is something to pick between.
            One photo needs no chooser, and a row of one reads as a mistake.
          */}
          {todayPhotos.length > 1 && (
            <View style={styles.pickerRow}>
              <Typography variant="label" color={colors.textDim} style={styles.pickerLabel}>
                {sharedPhoto ? t("dailyReport.showDifferent") : t("dailyReport.chooseToShare")}
              </Typography>
              <View style={styles.pickerThumbs}>
                {todayPhotos.map((photo) => {
                  const active = isShared?.(photo) ?? false;
                  return (
                    <Pressable
                      key={photo.id}
                      disabled={isBusy}
                      onPress={() => onShare?.(photo, !active)}
                      style={[styles.thumb, active && styles.thumbActive]}
                      accessibilityRole="button"
                      accessibilityLabel={active ? t("dailyReport.stopSharingA11y") : t("dailyReport.shareA11y")}
                    >
                      <Image source={{ uri: photo.url }} style={styles.thumbImage} resizeMode="cover" />
                      {active && (
                        <View style={styles.thumbBadge}>
                          <Ionicons name="eye" size={11} color="#000" />
                        </View>
                      )}
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}
        </View>
      ) : (
        <View style={styles.emptyCard}>
          <Typography variant="label" color={colors.textDim}>{t("dailyReport.noPhoto")}</Typography>
        </View>
      )}

      <Modal visible={!!viewerPhoto} transparent={true} animationType="fade" onRequestClose={() => setViewerPhoto(null)}>
        <View style={styles.viewerOverlay}>
          <Pressable accessibilityRole="button" accessibilityLabel={t("a11y.close")} style={styles.viewerClose} onPress={() => setViewerPhoto(null)}>
            <Ionicons name="close" size={32} color="#fff" />
          </Pressable>
          {viewerPhoto && (
            <Image source={{ uri: viewerPhoto }} style={styles.viewerImage} resizeMode="contain" />
          )}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md, marginBottom: spacing.xl },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginStart: 4 },
  sectionTitle: { fontSize: 12, fontWeight: '900', letterSpacing: 1 },
  card: { backgroundColor: colors.surface, borderRadius: radius.xl, padding: spacing.xl, borderWidth: 1, borderColor: "#222" },
  todayPhoto: { width: "100%", height: 260, borderRadius: radius.lg, backgroundColor: colors.surface },
  photoMeta: { marginTop: spacing.md, alignItems: 'center' },
  grow: { flex: 1 },
  shareRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  shareToggle: {
    minHeight: 44,
    marginTop: spacing.sm,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  shareToggleActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  pickerRow: { marginTop: spacing.lg, gap: spacing.sm },
  pickerLabel: { marginBottom: spacing.xs },
  pickerThumbs: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  thumb: {
    width: 56,
    height: 56,
    borderRadius: radius.md,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: "transparent",
  },
  thumbActive: { borderColor: colors.primary },
  thumbImage: { width: "100%", height: "100%" },
  thumbBadge: {
    position: "absolute",
    top: 2,
    end: 2,
    backgroundColor: colors.primary,
    borderRadius: 8,
    padding: 2,
  },
  emptyCard: { backgroundColor: colors.surface, borderRadius: radius.xl, padding: spacing["4xl"], alignItems: 'center', borderWidth: 1, borderColor: "#222", borderStyle: "dashed" },
  viewerOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'center', alignItems: 'center' },
  viewerClose: { position: 'absolute', top: 60, right: 20, zIndex: 10, padding: 8 },
  viewerImage: { width: "100%", height: "80%" },
});
