/**
 * What a day's report must change when one of its photos is deleted.
 *
 * Two independent facts live on the report:
 *  - `hasPhoto`: at least one photo exists that day.
 *  - `sharedPhoto*`: the one photo the client chose to show their coach.
 *
 * Only the first used to be cleared. The copied link stayed, so a coach kept
 * seeing a photo the client had deleted — and the client could no longer
 * withdraw it, because the photo was gone from their own list. The shared link
 * is cleared whenever the deleted photo IS the shared one, even when other
 * photos remain that day.
 */
export function photoRemovalEffect(input: {
  photoId: string;
  photoUrl?: string | null;
  othersRemain: boolean;
  sharedPhotoId?: string | null;
  sharedPhotoUrl?: string | null;
}): { clearPresence: boolean; clearShared: boolean } {
  const { photoId, photoUrl, othersRemain, sharedPhotoId, sharedPhotoUrl } = input;
  const hasShared = Boolean(sharedPhotoId || sharedPhotoUrl);
  const isShared = sharedPhotoId === photoId
    || (Boolean(photoUrl) && sharedPhotoUrl === photoUrl);
  return {
    clearPresence: !othersRemain,
    // With no photo left, nothing may stay shared whatever the ids say.
    clearShared: hasShared && (isShared || !othersRemain),
  };
}
