import React, { useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import * as ImagePicker from "expo-image-picker";
import { colors } from "../../../theme/colors";
import { Typography } from "../../../components/Typography";
import { MealDetailsForm } from "./MealDetailsForm";
import { ToastService } from "../../../components/Toast";
import { parseDecimal } from "../../../utils/decimal";

type LogMealModalProps = {
  visible: boolean;
  onClose: () => void;
  /** Resolves false when the save failed, so the form keeps what was typed. */
  onSave: (meal: any) => Promise<boolean>;
  isSaving: boolean;
};

export function LogMealModal({ visible, onClose, onSave, isSaving }: LogMealModalProps) {
  const { t } = useTranslation();
  // Food search lives inside MealDetailsForm — searching is not state this
  // modal needs to know about.

  // FORM STATE
  const [mealName, setMealName] = useState("");
  const [calories, setCalories] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fats, setFats] = useState("");
  const [mealImageUri, setMealImageUri] = useState<string | null>(null);

  const handleCapturePhoto = async () => {
    const permissionResult = await ImagePicker.requestCameraPermissionsAsync();
    if (!permissionResult.granted) {
      ToastService.error(t("nutrition.toast.permissionTitle"), t("nutrition.toast.cameraNeeded"));
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.5
    });
    if (!result.canceled) setMealImageUri(result.assets[0].uri);
  };

  const handleSave = async () => {
    if (!mealName.trim() || !parseDecimal(calories)) {
      ToastService.error(t("nutrition.toast.missingInfoTitle"), t("nutrition.toast.needNameCalories"));
      return;
    }
    
    const saved = await onSave({
      name: mealName.trim(),
      calories: parseDecimal(calories),
      protein: parseDecimal(protein) ?? 0,
      carbs: parseDecimal(carbs) ?? 0,
      fats: parseDecimal(fats) ?? 0,
      imageUri: mealImageUri
    });

    if (!saved) return;

    // Reset local state. The search box is not reset here — it belongs to
    // MealDetailsForm, which already clears it the moment a food is chosen.
    setMealName(""); setCalories(""); setProtein(""); setCarbs(""); setFats(""); setMealImageUri(null);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView 
        behavior={Platform.OS === "ios" ? "padding" : "height"} 
        style={styles.modalOverlay}
      >
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <View>
              <Typography variant="h2" style={styles.modalTitle}>{t("mealForm.modalTitle")}</Typography>
              <Typography variant="label" color={colors.textMuted}>{t("mealForm.modalSubtitle")}</Typography>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={t("a11y.close")} onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={24} color="#fff" />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {/*
              The form lives in MealDetailsForm now, so the coach's meal
              template editor renders the identical thing rather than a
              lookalike. This modal keeps what is genuinely its own: the sheet,
              the header, and what "save" means.
            */}
            <MealDetailsForm
              name={mealName}
              onNameChange={setMealName}
              calories={calories}
              protein={protein}
              carbs={carbs}
              fats={fats}
              onCaloriesChange={setCalories}
              onProteinChange={setProtein}
              onCarbsChange={setCarbs}
              onFatsChange={setFats}
              imageUri={mealImageUri}
              onCapturePhoto={handleCapturePhoto}
              onRemovePhoto={() => setMealImageUri(null)}
            />

            <Pressable accessibilityRole="button"
              style={[styles.saveBtn, (!mealName.trim() || !parseDecimal(calories) || isSaving) && styles.saveBtnDisabled]}
              onPress={handleSave}
              disabled={isSaving}
            >
              {isSaving ? (
                <ActivityIndicator color="#000" />
              ) : (
                <>
                  <Text style={styles.saveBtnText}>{t("mealForm.save")}</Text>
                  <View style={styles.btnIconCircle}>
                    <Ionicons name="checkmark" size={18} color="#000" />
                  </View>
                </>
              )}
            </Pressable>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// Only the sheet's own chrome remains. Everything the form used moved to
// MealDetailsForm with it, rather than being left here to rot.
const styles = StyleSheet.create({
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.9)", justifyContent: "flex-end" },
  modalContent: { backgroundColor: "#000", borderTopLeftRadius: 32, borderTopRightRadius: 32, height: "92%", padding: 24, borderWidth: 1, borderColor: colors.surfaceInset },
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 24 },
  modalTitle: { color: "#fff" },
  closeBtn: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#222" },
  saveBtn: { backgroundColor: colors.primary, height: 60, borderRadius: 20, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12 },
  saveBtnDisabled: { opacity: 0.5 },
  saveBtnText: { color: "#000", fontWeight: "900", fontSize: 14, letterSpacing: 1 },
  btnIconCircle: { width: 32, height: 32, borderRadius: 16, backgroundColor: "rgba(0,0,0,0.1)", alignItems: "center", justifyContent: "center" },
});
