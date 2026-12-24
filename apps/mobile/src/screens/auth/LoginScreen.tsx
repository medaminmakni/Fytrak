import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { requestPasswordReset } from "../../services/auth";
import { ToastService } from "../../components/Toast";
import { ScreenShell } from "../../components/ScreenShell";
import { colors } from "../../theme/colors";
import { radius, spacing, touchTarget, typography } from "../../theme/tokens";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../../navigation/types";
import { Typography } from "../../components/Typography";
import { PrimaryButton } from "../../components/Button";
import { TextField } from "../../components/TextField";
import { appEnv } from "../../config/env";
import Svg, { Path, Circle } from "react-native-svg";
import { GoogleLogo } from "../../components/GoogleLogo";

import { BrandLogo } from "../../components/BrandLogo";

const FacebookLogo = () => (
  <Svg width="20" height="20" viewBox="0 0 24 24">
    <Circle cx="12" cy="12" r="12" fill="#1877F2" />
    <Path
      fill="#ffffff"
      d="M15.12 12.67l.43-2.8h-2.69V8.05c0-.77.38-1.53 1.59-1.53h1.23V4.13s-1.12-.19-2.19-.19c-2.23 0-3.69 1.35-3.69 3.8v2.12H7.33v2.8h2.47v6.79c.5.08 1 .12 1.51.12s1.01-.04 1.51-.12v-6.79h2.3z"
    />
  </Svg>
);

type LoginScreenProps = {
  onLogin: (credentials: { email: string; password: string }) => Promise<void>;
  onGoogleLogin: () => Promise<void>;
  onFacebookLogin: () => Promise<void>;
};

