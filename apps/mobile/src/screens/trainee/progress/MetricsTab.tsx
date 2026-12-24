import { ToastService } from "../../../components/Toast";
import React, { useState } from "react";
import { ScrollView, StyleSheet, View, Pressable, TextInput, Modal, ActivityIndicator, FlatList } from "react-native";
import { colors } from "../../../theme/colors";
import { spacing } from "../../../theme/tokens";
import { Typography } from "../../../components/Typography";
import { Ionicons } from "@expo/vector-icons";
import { useLocaleFormat } from "../../../i18n/useLocaleFormat";
import { useCurrentUser } from "../../../hooks/useCurrentUser";
import { useBodyMetrics } from "../../../hooks/useBodyMetrics";
import { useUserProfile } from "../../../hooks/useUserProfile";
import { saveBodyMetric } from "../../../services/userSession";
import { BFRow } from "../../../components/BFRow";
import { parseDecimal } from "../../../utils/decimal";

export function MetricsTab() {
  const uid = useCurrentUser();
  const { metrics, isLoading } = useBodyMetrics();
  const { profile: userProfile } = useUserProfile();

  const [newWeight, setNewWeight] = useState("");
  const [newBodyFat, setNewBodyFat] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isBFModalVisible, setIsBFModalVisible] = useState(false);
  const { t, formatDate } = useLocaleFormat();

  const calculateBMI = () => {
    if (!metrics[0]?.weight || !userProfile?.height) return "--";
    const heightInM = userProfile.height / 100;
    return (metrics[0].weight / (heightInM * heightInM)).toFixed(1);
  };

  const handleLogMetric = async () => {
    const weight = parseDecimal(newWeight);
    if (!weight) {
      ToastService.error(t("metrics.toast.invalidTitle"), t("metrics.toast.needWeight"));
      return;
    }
    if (!uid) return;
    try {
      setIsSaving(true);
      await saveBodyMetric(
        uid,
        { weight, bodyFat: parseDecimal(newBodyFat) ?? undefined },
        userProfile?.timezone
      );
      setNewWeight(""); setNewBodyFat("");
    } catch (error) {
      console.error(error);
      ToastService.error(t("metrics.toast.saveFailedTitle"), t("metrics.toast.saveFailed"));
    } finally { setIsSaving(false); }
  };

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <View style={styles.header}>
        <Typography variant="h2">{t("metrics.title")}</Typography>
        <Typography variant="bodySmall" color={colors.textMuted}>{t("metrics.subtitle")}</Typography>
      </View>

      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Typography variant="h2">{t("metrics.logToday")}</Typography>
          <Pressable accessibilityRole="button" onPress={() => setIsBFModalVisible(true)} hitSlop={10}>
            <Typography variant="label" color={colors.primary} style={styles.helpLink}>{t("metrics.estimateBf")}</Typography>
          </Pressable>
        </View>
        <View style={styles.metricInputRow}>
          <View style={styles.stepperContainer}>
            <Typography variant="label" color={colors.textMuted} style={styles.inputLabel}>{t("metrics.weightKg")}</Typography>
            <View style={styles.stepper}>
              <Pressable accessibilityRole="button" accessibilityLabel={t("a11y.decrease", { label: t("metrics.weightKg") })} style={styles.stepBtn} onPress={() => setNewWeight(prev => (Math.max(0, (parseDecimal(prev) || Number(metrics[0]?.weight) || 70) - 0.5)).toString())}>
                <Ionicons name="remove" size={18} color="#fff" />
              </Pressable>
              <TextInput accessibilityLabel={t("metrics.weightKg")}
                style={styles.stepInput}
                keyboardType="decimal-pad"
                value={newWeight}
                onChangeText={setNewWeight}
                placeholder={metrics[0]?.weight?.toString() || "0.0"}
                placeholderTextColor={colors.textDim}
              />
              <Pressable accessibilityRole="button" accessibilityLabel={t("a11y.increase", { label: t("metrics.weightKg") })} style={styles.stepBtn} onPress={() => setNewWeight(prev => ((parseDecimal(prev) || Number(metrics[0]?.weight) || 70) + 0.5).toString())}>
                <Ionicons name="add" size={18} color="#fff" />
              </Pressable>
            </View>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={t("a11y.save")} style={[styles.mainSaveBtn, isSaving && { opacity: 0.6 }]} onPress={handleLogMetric} disabled={isSaving}>
            {isSaving ? <ActivityIndicator size="small" color="#000" /> : <Ionicons name="checkmark" size={24} color="#000" />}
          </Pressable>
        </View>

        <View style={styles.secondaryInputRow}>
          <Typography variant="label" color={colors.textDim}>{t("metrics.bodyFatOptional")}</Typography>
          <View style={styles.smallStepper}>
            <Pressable accessibilityRole="button" accessibilityLabel={t("a11y.decrease", { label: t("metrics.bodyFatOptional") })} hitSlop={12} onPress={() => setNewBodyFat(prev => (Math.max(0, (parseDecimal(prev) || 15) - 0.5)).toString())}>
              <Ionicons name="remove-circle-outline" size={20} color={colors.iconFaint} />
            </Pressable>
            <TextInput accessibilityLabel={t("metrics.bodyFatOptional")}
              style={styles.smallStepInput}
              keyboardType="decimal-pad"
              value={newBodyFat}
              onChangeText={setNewBodyFat}
              placeholder="0.0%"
              placeholderTextColor="#333"
            />
            <Pressable accessibilityRole="button" accessibilityLabel={t("a11y.increase", { label: t("metrics.bodyFatOptional") })} hitSlop={12} onPress={() => setNewBodyFat(prev => ((parseDecimal(prev) || 15) + 0.5).toString())}>
              <Ionicons name="add-circle-outline" size={20} color={colors.iconFaint} />
            </Pressable>
          </View>
        </View>
      </View>

      <View style={styles.summaryCard}>
        <View style={styles.summaryItem}>
          <Typography variant="label" color={colors.textMuted}>{t("metrics.bmiIndex")}</Typography>
          <Typography variant="metric">{calculateBMI()}</Typography>
        </View>
        <View style={styles.divider} />
        <View style={styles.summaryItem}>
          <Typography variant="label" color={colors.textMuted}>{t("metrics.bodyFat")}</Typography>
          <Typography variant="metric">{metrics[0]?.bodyFat ? `${metrics[0].bodyFat}%` : '--'}</Typography>
        </View>
      </View>

      <View style={styles.historyCard}>
        <Typography variant="h2" style={{ marginBottom: 16 }}>{t("metrics.history")}</Typography>
        {isLoading ? <ActivityIndicator color={colors.primary} /> : (
          metrics.map((item, idx) => (
            <View key={item.id || idx} style={styles.historyRow}>
              <View>
                <Typography variant="body" style={{ fontWeight: "700" }}>{t("metrics.kgValue", { value: item.weight })}</Typography>
                <Typography variant="label" color={colors.textMuted}>{formatDate(item.date) ?? item.date}</Typography>
              </View>
              {item.bodyFat && (
                <View style={styles.historyBf}>
                  <Typography variant="label" color={colors.primary}>{t("metrics.bfValue", { value: item.bodyFat })}</Typography>
                </View>
              )}
            </View>
          ))
        )}
      </View>

      <Modal visible={isBFModalVisible} transparent={true} animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.estimateBox}>
            <View style={styles.modalHeader}>
              <Typography variant="h2">{t("metrics.estimateTitle")}</Typography>
              <Pressable accessibilityRole="button" accessibilityLabel={t("a11y.close")} hitSlop={12} onPress={() => setIsBFModalVisible(false)}><Ionicons name="close" size={24} color={colors.textMuted} /></Pressable>
            </View>
            <Typography variant="bodySmall" color={colors.textMuted} style={{ marginBottom: 20 }}>
              {t("metrics.estimateHint")}
            </Typography>
            <ScrollView style={{ maxHeight: 400 }} keyboardShouldPersistTaps="handled">
              <BFRow label={t("metrics.bf.athletic.label")} male="6-13%" female="14-20%" desc={t("metrics.bf.athletic.desc")} onSelect={() => { setNewBodyFat("10"); setIsBFModalVisible(false); }} />
              <BFRow label={t("metrics.bf.fit.label")} male="14-17%" female="21-24%" desc={t("metrics.bf.fit.desc")} onSelect={() => { setNewBodyFat("15"); setIsBFModalVisible(false); }} />
              <BFRow label={t("metrics.bf.acceptable.label")} male="18-24%" female="25-31%" desc={t("metrics.bf.acceptable.desc")} onSelect={() => { setNewBodyFat("20"); setIsBFModalVisible(false); }} />
              <BFRow label={t("metrics.bf.high.label")} male="25%+" female="32%+" desc={t("metrics.bf.high.desc")} onSelect={() => { setNewBodyFat("30"); setIsBFModalVisible(false); }} />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: spacing.sm,
    paddingTop: 0,
    paddingBottom: 80,
  },
  header: {
    marginBottom: 12,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.surfaceInset,
    marginBottom: 16,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  helpLink: {
    fontSize: 12,
    fontWeight: "900",
    textDecorationLine: "underline",
  },
  metricInputRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 12,
  },
  stepperContainer: {
    flex: 1,
    gap: 8,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 1,
    marginStart: 4,
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surfaceInset,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.surfaceInset,
    height: 56,
  },
  stepBtn: {
    width: 48,
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  stepInput: {
    flex: 1,
    color: "#fff",
    fontSize: 20,
    fontWeight: "900",
    textAlign: "center",
  },
  mainSaveBtn: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryInputRow: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: colors.surfaceInset,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  smallStepper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  smallStepInput: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "800",
    width: 40,
    textAlign: "center",
  },
  summaryCard: {
    flexDirection: "row",
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.surfaceInset,
    marginBottom: 16,
  },
  summaryItem: {
    flex: 1,
    alignItems: "center",
  },
  divider: {
    width: 1,
    height: "100%",
    backgroundColor: colors.surfaceInset,
  },
  historyCard: {
    backgroundColor: colors.surface,
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.surfaceInset,
    marginBottom: 16,
  },
  historyRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceInset,
  },
  historyBf: {
    backgroundColor: colors.surfaceInset,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.85)",
    justifyContent: "center",
    padding: 24,
  },
  estimateBox: {
    backgroundColor: colors.surface,
    borderRadius: 28,
    padding: 24,
    borderWidth: 1,
    borderColor: colors.surfaceInset,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
});
