import { useState } from "react";
import { I18nManager, Image, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { specialtyKey } from "../../coaching/specialties";
import { colors } from "../../../theme/colors";
import { radius, spacing, typography } from "../../../theme/tokens";
import type { UserProfile } from "../../../services/userSession";
import type { ProfileChartPoint, WeeklyChartData, WeeklyChartTotals } from "../hooks/useProfileOverview";
import { TrendChart } from "../../../components/TrendChart";

type IconName = keyof typeof Ionicons.glyphMap;

export function ProfileHero({
  profile,
  name,
  streakDays,
  weeklyWorkouts,
  totalVolume,
  isEditingName,
  onNameChange,
  onSaveName,
  onEditName,
  onPickImage,
}: {
  profile: UserProfile | null;
  name: string;
  streakDays: number;
  weeklyWorkouts: number;
  totalVolume: number;
  isEditingName: boolean;
  onNameChange: (value: string) => void;
  onSaveName: () => void;
  onEditName: () => void;
  onPickImage: () => void;
}) {
  const { t } = useTranslation();
  const initials = (profile?.name || "F").slice(0, 1).toUpperCase();
  const stats = [
    { label: t("profile.stats.workouts"), value: `${weeklyWorkouts}` },
    { label: t("profile.stats.streak"), value: `${streakDays}` },
    { label: t("profile.stats.volume"), value: formatVolume(totalVolume) },
  ];

  return (
    <View style={styles.hero}>
      <Pressable style={styles.avatarButton} onPress={onPickImage} accessibilityRole="button" accessibilityLabel={t("profile.photoA11y")}>
        <View style={styles.avatarHaloOuter} />
        <View style={styles.avatarHaloInner} />
        {profile?.profileImageUrl ? (
          <Image source={{ uri: profile.profileImageUrl }} style={styles.avatarImage} />
        ) : (
          <View style={styles.avatarFallback}>
            <Text style={styles.avatarInitial}>{initials}</Text>
          </View>
        )}
        <View style={styles.cameraBadge}>
          <Ionicons name="camera" size={12} color={colors.primaryText} />
        </View>
      </Pressable>

      <View style={styles.identityBlock}>
        {isEditingName ? (
          <TextInput accessibilityLabel={t("profile.namePlaceholder")}
            value={name}
            onChangeText={onNameChange}
            onSubmitEditing={onSaveName}
            onBlur={onSaveName}
            autoFocus
            style={styles.nameInput}
            placeholder={t("profile.namePlaceholder")}
            placeholderTextColor={colors.textDim}
          />
        ) : (
          <Pressable accessibilityRole="button" onPress={onEditName} style={styles.nameRow}>
            <Text numberOfLines={1} style={styles.nameText}>{profile?.name || t("profile.athleteFallback")}</Text>
            <View style={styles.editBubble}>
              <Ionicons name="create-outline" size={14} color={colors.primary} />
            </View>
          </Pressable>
        )}

        <View style={styles.statsRow}>
          {stats.map((stat, idx) => (
            <View key={stat.label} style={styles.statItem}>
              <Text style={styles.statValue}>{stat.value}</Text>
              <Text style={styles.statLabel}>{stat.label}</Text>
              {idx < stats.length - 1 ? <View style={styles.statDivider} /> : null}
            </View>
          ))}
        </View>

        <View style={styles.ctaRow}>
          <Pressable accessibilityRole="button" style={[styles.ctaButton, styles.ctaButtonMuted]} onPress={onEditName}>
            <Text style={styles.ctaText}>{t("profile.editName")}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

export function CoachProfileHero({
  profile,
  name,
  traineeCount,
  templateCount,
  experience,
  isEditingName,
  onNameChange,
  onSaveName,
  onEditName,
  onPickImage,
}: {
  profile: UserProfile | null;
  name: string;
  traineeCount: number;
  templateCount: number;
  experience: number;
  isEditingName: boolean;
  onNameChange: (value: string) => void;
  onSaveName: () => void;
  onEditName: () => void;
  onPickImage: () => void;
}) {
  const { t } = useTranslation();
  const initials = (profile?.name || "C").slice(0, 1).toUpperCase();
  const stats = [
    { label: t("profile.stats.clients"), value: `${traineeCount}` },
    { label: t("profile.stats.templates"), value: `${templateCount}` },
    { label: t("profile.stats.yearsExp"), value: `${experience}` },
  ];

  return (
    <View style={styles.hero}>
      <Pressable style={styles.avatarButton} onPress={onPickImage} accessibilityRole="button" accessibilityLabel={t("profile.photoA11y")}>
        <View style={styles.avatarHaloOuter} />
        <View style={styles.avatarHaloInner} />
        {profile?.profileImageUrl ? (
          <Image source={{ uri: profile.profileImageUrl }} style={styles.avatarImage} />
        ) : (
          <View style={styles.avatarFallback}>
            <Text style={styles.avatarInitial}>{initials}</Text>
          </View>
        )}
        <View style={styles.cameraBadge}>
          <Ionicons name="camera" size={12} color={colors.primaryText} />
        </View>
      </Pressable>

      <View style={styles.identityBlock}>
        {isEditingName ? (
          <TextInput accessibilityLabel={t("profile.namePlaceholder")}
            value={name}
            onChangeText={onNameChange}
            onSubmitEditing={onSaveName}
            onBlur={onSaveName}
            autoFocus
            style={styles.nameInput}
            placeholder={t("profile.namePlaceholder")}
            placeholderTextColor={colors.textDim}
          />
        ) : (
          <Pressable accessibilityRole="button" onPress={onEditName} style={styles.nameRow}>
            <Text numberOfLines={1} style={styles.nameText}>{profile?.name || t("profile.coachFallback")}</Text>
            <View style={styles.editBubble}>
              <Ionicons name="create-outline" size={14} color={colors.primary} />
            </View>
          </Pressable>
        )}

        <View style={styles.statsRow}>
          {stats.map((stat, idx) => (
            <View key={stat.label} style={styles.statItem}>
              <Text style={styles.statValue}>{stat.value}</Text>
              <Text style={styles.statLabel}>{stat.label}</Text>
              {idx < stats.length - 1 ? <View style={styles.statDivider} /> : null}
            </View>
          ))}
        </View>

        <View style={styles.ctaRow}>
          <Pressable accessibilityRole="button" style={[styles.ctaButton, styles.ctaButtonMuted]} onPress={onEditName}>
            <Text style={styles.ctaText}>{t("profile.editName")}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

export function ProfileBioSection({
  bio,
  isEditing,
  value,
  onChange,
  onEdit,
  onSave,
}: {
  bio?: string;
  isEditing: boolean;
  value: string;
  onChange: (value: string) => void;
  onEdit: () => void;
  onSave: () => void;
}) {
  const { t } = useTranslation();
  const displayBio = bio?.trim() || t("profile.bioPlaceholder");

  return (
    <Pressable
      style={styles.bioInline}
      onPress={isEditing ? undefined : onEdit}
      accessibilityRole="button"
      accessibilityLabel={bio?.trim() ? t("profile.editBioA11y") : t("profile.addBioA11y")}
    >
      {isEditing ? (
        <View style={styles.bioEditRow}>
          <TextInput accessibilityLabel={t("profile.bioPlaceholder")}
            value={value}
            onChangeText={onChange}
            onBlur={onSave}
            autoFocus
            multiline
            maxLength={140}
            placeholder={t("profile.bioPlaceholder")}
            placeholderTextColor={colors.textDim}
            style={styles.bioInlineInput}
          />
          <Pressable style={styles.bioSaveButton} onPress={onSave} accessibilityRole="button">
            <Text style={styles.bioSaveText}>{t("profile.save")}</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.bioDisplayRow}>
          <Text style={[styles.bioInlineText, !bio?.trim() && styles.bioInlinePlaceholder]}>
            {displayBio}
          </Text>
          <View style={styles.bioEditBubble}>
            <Ionicons name="create-outline" size={12} color={colors.primary} />
          </View>
        </View>
      )}
    </Pressable>
  );
}

export function CoachExpertiseSection({ specialties }: { specialties?: string[] }) {
  const { t } = useTranslation();
  if (!specialties || specialties.length === 0) return null;
  return (
    <View style={styles.expertiseSection}>
      <Text style={styles.sectionLabel}>{t("profile.expertise")}</Text>
      <View style={styles.tagGrid}>
        {specialties.map((s) => (
          <View key={s} style={styles.tag}>
            <Text style={styles.tagText}>{specialtyKey(s) ? t(specialtyKey(s) as string) : s}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export function ProfileProgressPanel({
  weeklyCharts,
  weeklyTotals,
}: {
  weeklyCharts: WeeklyChartData;
  weeklyTotals: WeeklyChartTotals;
}) {
  const { t } = useTranslation();
  const [activeMetric, setActiveMetric] = useState<"duration" | "volume" | "workouts">("duration");
  const configs = {
    duration: {
      label: t("profile.metric.duration"),
      icon: "time-outline" as IconName,
      unit: t("profile.unitMin"),
      axisSuffix: t("profile.unitMin"),
    },
    volume: {
      label: t("profile.metric.volume"),
      icon: "barbell-outline" as IconName,
      unit: t("profile.unitKg"),
      axisSuffix: t("profile.unitKg"),
    },
    workouts: {
      label: t("profile.metric.workouts"),
      icon: "fitness-outline" as IconName,
      unit: "",
      axisSuffix: "",
    },
  } as const;

  const config = configs[activeMetric];
  const totalValue = Math.round(weeklyTotals[activeMetric]);
  const unit = config.unit;
  const chartData = weeklyCharts[activeMetric];

  return (
    <View style={styles.weeklyChart}>
      <Text style={styles.weeklyEyebrow}>{t("profile.thisWeek")}</Text>
      <View style={styles.weeklyValueRow}>
        <Text style={styles.weeklyValue}>{totalValue}</Text>
        {unit ? <Text style={styles.weeklyUnit}>{unit}</Text> : null}
      </View>

      <View style={styles.weeklyChartFrame}>
        <TrendChart
          data={chartData}
          color={colors.primary}
          height={140}
          yAxisLabelSuffix={config.axisSuffix || undefined}
          variant="capture"
        />
      </View>

      <View style={styles.metricToggleRow}>
        {(Object.keys(configs) as Array<keyof typeof configs>).map((key) => {
          const item = configs[key];
          const isActive = activeMetric === key;
          return (
            <Pressable accessibilityRole="button" accessibilityState={{ selected: !!isActive }}
              key={key}
              style={[styles.metricToggle, isActive && styles.metricToggleActive]}
              onPress={() => setActiveMetric(key)}
            >
              <Ionicons
                name={item.icon}
                size={12}
                color={isActive ? colors.primary : colors.textDim}
              />
              <Text style={[styles.metricToggleText, isActive && styles.metricToggleTextActive]}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function ProfileAccountPanel({
  profile,
  onLogout,
  onDeleteAccount,
}: {
  profile: UserProfile | null;
  onLogout: () => void;
  onDeleteAccount: () => void;
}) {
  const { t } = useTranslation();
  return (
    <View style={styles.accountPanel}>
      <Pressable accessibilityRole="button" 
        style={({ pressed }) => [styles.accountButton, pressed && styles.pressed]} 
        onPress={onLogout}
      >
        <View style={styles.accountButtonContent}>
          <View style={[styles.accountIconBox, { backgroundColor: colors.dangerMuted }]}>
            <Ionicons name="log-out-outline" size={18} color={colors.danger} />
          </View>
          <Text style={[styles.accountButtonText, { color: colors.danger }]}>{t("profile.signOut")}</Text>
        </View>
        <Ionicons name={I18nManager.isRTL ? "chevron-back" : "chevron-forward"} size={18} color={colors.textDim} />
      </Pressable>
      {/* Quieter than Sign out: findable, but not the red thing beside it. */}
      <Pressable
        style={({ pressed }) => [styles.deleteAccount, pressed && styles.pressed]}
        onPress={onDeleteAccount}
        accessibilityRole="button"
      >
        <Text style={styles.deleteAccountText}>{t("deleteAccount.action")}</Text>
      </Pressable>
    </View>
  );
}

function formatVolume(volume: number): string {
  if (volume >= 1000000) return `${(volume / 1000000).toFixed(1)}m`;
  if (volume >= 1000) return `${Math.round(volume / 1000)}k`;
  return `${Math.round(volume)}`;
}

const styles = StyleSheet.create({
  deleteAccount: { minHeight: 48, alignItems: "center", justifyContent: "center" },
  deleteAccountText: { color: colors.textSecondary, fontSize: 14, fontWeight: "600", textDecorationLine: "underline" },
  hero: {
    position: "relative",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
    borderRadius: 0,
    backgroundColor: "transparent",
    borderWidth: 0,
    borderColor: "transparent",
    overflow: "visible",
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 16 },
        shadowOpacity: 0,
        shadowRadius: 0,
      },
      android: {
        elevation: 0,
      },
    }),
  },
  avatarButton: {
    position: "relative",
    width: 92,
    height: 92,
    borderRadius: radius.pill,
    marginBottom: spacing.md,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarHaloOuter: {
    position: "absolute",
    width: 118,
    height: 118,
    borderRadius: 59,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  avatarHaloInner: {
    position: "absolute",
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: colors.bgDark,
  },
  avatarImage: {
    width: 92,
    height: 92,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.primary,
  },
  avatarFallback: {
    width: 92,
    height: 92,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  avatarInitial: {
    color: colors.text,
    fontSize: 32,
    fontWeight: "900",
  },
  cameraBadge: {
    position: "absolute",
    end: 2,
    bottom: 2,
    width: 26,
    height: 26,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.surfaceMuted,
  },
  identityBlock: {
    width: "100%",
    alignItems: "center",
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    maxWidth: "100%",
  },
  nameText: {
    color: colors.text,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "900",
    textAlign: "center",
    maxWidth: 245,
  },
  nameInput: {
    color: colors.text,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "900",
    borderBottomWidth: 1,
    borderBottomColor: colors.primary,
    paddingVertical: 0,
    minWidth: 180,
    textAlign: "center",
  },
  editBubble: {
    width: 28,
    height: 28,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primaryMuted,
  },
  statsRow: {
    width: "100%",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: spacing.lg,
  },
  statItem: {
    flex: 1,
    alignItems: "center",
    gap: spacing.xs,
  },
  statValue: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "900",
  },
  statLabel: {
    color: colors.textDim,
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  statDivider: {
    position: "absolute",
    end: 0,
    top: 4,
    bottom: 4,
    width: 1,
    backgroundColor: colors.borderSubtle,
  },
  ctaRow: {
    width: "100%",
    flexDirection: "row",
    gap: spacing.md,
    marginTop: spacing.lg,
  },
  ctaButton: {
    flex: 1,
    borderRadius: radius.pill,
    paddingVertical: spacing.sm,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  ctaButtonMuted: {
    backgroundColor: colors.bg,
  },
  ctaButtonDisabled: {
    opacity: 0.6,
  },
  ctaText: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: "800",
  },
  bioInline: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  bioInlineText: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "600",
    textAlign: "center",
  },
  bioInlinePlaceholder: {
    color: colors.textDim,
    fontSize: 12,
    fontWeight: "700",
  },
  bioDisplayRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
  },
  bioEditBubble: {
    width: 24,
    height: 24,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primaryMuted,
  },
  bioEditRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  bioInlineInput: {
    flex: 1,
    minHeight: 36,
    color: colors.text,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "600",
    paddingVertical: 0,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
    textAlign: "center",
  },
  bioSaveButton: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.primaryMuted,
  },
  bioSaveText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: "900",
    textTransform: "uppercase",
  },
  momentumSurface: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
    borderRadius: 0,
    backgroundColor: "transparent",
    borderWidth: 0,
    borderColor: "transparent",
    padding: spacing.lg,
  },
  momentumHero: {
    width: 126,
    height: 126,
    alignItems: "center",
    justifyContent: "center",
  },
  ringSvg: {
    position: "absolute",
  },
  ringCenter: {
    alignItems: "center",
  },
  ringValue: {
    color: colors.text,
    fontSize: 34,
    lineHeight: 38,
    fontWeight: "900",
  },
  ringLabel: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 13,
    fontWeight: "900",
    textTransform: "uppercase",
  },
  momentumCopy: {
    flex: 1,
  },
  momentumTitle: {
    color: colors.text,
    fontSize: 21,
    lineHeight: 26,
    fontWeight: "900",
    marginTop: spacing.xs,
  },
  momentumBody: {
    color: colors.textMuted,
    ...typography.bodySmall,
    marginTop: spacing.sm,
  },
  miniSignalRow: {
    flexDirection: "row",
    marginTop: spacing.lg,
    gap: spacing.sm,
  },
  miniSignal: {
    flex: 1,
    minHeight: 54,
    borderRadius: radius.lg,
    justifyContent: "center",
    paddingHorizontal: spacing.sm,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  miniSignalValue: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "900",
  },
  miniSignalLabel: {
    color: colors.textDim,
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
  },
  socialBar: {
    flexDirection: "row",
    alignSelf: "center",
    gap: spacing.xs,
    padding: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: "rgba(255,255,255,0.035)",
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    marginTop: -spacing.sm,
  },
  socialAction: {
    width: 48,
    height: 38,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  socialActionCompact: {
    width: 40,
    height: 34,
    backgroundColor: "rgba(255,255,255,0.04)",
  },
  pressed: {
    opacity: 0.72,
    transform: [{ scale: 0.98 }],
  },
  sectionLabel: {
    ...typography.label,
    color: colors.primary,
  },
  weeklyChart: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    alignItems: "flex-start",
  },
  weeklyEyebrow: {
    color: colors.textDim,
    fontSize: 12,
    fontWeight: "700",
  },
  weeklyValueRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 0,
    marginTop: 2,
  },
  weeklyValue: {
    color: colors.text,
    fontSize: 24,
    fontWeight: "900",
  },
  weeklyUnit: {
    color: colors.textDim,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  weeklyChartFrame: {
    width: "100%",
    marginTop: spacing.md,
    marginBottom: spacing.sm,
    position: "relative",
  },
  metricToggleRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 6,
    paddingHorizontal: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    backgroundColor: colors.bgDark,
  },
  metricToggle: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  metricToggleActive: {
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: colors.primaryMuted,
  },
  metricToggleText: {
    color: colors.textDim,
    fontSize: 12,
    fontWeight: "800",
  },
  metricToggleTextActive: {
    color: colors.primary,
  },
  nextMove: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    borderRadius: 0,
    padding: spacing.md,
    backgroundColor: "transparent",
    borderWidth: 0,
    borderColor: "transparent",
  },
  nextMoveIcon: {
    width: 38,
    height: 38,
    borderRadius: radius.lg,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primaryMuted,
  },
  nextMoveContent: {
    flex: 1,
  },
  nextMoveTitle: {
    color: colors.text,
    ...typography.heading,
  },
  nextMoveBody: {
    marginTop: spacing.xs,
    color: colors.textMuted,
    ...typography.bodySmall,
  },
  logoutContainer: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
    alignItems: "center",
  },
  logoutButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    paddingVertical: 12,
    paddingHorizontal: 40,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.danger,
    backgroundColor: "transparent",
  },
  logoutButtonText: {
    color: colors.danger,
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 2.5,
    textTransform: "uppercase",
  },
  actionRow: {
    minHeight: 62,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  actionIcon: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceRaised,
  },
  actionCopy: {
    flex: 1,
    marginStart: spacing.md,
  },
  actionTitle: {
    color: colors.text,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: "800",
  },
  actionSubtitle: {
    marginTop: spacing.xxs,
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "600",
  },
  logoutRow: {
    borderBottomWidth: 0,
  },
  logoutIcon: {
    backgroundColor: colors.dangerMuted,
  },
  logoutText: {
    color: colors.danger,
  },
  expertiseSection: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    gap: spacing.sm,
  },
  tagGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: spacing.xs,
  },
  tag: {
    backgroundColor: colors.surfaceRaised,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  tagText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: "700",
  },
  accountPanel: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
    gap: spacing.sm,
  },
  accountButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.bg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  accountButtonContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  accountIconBox: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceRaised,
  },
  accountButtonText: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "800",
  },
  accountDivider: {
    height: 4,
  },
});
