import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, StyleSheet, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../../navigation/types";
import * as ImagePicker from "expo-image-picker";
import { ScreenShell } from "../../components/ScreenShell";
import { useTranslation } from "react-i18next";
import { EndCoachingButton } from "../../features/coaching/components/EndCoachingButton";
import { LanguagePicker } from "../../features/profile/components/LanguagePicker";
import { ToastService } from "../../components/Toast";
import { colors } from "../../theme/colors";
import { spacing } from "../../theme/tokens";
import { auth } from "../../config/firebase";
import { logOut } from "../../services/auth";
import { saveUserProfile, uploadProfileImage } from "../../services/userSession";
import type { SessionState } from "../../state/types";
import { useProfileOverview } from "../../features/profile/hooks/useProfileOverview";
import {
  ProfileAccountPanel,
  ProfileBioSection,
  ProfileHero,
  ProfileProgressPanel,
} from "../../features/profile/components/ProfileSections";

export function ProfileScreen({ session }: { session: SessionState }) {
  const {
    profile,
    isLoading,
    totalVolume,
    weeklyWorkouts,
    streakDays,
    weeklyCharts,
    weeklyTotals,
    completionPercent,
  } = useProfileOverview();

  const [isEditingName, setIsEditingName] = useState(false);
  const [isEditingBio, setIsEditingBio] = useState(false);
  const [tempName, setTempName] = useState("");
  const [tempBio, setTempBio] = useState("");
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  useEffect(() => {
    setTempName(profile?.name || auth.currentUser?.displayName || "");
  }, [profile?.name]);

  useEffect(() => {
    setTempBio(profile?.bio || "");
  }, [profile?.bio]);

  useEffect(() => {
    if (!isLoading) {
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 320,
        useNativeDriver: true,
      }).start();
    }
  }, [fadeAnim, isLoading]);

  const { t } = useTranslation();

  const handleLogout = () => {
    ToastService.confirm({
      title: t("home.toast.signOutTitle"),
      message: t("home.toast.signOutMessage"),
      confirmLabel: t("home.toast.signOut"),
      destructive: true,
      onConfirm: async () => {
        try {
          await logOut();
          ToastService.info(t("home.toast.signedOutTitle"), t("home.toast.signedOutMessage"));
        } catch (error) {
          ToastService.error(t("home.toast.signOutFailedTitle"), error instanceof Error ? error.message : t("home.toast.signOutFailedMessage"));
        }
      },
    });
  };

  const handleUpdateName = async () => {
    const cleanName = tempName.trim();
    if (!auth.currentUser || !cleanName) {
      setIsEditingName(false);
      return;
    }

    try {
      await saveUserProfile(auth.currentUser.uid, { name: cleanName });
      setIsEditingName(false);
      ToastService.success(t("profile.toast.nameUpdated"), t("profile.toast.nameUpdatedMessage"));
    } catch (error) {
      ToastService.error(t("profile.toast.updateFailedTitle"), t("profile.toast.nameFailed"));
    }
  };

  const handlePickImage = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        ToastService.error(t("profile.toast.permissionTitle"), t("profile.toast.permissionMessage"));
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.65,
      });

      if (!result.canceled && auth.currentUser) {
        setIsUploadingImage(true);
        await uploadProfileImage(auth.currentUser.uid, result.assets[0].uri);
        ToastService.success(t("profile.toast.photoUpdated"), t("profile.toast.photoUpdatedMessage"));
      }
    } catch (error) {
      ToastService.error(t("profile.toast.photoFailedTitle"), t("profile.toast.photoFailedMessage"));
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleUpdateBio = async () => {
    if (!auth.currentUser) {
      setIsEditingBio(false);
      return;
    }

    try {
      await saveUserProfile(auth.currentUser.uid, { bio: tempBio.trim() });
      setIsEditingBio(false);
      ToastService.success(t("profile.toast.bioUpdated"), t("profile.toast.bioUpdatedMessage"));
    } catch (error) {
      ToastService.error(t("profile.toast.updateFailedTitle"), t("profile.toast.bioFailed"));
    }
  };

  return (
    <ScreenShell
      title={t("profile.title")}
      subtitle={session.selectedCoachName ? t("profile.subtitleWithCoach") : t("profile.subtitle")}
      leftActionIcon="arrow-back"
      onLeftAction={() => navigation.goBack()}
      contentStyle={styles.shellContent}
    >
      {isLoading ? (
        <View style={styles.loader}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      ) : (
        <Animated.ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          style={{ opacity: fadeAnim }}
        >
          <ProfileHero
            profile={profile}
            name={tempName}
            streakDays={streakDays}
            weeklyWorkouts={weeklyWorkouts}
            totalVolume={totalVolume}
            isEditingName={isEditingName}
            onNameChange={setTempName}
            onSaveName={() => void handleUpdateName()}
            onEditName={() => setIsEditingName(true)}
            onPickImage={() => void handlePickImage()}
          />

          {isUploadingImage ? (
            <View style={styles.uploading}>
              <ActivityIndicator color={colors.primary} />
            </View>
          ) : null}

          <ProfileBioSection
            bio={profile?.bio}
            isEditing={isEditingBio}
            value={tempBio}
            onChange={setTempBio}
            onEdit={() => setIsEditingBio(true)}
            onSave={() => void handleUpdateBio()}
          />

          <ProfileProgressPanel
            weeklyCharts={weeklyCharts}
            weeklyTotals={weeklyTotals}
          />

          <LanguagePicker />

          {profile?.assignmentStatus === "assigned" ? (
            <View style={styles.endCoaching}>
              <EndCoachingButton
                viewer="client"
                assignmentId={profile.activeAssignmentId}
                name={profile.selectedCoachName}
              />
            </View>
          ) : null}

          <ProfileAccountPanel
            profile={profile}
            onLogout={handleLogout}
            onDeleteAccount={() => navigation.navigate("DeleteAccount")}
          />
        </Animated.ScrollView>
      )}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  endCoaching: { paddingHorizontal: spacing.lg, paddingTop: spacing.xl },
  shellContent: {
    paddingBottom: 0,
    marginTop: spacing.md,
  },
  loader: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  scrollContent: {
    gap: spacing.md,
    paddingBottom: spacing["4xl"],
  },
  uploading: {
    marginTop: -spacing.sm,
    alignItems: "center",
  },
});
