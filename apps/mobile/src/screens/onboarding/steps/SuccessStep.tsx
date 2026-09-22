import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated, Dimensions } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../../theme/colors';
import { Typography } from '../../../components/Typography';
import { PrimaryButton } from '../../../components/Button';
import { CalculatedPlan } from '../../../utils/calculators';

const { width } = Dimensions.get('window');

interface SuccessStepProps {
  plan: CalculatedPlan;
  onFinish: () => void;
  isSaving?: boolean;
}

export function SuccessStep({ plan, onFinish, isSaving }: SuccessStepProps) {
  const { t } = useTranslation();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideUp = useRef(new Animated.Value(30)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
      Animated.spring(slideUp, { toValue: 0, friction: 8, useNativeDriver: true })
    ]).start();
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <Animated.View style={[styles.header, { opacity: fadeAnim, transform: [{ translateY: slideUp }] }]}>
          <View style={styles.checkCircle}>
            <Ionicons name="checkmark-sharp" size={40} color={colors.primary} />
          </View>
          <Typography variant="h1" style={styles.title}>{t("onboarding.success.title")}</Typography>
          <Typography variant="subtitle" style={styles.subtitle}>
            {t("onboarding.success.subtitle")}
          </Typography>
        </Animated.View>

        <View style={styles.planCard}>
          <Typography variant="label" color={colors.primary}>{t("onboarding.success.dailyTarget")}</Typography>
          <View style={styles.calorieRow}>
            <Typography style={styles.calNumber}>{plan.calories}</Typography>
            <Typography variant="h2" style={styles.calLabel}>{t("onboarding.success.kcal")}</Typography>
          </View>

          <View style={styles.macroGrid}>
            <MacroBox label={t("onboarding.success.protein")} value={plan.protein} unit={t("onboarding.success.gramsUnit")} icon="flash" color="#4ade80" />
            <MacroBox label={t("onboarding.success.carbs")} value={plan.carbs} unit={t("onboarding.success.gramsUnit")} icon="restaurant" color="#60a5fa" />
            <MacroBox label={t("onboarding.success.fats")} value={plan.fats} unit={t("onboarding.success.gramsUnit")} icon="water" color="#fbbf24" />
          </View>
        </View>

        <View style={styles.infoBox}>
          <Ionicons name="information-circle-outline" size={20} color={colors.iconFaint} />
          <Typography variant="subtitle" style={styles.infoText}>
            {t("onboarding.success.info", { bmr: plan.bmr })}
          </Typography>
        </View>
      </View>

      <View style={styles.footer}>
        <PrimaryButton
          title={isSaving ? t("onboarding.success.saving") : t("onboarding.success.enter")}
          icon={isSaving ? undefined : "rocket"}
          onPress={onFinish}
          disabled={isSaving}
        />
      </View>
    </SafeAreaView>
  );
}

function MacroBox({ label, value, unit, icon, color }: any) {
  return (
    <View style={styles.macroBox}>
      <Ionicons name={icon} size={16} color={color} />
      <Typography variant="h2" style={styles.macroValue}>{value}{unit}</Typography>
      <Typography variant="label" color={colors.textDim} style={styles.macroLabel}>{label}</Typography>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  content: { flex: 1, paddingHorizontal: 24, justifyContent: 'center', alignItems: 'center' },
  header: { alignItems: 'center', marginBottom: 40 },
  checkCircle: { width: 80, height: 80, borderRadius: 40, backgroundColor: '#1a1a10', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.primary, marginBottom: 20 },
  title: { textAlign: 'center' },
  subtitle: { textAlign: 'center', marginTop: 8 },
  planCard: { width: '100%', backgroundColor: colors.surface, borderRadius: 24, padding: 30, borderWidth: 1, borderColor: '#333', alignItems: 'center' },
  calorieRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10, marginVertical: 15 },
  calNumber: {
    fontSize: 64,
    lineHeight: 72,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
    color: '#fff',
  },
  calLabel: { marginBottom: 12 },
  macroGrid: { flexDirection: 'row', width: '100%', gap: 12, marginTop: 10 },
  macroBox: { flex: 1, backgroundColor: '#000', borderRadius: 16, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: '#222' },
  macroValue: { fontSize: 18, marginTop: 4 },
  macroLabel: { marginTop: 2, fontSize: 11 },
  infoBox: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, marginTop: 30 },
  infoText: { flex: 1, fontSize: 13, lineHeight: 18 },
  footer: { padding: 24, paddingBottom: 40, width: '100%' },
});
