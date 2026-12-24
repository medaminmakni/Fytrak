import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import * as Haptics from "expo-haptics";
import { colors } from "../../../theme/colors";
import { useFoodSearch } from "../../../hooks/useFoodSearch";
import type { FoodItem } from "../../../services/nutritionSearchService";
import { baseAmount, macrosForAmount } from "../foodPortion";
import { parseDecimal } from "../../../utils/decimal";

/**
 * The meal form: search the database, or fill it in by hand.
 *
 * This IS the "Log a Meal" body, lifted out of `LogMealModal` unchanged so it
 * can be used somewhere else. It was previously locked inside that modal, and
 * the coach's meal-template editor had grown its own unrelated form — a
 * description box and two macro inputs — because there was nothing to reuse.
 *
 * Extracted rather than reimplemented. A second thing that looks almost like
 * the meal form is how the two drift apart, which is what happened the first
 * time.
 *
 * Fully controlled: the caller owns name, macros and image, so the same form
 * serves logging a meal (which saves a log) and building a template (which
 * saves a reusable plan). Only the food search is internal, because searching
 * is not state anyone outside needs.
 */
export type MealDetailsFormProps = {
  name: string;
  onNameChange: (value: string) => void;

  /** Strings, because these are text inputs and "" is not 0. */
  calories: string;
  protein: string;
  carbs: string;
  fats: string;
  onCaloriesChange: (value: string) => void;
  onProteinChange: (value: string) => void;
  onCarbsChange: (value: string) => void;
  onFatsChange: (value: string) => void;

  namePlaceholder?: string;
  /**
   * The photo is optional because a TEMPLATE has nothing to photograph — it is
   * a plan for a meal that has not been eaten yet.
   */
  imageUri?: string | null;
  onCapturePhoto?: () => void;
  onRemovePhoto?: () => void;
};

