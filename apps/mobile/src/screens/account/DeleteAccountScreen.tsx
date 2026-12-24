import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, BackHandler, ScrollView, StyleSheet, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { PrimaryButton } from "../../components/Button";
import { ScreenShell } from "../../components/ScreenShell";
import { Surface } from "../../components/Surface";
import { TextField } from "../../components/TextField";
import { ToastService } from "../../components/Toast";
import { Typography } from "../../components/Typography";
import { AuthError } from "../../services/auth";
import { confirmIdentity, currentReauthMethod, deleteAccount } from "../../services/accountDeletionService";
import { colors } from "../../theme/colors";
import { iconSize, spacing } from "../../theme/tokens";

/**
 * Permanently deletes the account.
 *
 * Says what goes, what stays and what takes longer BEFORE asking for anything.
 * Identity is confirmed first, so a mistyped password cannot leave an account
 * half deleted.
 */
export function DeleteAccountScreen({ role }: { role: "trainee" | "coach" }) {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const [method] = useState(currentReauthMethod);
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string>();
  const [isDeleting, setIsDeleting] = useState(false);
  const isBusyRef = useRef(false);

  // Leaving half-way would hide whether it worked.
  useEffect(() => {
    navigation.setOptions({ gestureEnabled: !isDeleting } as never);
    if (!isDeleting) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => true);
    return () => subscription.remove();
  }, [isDeleting, navigation]);

  const run = useCallback(async () => {
    if (isBusyRef.current) return;
    isBusyRef.current = true;
    setPasswordError(undefined);
    setIsDeleting(true);
    try {
      await confirmIdentity(password);
    } catch (error) {
      const message = error instanceof AuthError ? error.message : t("deleteAccount.failedMessage");
      if (method === "password") setPasswordError(message);
      else ToastService.error(t("deleteAccount.notConfirmedTitle"), message);
      isBusyRef.current = false;
      setIsDeleting(false);
      return;
    }
    try {
      const { loginRemoved } = await deleteAccount();
      ToastService.success(
        t("deleteAccount.doneTitle"),
        t(loginRemoved ? "deleteAccount.doneMessage" : "deleteAccount.doneLoginLater"),
      );
    } catch (error) {
      console.error("[DeleteAccount] Failed:", error);
      ToastService.error(t("deleteAccount.failedTitle"), t("deleteAccount.failedMessage"));
      setIsDeleting(false);
    } finally {
      isBusyRef.current = false;
    }
  }, [method, password, t]);

  const askFinal = () => ToastService.confirm({
    title: t("deleteAccount.confirmTitle"),
    message: t("deleteAccount.confirmMessage"),
    confirmLabel: t("deleteAccount.confirmAction"),
    cancelLabel: t("deleteAccount.keep"),
    destructive: true,
    onConfirm: () => void run(),
  });

  const points = [
    { icon: "trash-outline", text: t(role === "coach" ? "deleteAccount.coachRemoved" : "deleteAccount.clientRemoved") },
    { icon: "people-outline", text: t(role === "coach" ? "deleteAccount.coachPeople" : "deleteAccount.clientPeople") },
    { icon: "time-outline", text: t("deleteAccount.later") },
  ] as const;

  if (isDeleting) {
    return (
      <ScreenShell title={t("deleteAccount.title")}>
        <View style={styles.busy} accessibilityLiveRegion="polite">
          <ActivityIndicator size="large" color={colors.primary} />
          <Typography variant="h2" style={styles.centered}>{t("deleteAccount.busyTitle")}</Typography>
          <Typography variant="body" color={colors.textSecondary} style={styles.centered}>
            {t("deleteAccount.busyMessage")}
          </Typography>
        </View>
      </ScreenShell>
    );
  }

  return (
    <ScreenShell
      title={t("deleteAccount.title")}
      subtitle={t("deleteAccount.subtitle")}
      leftActionIcon="arrow-back"
      onLeftAction={() => navigation.goBack()}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Surface style={styles.card}>
          {points.map((point) => (
            <View key={point.icon} style={styles.point}>
              <Ionicons name={point.icon} size={iconSize.md} color={colors.textSecondary} />
              <Typography variant="body" style={styles.pointText}>{point.text}</Typography>
            </View>
          ))}
        </Surface>

        {method === "password" ? (
          <TextField
            label={t("deleteAccount.password")}
            password
            value={password}
            onChangeText={(value) => { setPassword(value); setPasswordError(undefined); }}
            errorText={passwordError}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="current-password"
          />
        ) : (
          <Typography variant="body" color={colors.textSecondary}>
            {t(method === "facebook" ? "deleteAccount.withFacebook" : "deleteAccount.withGoogle")}
          </Typography>
        )}

        <PrimaryButton
          title={t("deleteAccount.action")}
          variant="danger"
          icon="trash-outline"
          disabled={!method || (method === "password" && password.length === 0)}
          onPress={askFinal}
        />
      </ScrollView>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.xl, paddingBottom: spacing["4xl"] },
  card: { gap: spacing.lg },
  point: { flexDirection: "row", gap: spacing.md },
  pointText: { flex: 1 },
  busy: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.lg, padding: spacing.xl },
  centered: { textAlign: "center" },
});
