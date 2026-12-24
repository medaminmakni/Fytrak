import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, StyleSheet, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import * as ImagePicker from "expo-image-picker";
import { ScreenShell } from "../../components/ScreenShell";
import { useTranslation } from "react-i18next";
import { LanguagePicker } from "../../features/profile/components/LanguagePicker";
import { CoachInviteCard } from "../../features/coaching/components/CoachInviteCard";
import { ToastService } from "../../components/Toast";
import { colors } from "../../theme/colors";
import { spacing } from "../../theme/tokens";
import { auth } from "../../config/firebase";
import { logOut } from "../../services/auth";
import { 
  subscribeToUserProfile, 
  subscribeToCoachTrainees, 
  subscribeToCoachTemplates, 
  saveUserProfile, 
  uploadProfileImage 
} from "../../services/userSession";
import type { SessionState } from "../../state/types";
import {
  ProfileAccountPanel,
  ProfileBioSection,
  CoachProfileHero,
  CoachExpertiseSection,
} from "../../features/profile/components/ProfileSections";

export function CoachProfileScreen({ session }: { session: SessionState }) {
  const navigation = useNavigation<any>();
  const [profile, setProfile] = useState<any>(null);
  const [traineeCount, setTraineeCount] = useState(0);
  const [templateCount, setTemplateCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  const [isEditingName, setIsEditingName] = useState(false);
  const [isEditingBio, setIsEditingBio] = useState(false);
  const [tempName, setTempName] = useState("");
  const [tempBio, setTempBio] = useState("");
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

    const unsubProfile = subscribeToUserProfile(
      user.uid,
      (data) => {
        setProfile(data);
        setIsLoading(false);
      },
      () => setIsLoading(false)
    );

    const unsubTrainees = subscribeToCoachTrainees(user.uid, (data) => {
      setTraineeCount(data.length);
    });

    const unsubTemplates = subscribeToCoachTemplates(user.uid, null, (data) => {
      setTemplateCount(data.length);
    });

    return () => {
      unsubProfile();
      unsubTrainees();
      unsubTemplates();
    };
  }, []);

  useEffect(() => {
    setTempName(profile?.name || auth.currentUser?.displayName || "");
  }, [profile?.name]);

  useEffect(() => {
    setTempBio(profile?.coachProfile?.bio || "");
  }, [profile?.coachProfile?.bio]);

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
      // Need to merge with existing coachProfile
      const updatedCoachProfile = {
        ...profile?.coachProfile,
        bio: tempBio.trim()
      };
      await saveUserProfile(auth.currentUser.uid, { coachProfile: updatedCoachProfile });
      setIsEditingBio(false);
      ToastService.success(t("profile.toast.bioUpdated"), t("profile.toast.bioUpdatedMessage"));
    } catch (error) {
      ToastService.error(t("profile.toast.updateFailedTitle"), t("profile.toast.bioFailed"));
    }
  };

  return (
    <ScreenShell
      title={t("profile.title")}
      subtitle={t("profile.coachSubtitle")}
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
          <CoachProfileHero
            profile={profile}
            name={tempName}
            traineeCount={traineeCount}
            templateCount={templateCount}
            experience={profile?.coachProfile?.experience ?? 0}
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
            bio={profile?.coachProfile?.bio}
            isEditing={isEditingBio}
            value={tempBio}
            onChange={setTempBio}
            onEdit={() => setIsEditingBio(true)}
            onSave={() => void handleUpdateBio()}
          />

          {/* The only way a coach can hand a client the ID the Invite tab asks for. */}
          <CoachInviteCard coachId={auth.currentUser?.uid ?? ""} />

          <CoachExpertiseSection 
            specialties={profile?.coachProfile?.specialties} 
          />

          <LanguagePicker />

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