export function MealDetailsForm({
  name,
  onNameChange,
  calories,
  protein,
  carbs,
  fats,
  onCaloriesChange,
  onProteinChange,
  onCarbsChange,
  onFatsChange,
  namePlaceholder,
  imageUri = null,
  onCapturePhoto,
  onRemovePhoto,
}: MealDetailsFormProps) {
  const { t } = useTranslation();
  const { query, setQuery, results, isSearching, emptyReason } = useFoodSearch();

  /* Selecting a food FILLS the form. Nothing is committed here — the caller
     decides what the filled form means. */
  const [pickedFood, setPickedFood] = useState<FoodItem | null>(null);
  const [amount, setAmount] = useState("");

  // The caller empties the name after saving: the next meal starts clean.
  useEffect(() => {
    if (!name) setPickedFood(null);
  }, [name]);

  const fillMacros = (item: FoodItem, eaten: number) => {
    const macros = macrosForAmount(item, item.per, eaten);
    onCaloriesChange(String(macros.calories));
    onProteinChange(String(macros.protein));
    onCarbsChange(String(macros.carbs));
    onFatsChange(String(macros.fats));
  };

  const changeAmount = (text: string) => {
    setAmount(text);
    const eaten = parseDecimal(text);
    if (pickedFood && eaten !== null) fillMacros(pickedFood, eaten);
  };

  const selectFood = (item: FoodItem) => {
    onNameChange(item.name);
    setPickedFood(item);
    setAmount(String(baseAmount(item.per)));
    fillMacros(item, baseAmount(item.per));
    setQuery("");
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  };

  return (
    <>
      {/* SEARCH SECTION */}
      <View style={styles.searchBarWrapper}>
        <Ionicons name="search" size={18} color={colors.iconFaint} style={styles.searchIcon} />
        <TextInput accessibilityLabel={t("mealForm.searchPlaceholder")}
          style={styles.input}
          placeholder={t("mealForm.searchPlaceholder")}
          placeholderTextColor={colors.textDim}
          value={query}
          onChangeText={setQuery}
        />
        {isSearching && <ActivityIndicator size="small" color={colors.primary} style={styles.loader} />}
      </View>

      {results.length > 0 && query.length >= 2 && (
        <View style={styles.searchResultsBox}>
          {results.map((food) => (
            <Pressable accessibilityRole="button" key={food.id} style={styles.searchResultItem} onPress={() => selectFood(food)}>
              <View style={styles.resultIconBg}>
                <Ionicons name="fast-food" size={16} color={food.isVerified ? colors.primary : colors.iconFaint} />
              </View>
              <View style={{ flex: 1 }}>
                <View style={styles.nameRow}>
                  <Text style={styles.resultTitle}>{food.name}</Text>
                  {food.isVerified && (
                    <View style={styles.verifiedBadge}>
                      <Ionicons name="checkmark-circle" size={10} color="#000" />
                    </View>
                  )}
                </View>
                <Text style={styles.resultSub}>{t(food.per === "100g" ? "mealForm.resultKcalPer100" : "mealForm.resultKcalServing", { brand: food.brand || t("mealForm.genericBrand"), kcal: food.calories })}</Text>
              </View>
              <Ionicons name="add-circle" size={20} color={colors.primary} />
            </Pressable>
          ))}
        </View>
      )}

      {emptyReason && (
        <Text style={styles.searchNote} accessibilityLiveRegion="polite">
          {t(emptyReason === "failed" ? "mealForm.searchFailed" : "mealForm.searchNoMatch")}
        </Text>
      )}

      {/* FORM SECTION */}
      <View style={styles.formSection}>
        <View style={styles.mealInputRow}>
          <TextInput accessibilityLabel={namePlaceholder ?? t("mealForm.namePlaceholder")}
            style={styles.mainMealInput}
            placeholder={namePlaceholder ?? t("mealForm.namePlaceholder")}
            placeholderTextColor="#333"
            value={name}
            onChangeText={onNameChange}
          />
          {onCapturePhoto && (
            <Pressable accessibilityRole="button" accessibilityLabel={t("a11y.addPhoto")} style={[styles.photoBtn, imageUri && styles.photoBtnActive]} onPress={onCapturePhoto}>
              <Ionicons name={imageUri ? "checkmark" : "camera"} size={20} color={imageUri ? "#000" : "#fff"} />
            </Pressable>
          )}
        </View>

        {imageUri && (
          <View style={styles.imagePreview}>
            <Image source={{ uri: imageUri }} style={styles.previewImg} />
            {onRemovePhoto && (
              <Pressable accessibilityRole="button" accessibilityLabel={t("a11y.removePhoto")} hitSlop={8} style={styles.removeImgBtn} onPress={onRemovePhoto}>
                <Ionicons name="close" size={14} color="#fff" />
              </Pressable>
            )}
          </View>
        )}

        {pickedFood && (
          <View style={styles.amountRow}>
            <Text style={styles.amountLabel}>
              {t(pickedFood.per === "100g" ? "mealForm.amountGrams" : "mealForm.amountServings")}
            </Text>
            <TextInput
              style={styles.amountInput}
              keyboardType="decimal-pad"
              value={amount}
              onChangeText={changeAmount}
              selectTextOnFocus
              accessibilityLabel={t(pickedFood.per === "100g" ? "mealForm.amountGrams" : "mealForm.amountServings")}
            />
          </View>
        )}

        <View style={styles.macroGrid}>
          <MacroField label={t("mealForm.calories")} value={calories} onChange={onCaloriesChange} icon="flame" color="#FF9500" unit="kcal" />
          <MacroField label={t("mealForm.protein")} value={protein} onChange={onProteinChange} icon="flash" color="#4ade80" unit="g" />
          <MacroField label={t("mealForm.carbs")} value={carbs} onChange={onCarbsChange} icon="restaurant" color={colors.primary} unit="g" />
          <MacroField label={t("mealForm.fats")} value={fats} onChange={onFatsChange} icon="water" color="#f87171" unit="g" />
        </View>
      </View>
    </>
  );
}

