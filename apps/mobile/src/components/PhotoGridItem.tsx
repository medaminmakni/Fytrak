import React, { memo } from "react";
import { View, StyleSheet, Pressable, Image, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { intlLocaleFor } from "../i18n/useLocaleFormat";
import { colors } from "../theme/colors";
import { type ProgressPhoto } from "../services/userSession";

const isRenderablePhotoUrl = (url: unknown): url is string =>
  typeof url === "string" && /^https:\/\/[^\s]+$/i.test(url.trim());

const HighPerfImage = memo(({ url }: { url: string }) => {
  // A document with a missing or blank url would otherwise reach RN as
  // `uri: undefined`, which renders an unexplained broken tile. Show a neutral
  // placeholder instead of pretending an image is loading.
  if (!isRenderablePhotoUrl(url)) {
    return (
      <View style={[styles.gridPhoto, styles.gridPhotoMissing]}>
        <Ionicons name="image-outline" size={20} color={colors.iconFaint} />
      </View>
    );
  }

  return (
    <Image
      source={{ uri: url }}
      style={styles.gridPhoto}
      resizeMode="cover"
      fadeDuration={0}
    />
  );
}, (prev, next) => prev.url === next.url);

interface PhotoGridItemProps {
  photo: ProgressPhoto;
  isSelected: boolean;
  isSelectionMode: boolean;
  isCompareMode: boolean;
  isCompareSelected: boolean;
  onSelect: (p: ProgressPhoto) => void;
  onView: (url: string) => void;
  onLongPress: (p: ProgressPhoto) => void;
  width: number;
  /** True when this photo is the one the coach can see for its day. */
  isShared?: boolean;
}

export const PhotoGridItem = memo(({
  photo,
  isSelected,
  isSelectionMode,
  isCompareMode,
  isCompareSelected,
  onSelect,
  onView,
  onLongPress,
  width,
  isShared = false,
}: PhotoGridItemProps) => {
  const { t, i18n } = useTranslation();
  return (
    <Pressable accessibilityRole="button"
      style={[styles.gridPhotoBox, { width, height: width }]}
      onPress={() => {
        if (isSelectionMode || isCompareMode) {
          onSelect(photo);
        } else if (isRenderablePhotoUrl(photo.url)) {
          onView(photo.url);
        }
      }}
      onLongPress={() => onLongPress(photo)}
      delayLongPress={300}
    >
      <HighPerfImage url={photo.url} />

      {(isSelected || isCompareSelected) && (
        <View style={[styles.selectionBorderOverlay, isCompareSelected && { borderColor: colors.primary }]}>
          <View style={styles.deleteOverlay}>
            <Ionicons name={isCompareSelected ? "checkmark-circle" : "trash"} size={24} color="#fff" />
          </View>
        </View>
      )}

      {isCompareSelected && (
        <View style={styles.badgeLabel}>
          <Text style={styles.badgeText}>COMPARE</Text>
        </View>
      )}

      {/*
        Shared photos are marked, unshared ones are not.

        Only the positive state gets a badge: an unmarked thumbnail reads as
        private, which is the safe default to assume. Badging both would make
        the grid noisy and the important state harder to spot.
      */}
      {isShared && !isSelectionMode && !isCompareMode && (
        <View style={styles.sharedBadge}>
          <Ionicons name="eye" size={12} color="#000" />
          <Text style={styles.sharedBadgeText}>{t("photos.coachBadge")}</Text>
        </View>
      )}

      {!isSelectionMode && !isCompareMode && (
        <View style={styles.gridDateTag}>
          <Text style={styles.gridDateText}>
            {/^\d{4}-\d{2}-\d{2}$/.test(photo.date)
              ? new Date(`${photo.date}T12:00:00`).toLocaleDateString(intlLocaleFor(i18n.language), { month: "short", day: "numeric" })
              : t("photos.unknownDate")}
          </Text>
        </View>
      )}
    </Pressable>
  );
}, (prev, next) => {
  return prev.isSelected === next.isSelected &&
    prev.isSelectionMode === next.isSelectionMode &&
    prev.isCompareMode === next.isCompareMode &&
    prev.isCompareSelected === next.isCompareSelected &&
    prev.photo.url === next.photo.url &&
    // Without this the badge never appears: the comparator would report the
    // item unchanged and memo would keep the stale render.
    prev.isShared === next.isShared &&
    prev.width === next.width;
});

const styles = StyleSheet.create({
  gridPhotoBox: { 
    borderRadius: 12, 
    overflow: "hidden", 
    backgroundColor: colors.surfaceInset
  },
  gridPhotoMissing: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.bgDark,
  },
  gridPhoto: {
    width: "100%", 
    height: "100%" 
  },
  selectionBorderOverlay: { 
    ...StyleSheet.absoluteFillObject, 
    borderColor: colors.danger,
    borderWidth: 3, 
    borderRadius: 12, 
    backgroundColor: "rgba(255, 68, 68, 0.2)" 
  },
  deleteOverlay: { 
    flex: 1, 
    alignItems: "center", 
    justifyContent: "center" 
  },
  gridDateTag: { 
    position: "absolute", 
    bottom: 0, 
    left: 0, 
    right: 0, 
    backgroundColor: "rgba(0,0,0,0.7)", 
    paddingVertical: 4 
  },
  gridDateText: { 
    color: "#fff", 
    fontSize: 12, 
    fontWeight: "900", 
    textAlign: "center" 
  },
  badgeLabel: { 
    position: 'absolute', 
    top: 10, 
    end: 10, 
    backgroundColor: colors.primary,
    paddingHorizontal: 8, 
    paddingVertical: 4, 
    borderRadius: 6 
  },
  badgeText: {
    color: '#000',
    fontSize: 12,
    fontWeight: '900'
  },
  /* Top-start, so it cannot collide with the COMPARE badge at top-end. */
  sharedBadge: {
    position: "absolute",
    top: 6,
    start: 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: colors.primary,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
  },
  sharedBadgeText: { color: "#000", fontSize: 12, fontWeight: "900", letterSpacing: 0.3 },
});
