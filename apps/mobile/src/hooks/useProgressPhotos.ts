/**
 * useProgressPhotos — Subscribes to progress photos and provides CRUD handlers.
 * Extracts photo management logic from ProgressScreen.
 */
import { ToastService } from "../components/Toast";
import i18n from "../i18n";
import { useCallback, useState, useEffect } from "react";
import * as ImagePicker from "expo-image-picker";
import {
  subscribeToProgressPhotos,
  saveProgressPhoto,
  deleteProgressPhoto,
  setDailyReportPhoto,
  type ProgressPhoto,
} from "../services/profileService";
import { subscribeToSharedPhotoIds } from "../services/dailyReportService";
import { uploadProgressPhoto } from "../services/cloudinaryUpload";
import { subscribeWithCache } from "../data/subscriptions/subscriptionCache";
import { useCurrentUser } from "./useCurrentUser";
import { useUserProfile } from "./useUserProfile";
import { clientDateFields, resolveClientDateContext } from "../utils/dateKeys";

export function useProgressPhotos() {
  const uid = useCurrentUser();
  const { profile } = useUserProfile();
  const [photos, setPhotos] = useState<ProgressPhoto[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!uid) return;
    // Cached: both DailyTab and PhotosTab consume this hook and ProgressScreen
    // keeps every tab mounted, so this was two identical listeners.
    const unsubscribe = subscribeWithCache<ProgressPhoto[]>(
      `progressPhotos:${uid}`,
      (emit) => subscribeToProgressPhotos(uid, emit),
      setPhotos
    );
    return unsubscribe;
  }, [uid]);

  /*
   * Which photo is shared for each day.
   *
   * The range is derived from the photos already loaded rather than from a
   * fixed window, so this reads exactly the days that can appear in the grid
   * and no more. With no photos it subscribes to nothing at all.
   */
  const [sharedByDateKey, setSharedByDateKey] = useState<Record<string, string>>({});

  const photoDateKeys = photos
    .map((photo) => photo.clientDateKey || photo.date)
    .filter(Boolean)
    .sort();
  const firstDateKey = photoDateKeys[0] ?? "";
  const lastDateKey = photoDateKeys[photoDateKeys.length - 1] ?? "";

  useEffect(() => {
    if (!uid || !firstDateKey || !lastDateKey) {
      setSharedByDateKey({});
      return;
    }
    return subscribeToSharedPhotoIds(uid, firstDateKey, lastDateKey, setSharedByDateKey);
  }, [uid, firstDateKey, lastDateKey]);

  /** True when THIS photo is the one shared for its day. */
  const isShared = useCallback(
    (photo: ProgressPhoto) => sharedByDateKey[photo.clientDateKey || photo.date] === photo.id,
    [sharedByDateKey]
  );

  /**
   * Uploads the day's photo and records its metadata.
   *
   * The two failure modes are reported separately on purpose. If the upload
   * fails nothing was stored. If the upload succeeded but the metadata write
   * failed, the image IS already on the media provider — telling the client
   * "failed to upload" would be false, and they deserve to know a copy exists.
   */
  const handleCapture = useCallback(async (uri: string) => {
    if (!uid) return;
    if (!uri) {
      ToastService.error(i18n.t("photos.toast.noPhotoTitle"), i18n.t("photos.toast.noPhotoMessage"));
      return;
    }

    let uploadedUrl: string | null = null;
    try {
      setIsSaving(true);

      try {
        const result = await uploadProgressPhoto(uri);
        uploadedUrl = result.secureUrl;
      } catch (error) {
        console.error("[ProgressPhotos] Upload failed:", error);
        ToastService.error(i18n.t("photos.toast.uploadFailedTitle"), i18n.t("photos.toast.uploadFailedMessage"));
        return;
      }

      try {
        // Adds a document. Several photos can share a day — front, side and
        // back are how these are normally taken.
        await saveProgressPhoto(uid, {
          url: uploadedUrl,
          ...clientDateFields(resolveClientDateContext(profile?.timezone)),
          type: "front",
        });
      } catch (error) {
        console.error("[ProgressPhotos] Metadata write failed:", error);
        ToastService.error(i18n.t("photos.toast.notSavedTitle"), i18n.t("photos.toast.notSavedMessage"));
        return;
      }

      // Says explicitly that saving is not sharing. Someone photographing
      // their body deserves to know the coach cannot see it yet.
      ToastService.success(i18n.t("photos.toast.savedTitle"), i18n.t("photos.toast.savedMessage"));
    } finally {
      setIsSaving(false);
    }
  }, [uid, profile?.timezone]);

  const handlePickFromLibrary = useCallback(async () => {
    const { status, canAskAgain } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      // Previously a silent return, which looked like the app had frozen.
      ToastService.error(i18n.t("photos.toast.accessTitle"), canAskAgain
          ? i18n.t("photos.toast.accessAsk")
          : i18n.t("photos.toast.accessOff"));
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: false,
      quality: 0.8,
    });

    // Guards both cancellation and an empty//malformed asset list, either of
    // which previously risked reading `assets[0].uri` off undefined.
    if (result.canceled) return;
    const pickedUri = result.assets?.[0]?.uri;
    if (!pickedUri) {
      ToastService.error(i18n.t("photos.toast.noPhotoTitle"), i18n.t("photos.toast.noPhotoMessage"));
      return;
    }
    handleCapture(pickedUri);
  }, [handleCapture]);

  const handlePickPhoto = useCallback((openCamera: () => void) => {
    ToastService.choose({
      title: i18n.t("photos.toast.addTitle"),
      message: i18n.t("photos.toast.addMessage"),
      options: [
        // "Ghost Overlay" named an implementation detail the user had never
        // seen. The alignment guide is now an opt-in control inside the camera.
        { label: i18n.t("photos.toast.takePhoto"), onPress: openCamera },
        { label: i18n.t("photos.toast.fromGallery"), onPress: handlePickFromLibrary },
      ],
    });
  }, [handlePickFromLibrary]);

  const handleDeleteSelected = useCallback((
    selectedIds: string[],
    onComplete?: (result: { removedIds: string[]; failedIds: string[] }) => void
  ) => {
    if (!uid || selectedIds.length === 0) return;

    ToastService.confirm({
      title: selectedIds.length === 1
        ? i18n.t("photos.toast.deleteOne")
        : i18n.t("photos.toast.deleteMany", { count: selectedIds.length }),
      message: i18n.t("photos.toast.deleteMessage"),
      confirmLabel: i18n.t("photos.toast.delete"),
      destructive: true,
      onConfirm: async () => {
          // Deletion failures used to be swallowed, so a photo that was still
          // there looked deleted. Each one is attempted independently and the
          // outcome is reported honestly.
          //
          // This removes the Firestore record only. The uploaded image remains
          // on the media provider — removing the bytes needs an authenticated
          // admin call that cannot be made from an untrusted client, so the
          // wording below never claims the image itself is gone.
          setIsSaving(true);
          const failed: string[] = [];
          const removed: string[] = [];
          for (const id of selectedIds) {
            try {
              await deleteProgressPhoto(uid, id);
              removed.push(id);
            } catch (error) {
              console.error("[ProgressPhotos] Delete failed:", id, error);
              failed.push(id);
            }
          }
          setIsSaving(false);
          onComplete?.({ removedIds: removed, failedIds: failed });

          if (failed.length === 0) {
            ToastService.success(i18n.t("photos.toast.removedTitle"), selectedIds.length === 1
                ? i18n.t("photos.toast.removedOne")
                : i18n.t("photos.toast.removedMany", { count: selectedIds.length }));
            return;
          }
          ToastService.error(
            i18n.t("photos.toast.partialTitle"),
            i18n.t("photos.toast.partialMessage", { failed: failed.length, total: selectedIds.length }),
          );
      },
    });
  }, [uid]);

  /**
   * Shares a photo with the coach, or withdraws the day's shared photo.
   *
   * Sharing is per DAY, because that is the unit the coach reviews. Sharing a
   * second photo from the same day replaces the first — which is a choice, not
   * a loss: both photos remain in the trainee's own archive either way. That is
   * the distinction the old behaviour got wrong by deleting the image itself.
   */
  const handleShareWithCoach = useCallback(async (photo: ProgressPhoto, share: boolean) => {
    if (!uid) return;
    const dateKey = photo.clientDateKey || photo.date;
    if (!dateKey) {
      ToastService.error(i18n.t("photos.toast.noDateTitle"), i18n.t("photos.toast.noDateMessage"));
      return;
    }

    if (!share) {
      try {
        setIsSaving(true);
        await setDailyReportPhoto(uid, dateKey, null);
        // Careful wording. The coach's app stops showing it; the uploaded
        // bytes are not recalled, and claiming otherwise would be a lie.
        ToastService.success(i18n.t("photos.toast.unsharedTitle"), i18n.t("photos.toast.unsharedMessage"));
      } catch (error) {
        console.error("[ProgressPhotos] Unshare failed:", error);
        ToastService.error(i18n.t("photos.toast.unshareFailedTitle"), i18n.t("photos.toast.unshareFailedMessage"));
      } finally {
        setIsSaving(false);
      }
      return;
    }

    ToastService.confirm({
      title: i18n.t("photos.toast.shareTitle"),
      message: i18n.t("photos.toast.shareMessage"),
      confirmLabel: i18n.t("photos.toast.share"),
      onConfirm: async () => {
        try {
          setIsSaving(true);
          await setDailyReportPhoto(uid, dateKey, { id: photo.id, url: photo.url });
          ToastService.success(i18n.t("photos.toast.sharedTitle"), i18n.t("photos.toast.sharedMessage"));
        } catch (error) {
          console.error("[ProgressPhotos] Share failed:", error);
          ToastService.error(i18n.t("photos.toast.shareFailedTitle"), i18n.t("photos.toast.shareFailedMessage"));
        } finally {
          setIsSaving(false);
        }
      },
    });
  }, [uid]);

  return {
    photos,
    isSaving,
    handleCapture,
    handlePickFromLibrary,
    handlePickPhoto,
    handleDeleteSelected,
    handleShareWithCoach,
    isShared,
  };
}
