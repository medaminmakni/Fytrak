import { ViewerBackButton } from "../../../components/ViewerBackButton";
import { ToastService } from "../../../components/Toast";
import React, { useState, useCallback, useMemo } from "react";
import { StyleSheet, View, Pressable, Text, Image, Modal, Dimensions, FlatList, ActivityIndicator } from "react-native";
import { colors } from "../../../theme/colors";
import { spacing } from "../../../theme/tokens";
import { Typography } from "../../../components/Typography";
import { Ionicons } from "@expo/vector-icons";
import { useLocaleFormat } from "../../../i18n/useLocaleFormat";
import { PhotoGridItem } from "../../../components/PhotoGridItem";
import { ProgressCamera } from "../../../components/ProgressCamera";
import { CompareSlider } from "../../../components/CompareSlider";
import { useUserProfile } from "../../../hooks/useUserProfile";
import { useProgressPhotos } from "../../../hooks/useProgressPhotos";
import { useNavigation } from "@react-navigation/native";
import type { ProgressPhoto } from "../../../services/userSession";

const GAP = 8;

export function PhotosTab() {
  const { width: windowWidth } = Dimensions.get("window");
  const navigation = useNavigation<any>();
  const { t, formatDate } = useLocaleFormat();
  const { profile: userProfile } = useUserProfile();
  const {
    photos,
    isSaving,
    handleCapture,
    handlePickPhoto,
    handleDeleteSelected: deleteSelected,
    // `isShared` only — the grid still badges shared photos, but the decision
    // itself is made in Progress > Daily.
    isShared,
  } = useProgressPhotos();

  // Photo UI State
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [isCompareMode, setIsCompareMode] = useState(false);
  const [selection, setSelection] = useState<string[]>([]);
  const [compareSelection, setCompareSelection] = useState<ProgressPhoto[]>([]);
  const [isCameraVisible, setIsCameraVisible] = useState(false);
  const [activeComparePair, setActiveComparePair] = useState<[ProgressPhoto, ProgressPhoto] | null>(null);

  const itemWidth = useMemo(() => Math.floor((windowWidth - (spacing.xl * 2) - (spacing.sm * 2) - (GAP * 2)) / 3), [windowWidth]);

  const handleCameraCapture = async (uri: string) => {
    setIsCameraVisible(false);
    await handleCapture(uri);
  };

  const toggleSelection = useCallback((p: ProgressPhoto) => {
    if (isCompareMode) {
      setCompareSelection(prev => {
        const isAlreadySelected = prev.find(x => x.id === p.id);
        if (isAlreadySelected) return prev.filter(x => x.id !== p.id);
        if (prev.length >= 2) {
          ToastService.success(t("photos.toast.limitTitle"), t("photos.toast.limitMessage"));
          return prev;
        }
        return [...prev, p];
      });
      return;
    }
    setSelection(prev => {
      const next = prev.includes(p.id) ? prev.filter(id => id !== p.id) : [...prev, p.id];
      if (next.length === 0) setIsSelectionMode(false);
      return next;
    });
  }, [isCompareMode, t]);

  const handleLongPress = useCallback((p: ProgressPhoto) => {
    if (!isSelectionMode && !isCompareMode) {
      setIsSelectionMode(true);
      setSelection([p.id]);
    }
  }, [isSelectionMode, isCompareMode]);

  const handleDeleteSelected = () => {
    deleteSelected(selection, ({ removedIds, failedIds }) => {
      if (removedIds.length > 0) {
        setSelection((current) => current.filter((id) => !removedIds.includes(id)));
      }
      if (failedIds.length === 0) {
        setSelection([]);
        setIsSelectionMode(false);
      }
    });
  };

  const startComparison = () => {
    if (compareSelection.length !== 2) return;
    const sorted = [...compareSelection].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    setActiveComparePair([sorted[0], sorted[1]]);
  };

  const hasPhotoAccess = userProfile?.isPremium === true || userProfile?.assignmentStatus === "assigned";

  if (!hasPhotoAccess) {
    return (
      <View style={styles.lockedContainer}>
        <View style={styles.vaultLocked}>
          <View style={styles.vaultLockedIcon}>
            <Ionicons name="images" size={32} color="#333" />
          </View>
          <Typography variant="h2" style={{ marginBottom: 12 }}>{t("photos.lockedTitle")}</Typography>
          <Text style={styles.vaultLockedDesc}>{t("photos.lockedDesc")}</Text>
          <Pressable accessibilityRole="button" style={styles.vaultLockedCta} onPress={() => navigation.navigate("CoachAssignment")}>
            <Ionicons name="sparkles" size={14} color="#000" />
            <Text style={styles.vaultLockedCtaText}>{t("photos.lockedCta")}</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Typography variant="h2">
            {isCompareMode ? t("photos.selectTwo") : isSelectionMode ? t("photos.selected", { count: selection.length }) : t("photos.title")}
          </Typography>
          <Typography variant="bodySmall" color={colors.textMuted}>
            {isCompareMode ? t("photos.compareHint") : isSelectionMode ? t("photos.selectHint") : t("photos.subtitle")}
          </Typography>
        </View>
        <View style={styles.headerActions}>
          {isCompareMode || isSelectionMode ? (
            <Pressable accessibilityRole="button"
              style={styles.cancelBtn}
              onPress={() => { setIsCompareMode(false); setIsSelectionMode(false); setSelection([]); setCompareSelection([]); }}
            >
              <Text style={styles.cancelText}>{t("photos.cancel")}</Text>
            </Pressable>
          ) : (
            <>
              <Pressable accessibilityRole="button" accessibilityLabel={t("a11y.comparePhotos")} style={styles.actionBtn} onPress={() => setIsCompareMode(true)}>
                <Ionicons name="git-compare-outline" size={20} color={colors.primary} />
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={t("a11y.addPhoto")} style={styles.addBtn} disabled={isSaving} onPress={() => handlePickPhoto(() => setIsCameraVisible(true))}>
                <Ionicons name="add" size={24} color="#000" />
              </Pressable>
            </>
          )}
          {isSelectionMode && (
            <Pressable accessibilityRole="button" accessibilityLabel={t("a11y.deleteSelected")} style={styles.deleteBtn} disabled={isSaving} onPress={handleDeleteSelected}>
              {isSaving
                ? <ActivityIndicator size="small" color={colors.danger} />
                : <Ionicons name="trash-outline" size={20} color={colors.danger} />}
            </Pressable>
          )}
          {isCompareMode && compareSelection.length === 2 && (
            <Pressable accessibilityRole="button" accessibilityLabel={t("a11y.comparePhotos")} style={styles.compareActiveBtn} onPress={startComparison}>
              <Ionicons name="swap-horizontal" size={20} color="#000" />
            </Pressable>
          )}
        </View>
      </View>

      <FlatList
        data={photos}
        keyExtractor={(item) => item.id}
        numColumns={3}
        contentContainerStyle={styles.galleryScroll}
        columnWrapperStyle={styles.columnWrapper}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="camera-outline" size={48} color="#222" />
            <Text style={styles.emptyText}>{t("photos.empty")}</Text>
            <Pressable accessibilityRole="button" style={styles.emptyAddBtn} onPress={() => setIsCameraVisible(true)}>
              <Text style={styles.emptyAddBtnText}>{t("photos.takeFirst")}</Text>
            </Pressable>
          </View>
        }
        renderItem={({ item }: { item: ProgressPhoto }) => (
          <PhotoGridItem
            photo={item}
            isSelected={selection.includes(item.id)}
            isSelectionMode={isSelectionMode}
            isCompareMode={isCompareMode}
            isCompareSelected={compareSelection.some(x => x.id === item.id)}
            onSelect={toggleSelection}
            onView={setSelectedPhoto}
            onLongPress={handleLongPress}
            width={itemWidth}
            isShared={isShared(item)}
          />
        )}
      />

      <Pressable accessibilityRole="button" accessibilityLabel={t("a11y.takePhoto")} style={styles.fab} disabled={isSaving} onPress={() => setIsCameraVisible(true)}>
        <Ionicons name="camera" size={28} color="#000" />
      </Pressable>

      {/* MODALS */}
      <Modal visible={!!activeComparePair} transparent={false} animationType="slide" onRequestClose={() => setActiveComparePair(null)}>
        {activeComparePair && (
          <CompareSlider
            beforeUri={activeComparePair[0].url}
            afterUri={activeComparePair[1].url}
            beforeDate={formatDate(activeComparePair[0].clientDateKey || activeComparePair[0].date) ?? activeComparePair[0].date}
            afterDate={formatDate(activeComparePair[1].clientDateKey || activeComparePair[1].date) ?? activeComparePair[1].date}
            onClose={() => setActiveComparePair(null)}
          />
        )}
      </Modal>

      <Modal visible={isCameraVisible} transparent={false} animationType="slide" onRequestClose={() => setIsCameraVisible(false)}>
        <ProgressCamera
          onClose={() => setIsCameraVisible(false)}
          onCapture={handleCameraCapture}
          overlayUri={photos[0]?.url && /^https:\/\/[^\s]+$/i.test(photos[0].url) ? photos[0].url : undefined}
        />
      </Modal>

      <Modal visible={!!selectedPhoto} transparent={true} animationType="fade" onRequestClose={() => setSelectedPhoto(null)}>
        <View style={styles.viewerOverlay}>
          <ViewerBackButton
            onPress={() => setSelectedPhoto(null)}
            accessibilityLabel={t("photos.backA11y")}
          />
          {selectedPhoto && (
            <View style={styles.viewerContent}>
              {/*
                Viewing only. Sharing is chosen in Progress > Daily, on the
                visual check-in section that IS the report — one place to make
                the decision rather than the same control in two.
              */}
              <Image source={{ uri: selectedPhoto }} style={styles.viewerImage} resizeMode="contain" />
            </View>
          )}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: spacing.sm,
  },
  lockedContainer: {
    flex: 1,
    padding: spacing.sm,
    paddingTop: 0,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  headerActions: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
  },
  addBtn: {
    backgroundColor: colors.primary,
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  actionBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.surfaceInset,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.surfaceInset,
  },
  cancelBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  cancelText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: "700",
  },
  deleteBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#251414",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#5a2222",
  },
  compareActiveBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  galleryScroll: {
    paddingBottom: 80,
  },
  columnWrapper: {
    gap: GAP,
    marginBottom: GAP,
    justifyContent: "flex-start",
  },
  emptyState: {
    marginTop: 60,
    alignItems: "center",
    padding: 40,
  },
  emptyText: {
    color: colors.textDim,
    textAlign: "center",
    fontSize: 14,
    fontWeight: "600",
    marginTop: 16,
    marginBottom: 24,
  },
  emptyAddBtn: {
    backgroundColor: colors.surfaceInset,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.surfaceInset,
  },
  emptyAddBtnText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 1,
  },
  vaultLocked: {
    alignItems: "center",
    padding: 30,
    backgroundColor: colors.surface,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: colors.surfaceInset,
    borderStyle: "dashed",
    marginTop: 20,
  },
  vaultLockedIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.surfaceInset,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "#333",
  },
  vaultLockedDesc: {
    color: colors.textMuted,
    fontSize: 13,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 30,
    paddingHorizontal: 10,
  },
  vaultLockedCta: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.primary,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 16,
    gap: 10,
  },
  vaultLockedCtaText: {
    color: "#000",
    fontSize: 13,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  fab: {
    position: "absolute",
    bottom: 100,
    end: 30,
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    elevation: 8,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    zIndex: 10,
  },
  viewerOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.95)",
    justifyContent: "center",
  },
  // viewerClose removed — ViewerBackButton owns the dismiss control now.
  viewerContent: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  viewerImage: {
    width: "100%",
    height: "80%",
  },
});