export function LoginScreen({ onLogin, onGoogleLogin, onFacebookLogin }: LoginScreenProps) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [isSendingReset, setIsSendingReset] = useState(false);
  const { t } = useTranslation();

  const handleForgotPassword = async () => {
    const trimmed = email.trim();
    if (!trimmed.includes("@")) {
      setErrorText(t("auth.login.resetNeedsEmail"));
      return;
    }
    setErrorText(null);
    setIsSendingReset(true);
    try {
      await requestPasswordReset(trimmed);
      ToastService.success(t("auth.login.resetSentTitle"), t("auth.login.resetSentMessage", { email: trimmed }));
    } catch (error) {
      setErrorText(error instanceof Error ? error.message : t("auth.errors.generic"));
    } finally {
      setIsSendingReset(false);
    }
  };
  const canSubmit = useMemo(() => email.trim().includes("@") && password.trim().length >= 6, [email, password]);

  const handleLogin = async () => {
    if (!canSubmit || isSubmitting) {
      return;
    }

    try {
      setIsSubmitting(true);
      setErrorText(null);
      await onLogin({ email: email.trim(), password: password.trim() });
    } catch (error) {
      setErrorText(error instanceof Error ? error.message : t("auth.login.failed"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (!appEnv.google.webClientId) {
      setErrorText(t("auth.googleNotConfigured"));
      return;
    }

    if (isSubmitting) return;

    try {
      setIsSubmitting(true);
      setErrorText(null);
      await onGoogleLogin();
    } catch (error) {
      setErrorText(error instanceof Error ? error.message : t("auth.errors.googleFailed"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFacebookLogin = async () => {
    if (isSubmitting) return;

    try {
      setIsSubmitting(true);
      setErrorText(null);
      await onFacebookLogin();
    } catch (error) {
      setErrorText(error instanceof Error ? error.message : t("auth.errors.facebookFailed"));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    /*
     * No ScreenShell header. The wordmark used to be the shell's `title`, which
     * pinned it to the top of the screen while the form centred in the space
     * below — so the brand floated on its own, disconnected from the thing it
     * was introducing. It is part of the form block now, and the whole group
     * centres together.
     */
    <ScreenShell contentStyle={styles.contentTight}>
      {/*
        `flexGrow: 1` with `justifyContent: "center"` rather than a plain View.
        The form is shorter than the screen, so it used to stack from the top
        and leave a third of the display empty underneath; centring it inside
        the leftover space fills the screen. The ScrollView is what keeps that
        safe — on a short device, or with the keyboard open, the same content
        now scrolls instead of pushing the sign-in button off the bottom.
      */}
      <ScrollView
        contentContainerStyle={styles.formScroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <View style={styles.brand}>
          <BrandLogo width={160} height={75} />
          <Text style={styles.brandSubtitle}>{t("auth.login.subtitle")}</Text>
        </View>

        <View style={styles.form}>
        <TextField
          label={t("auth.email")}
          value={email}
          onChangeText={setEmail}
          placeholder={t("auth.emailPlaceholder")}
          autoCapitalize="none"
          autoComplete="email"
          textContentType="emailAddress"
          keyboardType="email-address"
          returnKeyType="next"
          editable={!isSubmitting}
        />

        <TextField
          label={t("auth.password")}
          value={password}
          onChangeText={setPassword}
          placeholder={t("auth.passwordPlaceholder")}
          password
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={() => void handleLogin()}
          editable={!isSubmitting}
        />

        {/*
          A real reset now: Firebase emails the link. It uses the address typed
          above rather than a second form, and never says whether an account
          exists for it.
        */}
        <Pressable
          onPress={() => void handleForgotPassword()}
          disabled={isSubmitting || isSendingReset}
          accessibilityRole="button"
          hitSlop={8}
          style={styles.forgotRow}
        >
          <Text style={styles.forgotText}>{t("auth.login.forgot")}</Text>
        </Pressable>

        <PrimaryButton
          title={t("auth.login.submit")}
          disabled={!canSubmit}
          loading={isSubmitting}
          onPress={() => void handleLogin()}
          style={styles.loginBtn}
        />

        {errorText ? (
          <Typography
            variant="label"
            color={colors.danger}
            style={styles.errorText}
          >
            {errorText}
          </Typography>
        ) : null}

        <View style={styles.dividerRow}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>{t("auth.or")}</Text>
          <View style={styles.dividerLine} />
        </View>

        <Pressable
          style={[styles.socialButton, isSubmitting && styles.socialButtonDisabled]}
          disabled={isSubmitting}
          accessibilityRole="button"
          accessibilityLabel={t("auth.login.google")}
          onPress={() => void handleGoogleLogin()}
        >
          <GoogleLogo />
          <Typography color="#000" variant="button">{t("auth.login.google")}</Typography>
        </Pressable>

        <Pressable
          style={[styles.socialButton, isSubmitting && styles.socialButtonDisabled]}
          disabled={isSubmitting}
          accessibilityRole="button"
          accessibilityLabel={t("auth.login.facebook")}
          onPress={() => void handleFacebookLogin()}
        >
          <FacebookLogo />
          <Typography color="#000" variant="button">{t("auth.login.facebook")}</Typography>
        </Pressable>

          <Pressable
            style={styles.signupRow}
            onPress={() => navigation.navigate("SignUp")}
            accessibilityRole="button"
            accessibilityLabel={t("auth.login.noAccountA11y")}
          >
            <Text style={styles.signupText}>{t("auth.login.noAccount")}</Text>
            <Text style={styles.signupLink}>{t("auth.login.signUp")}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </ScreenShell>
  );
}

/*
 * Five style objects here were dead: socialText, primaryButton,
 * primaryButtonText, disabledButton, and the input/passwordWrap/eyeIcon trio
 * that TextField now owns. They described a button this screen stopped
 * rendering long ago and were still being maintained by hand.
 */
const styles = StyleSheet.create({
  forgotRow: { alignSelf: "flex-end", paddingVertical: 4 },
  forgotText: { color: colors.primary, fontSize: 13, fontWeight: "700" },
  formScroll: {
    flexGrow: 1,
    justifyContent: "center",
    paddingBottom: spacing.xl,
  },
  form: {
    gap: spacing.lg,
  },
  contentTight: {
    marginTop: 0,
    flex: 1,
  },
  brand: {
    alignItems: "center",
    marginBottom: spacing["3xl"],
  },
  brandSubtitle: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.sm,
  },
  loginBtn: {
    marginTop: spacing.sm,
  },
  errorText: {
    textAlign: "center",
  },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: spacing.md,
    gap: spacing.md,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.surfaceInset,
  },
  dividerText: {
    ...typography.label,
    color: colors.textSecondary,
  },
  /*
   * White fill and a pill radius are Google's and Meta's brand requirements for
   * their sign-in buttons, so this is the one control in the app that does not
   * take its surface from the palette.
   */
  socialButton: {
    backgroundColor: "#ffffff",
    borderRadius: radius.pill,
    minHeight: touchTarget.large,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: spacing.md,
  },
  socialButtonDisabled: {
    backgroundColor: colors.textSecondary,
  },
  signupRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: spacing.sm,
    minHeight: touchTarget.min,
  },
  signupText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  signupLink: {
    ...typography.bodyStrong,
    color: colors.primary,
  },
});