/** Exported: PrescribeMealScreen keeps its own near-identical copy today. */
export function MacroField({ label, value, onChange, icon, color, unit }: any) {
  return (
    <View style={styles.macroCard}>
      <View style={styles.macroHeader}>
        <View style={[styles.macroIconBg, { backgroundColor: `${color}15` }]}>
          <Ionicons name={icon} size={12} color={color} />
        </View>
        <Text style={[styles.macroLabel, { color }]}>{label}</Text>
      </View>
      <View style={styles.macroInputWrap}>
        <TextInput accessibilityLabel={label}
          style={styles.macroInput}
          placeholder="0"
          placeholderTextColor="#222"
          keyboardType="numeric"
          value={value}
          onChangeText={onChange}
        />
        <Text style={styles.macroUnit}>{unit}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  searchBarWrapper: { flexDirection: "row", alignItems: "center", backgroundColor: colors.bg, borderRadius: 16, paddingHorizontal: 16, height: 56, borderWidth: 1, borderColor: colors.surfaceInset, marginBottom: 12 },
  searchIcon: { marginEnd: 12 },
  loader: { marginStart: 12 },
  input: { flex: 1, color: "#fff", fontSize: 15, fontWeight: "600" },
  searchNote: { color: colors.textSecondary, fontSize: 13, marginBottom: 12, marginHorizontal: 4 },
  searchResultsBox: { backgroundColor: colors.bg, borderRadius: 20, marginBottom: 20, borderWidth: 1, borderColor: colors.surfaceInset, overflow: "hidden" },
  searchResultItem: { flexDirection: "row", alignItems: "center", padding: 14, borderBottomWidth: 1, borderBottomColor: colors.surface, gap: 12 },
  resultIconBg: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  resultTitle: { color: "#fff", fontSize: 14, fontWeight: "700" },
  resultSub: { color: colors.textMuted, fontSize: 12, fontWeight: "600" },
  verifiedBadge: { backgroundColor: colors.primary, width: 14, height: 14, borderRadius: 7, alignItems: "center", justifyContent: "center" },
  formSection: { backgroundColor: colors.bg, borderRadius: 24, padding: 20, borderWidth: 1, borderColor: colors.surfaceInset, marginBottom: 20 },
  mealInputRow: { flexDirection: "row", alignItems: "center", gap: 12, borderBottomWidth: 1, borderBottomColor: colors.surface, paddingBottom: 10 },
  mainMealInput: { flex: 1, fontSize: 20, fontWeight: "800", color: "#fff" },
  photoBtn: { width: 44, height: 44, borderRadius: 12, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#222" },
  photoBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  imagePreview: { marginTop: 16, position: "relative" },
  previewImg: { width: "100%", height: 150, borderRadius: 16 },
  removeImgBtn: { position: "absolute", top: 8, right: 8, backgroundColor: "rgba(255,0,0,0.8)", width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  amountRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, marginTop: 16 },
  amountLabel: { flex: 1, color: colors.textSecondary, fontSize: 14, fontWeight: "700" },
  amountInput: { minWidth: 96, minHeight: 48, borderRadius: 12, paddingHorizontal: 16, backgroundColor: colors.surfaceInset, color: colors.text, fontSize: 18, fontWeight: "800", textAlign: "center" },
  macroGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 20 },
  macroCard: { flex: 1, minWidth: "47%", backgroundColor: colors.surface, borderRadius: 16, padding: 12, borderWidth: 1, borderColor: colors.surfaceInset },
  macroHeader: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 8 },
  macroIconBg: { width: 24, height: 24, borderRadius: 6, alignItems: "center", justifyContent: "center" },
  macroLabel: { fontSize: 12, fontWeight: "900", letterSpacing: 0.5 },
  macroInputWrap: { flexDirection: "row", alignItems: "baseline", gap: 4 },
  macroInput: { fontSize: 20, fontWeight: "900", color: "#fff", padding: 0 },
  macroUnit: { fontSize: 12, fontWeight: "700", color: colors.textDim },
});
