import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { ScreenShell } from "../../components/ScreenShell";
import { colors } from "../../theme/colors";
import { Ionicons } from "@expo/vector-icons";
import { saveAssignmentStatus } from "../../services/userSession";
import { auth } from "../../config/firebase";
import { ToastService } from "../../components/Toast";
import type { RootStackNavigation } from "../../navigation/types";

type PendingCoachScreenProps = {
  coachName: string | null;
};

export function PendingCoachScreen({ coachName }: PendingCoachScreenProps) {
  const navigation = useNavigation<RootStackNavigation>();
  const { t } = useTranslation();
  const returnToDashboard = () => navigation.navigate("TraineeTabs");

  const handleCancelRequest = () => {
    ToastService.confirm({
      title: t("pendingCoach.cancelTitle"),
      message: t("pendingCoach.cancelMessage"),
      cancelLabel: t("pendingCoach.keep"),
      confirmLabel: t("pendingCoach.cancelConfirm"),
      destructive: true,
      onConfirm: async () => {
        if (!auth.currentUser) return;
        try {
          await saveAssignmentStatus(auth.currentUser.uid, "unassigned");
          ToastService.info(t("pendingCoach.cancelledTitle"), t("pendingCoach.cancelledMessage"));
          returnToDashboard();
        } catch (error) {
          // An unhandled rejection here left the dialog closed and the
          // request silently still pending.
          console.error("[PendingCoach] Cancel failed:", error);
          ToastService.error(t("pendingCoach.cancelFailedTitle"), t("pendingCoach.cancelFailedMessage"));
        }
      },
    });
  };

  return (
    <ScreenShell
      title={t("pendingCoach.title")}
      subtitle={t("pendingCoach.subtitle")}
      leftActionIcon="arrow-back"
      onLeftAction={returnToDashboard}
      contentStyle={styles.shellContent}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.container}>
        <View style={styles.card}>
          <View style={styles.statusBadge}>
            <ActivityIndicator color={colors.primary} size="small" />
            <Text style={styles.statusText}>{t("pendingCoach.status")}</Text>
          </View>

          <Text style={styles.title}>{t("pendingCoach.heading", { coach: coachName ?? t("pendingCoach.yourCoach") })}</Text>
          <Text style={styles.description}>
            {t("pendingCoach.description")}
          </Text>

          <View style={styles.featureGrid}>
            <FeatureItem icon="chatbubbles" label={t("pendingCoach.chat")} sub={t("pendingCoach.chatSub")} />
            <FeatureItem icon="nutrition" label={t("pendingCoach.macros")} sub={t("pendingCoach.macrosSub")} />
            <FeatureItem icon="stats-chart" label={t("pendingCoach.metrics")} sub={t("pendingCoach.metricsSub")} />
          </View>
        </View>

        <View style={styles.actions}>
          <Pressable accessibilityRole="button" style={styles.returnBtn} onPress={returnToDashboard}>
            <Ionicons name="home-outline" size={20} color={colors.textMuted} />
            <Text style={styles.returnBtnText}>{t("pendingCoach.back")}</Text>
          </Pressable>

          <Pressable accessibilityRole="button" style={styles.cancelBtn} onPress={handleCancelRequest}>
            <Ionicons name="close-circle-outline" size={20} color={colors.danger} />
            <Text style={styles.cancelBtnText}>{t("pendingCoach.cancel")}</Text>
          </Pressable>
        </View>

        <View style={styles.infoBox}>
          <Ionicons name="information-circle-outline" size={20} color={colors.primary} />
          <Text style={styles.infoText}>
            {t("pendingCoach.info")}
          </Text>
        </View>
        </View>
      </ScrollView>
    </ScreenShell>
  );
}

function FeatureItem({ icon, label, sub }: { icon: keyof typeof Ionicons.glyphMap; label: string; sub: string }) {
  return (
    <View style={styles.featureItem}>
      <View style={styles.iconContainer}>
        <Ionicons name={icon} size={22} color={colors.primary} />
      </View>
      <View style={styles.featureInfo}>
        <Text style={styles.featureLabel}>{label}</Text>
        <Text style={styles.featureSub}>{sub}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shellContent: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  container: {
    paddingTop: 10,
    gap: 20,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 28,
    padding: 24,
    borderWidth: 1,
    borderColor: colors.surfaceInset,
    alignItems: "center",
    gap: 16,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#22251a",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    gap: 8,
    borderWidth: 1,
    borderColor: "#3a401c",
  },
  statusText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 1,
  },
  title: {
    color: "#ffffff",
    fontSize: 22,
    fontWeight: "800",
    textAlign: "center",
  },
  description: {
    color: colors.textMuted,
    fontSize: 15,
    textAlign: "center",
    lineHeight: 22,
    fontWeight: "500",
    paddingHorizontal: 10,
  },
  featureGrid: {
    width: "100%",
    gap: 16,
    marginTop: 10,
  },
  featureItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    backgroundColor: colors.surfaceInset,
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.surfaceInset,
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.surfaceInset,
    alignItems: "center",
    justifyContent: "center",
  },
  featureInfo: {
    flex: 1,
    gap: 2,
  },
  featureLabel: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "700",
  },
  featureSub: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: "500",
  },
  actions: {
    gap: 12,
  },
  returnBtn: {
    height: 56,
    borderRadius: 16,
    backgroundColor: colors.surfaceInset,
    borderWidth: 1,
    borderColor: colors.surfaceInset,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  returnBtnText: {
    color: colors.textMuted,
    fontWeight: "800",
    fontSize: 14,
    letterSpacing: 0.5,
  },
  cancelBtn: {
    height: 56,
    borderRadius: 16,
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: "rgba(255, 68, 68, 0.2)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  cancelBtnText: {
    color: colors.danger,
    fontWeight: "800",
    fontSize: 14,
    letterSpacing: 0.5,
  },
  infoBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.surface,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.surfaceInset,
  },
  infoText: {
    flex: 1,
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: "500",
    lineHeight: 18,
  },
});
