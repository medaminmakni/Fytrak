import React from "react";
import { Image, View, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Typography } from "../../../components/Typography";
import { colors } from "../../../theme/colors";
import { spacing, radius } from "../../../theme/tokens";
import { toSafeDate } from "../../../utils/chartFilters";

/**
 * Coach-side progress photo status.
 *
 * WHAT CHANGED, AND WHY THE OLD RULE WAS RIGHT
 *
 * This card used to accept metadata only and refuse a URL at the type level.
 * That was correct for what existed then: EVERY logged photo was reachable by
 * the coach's app, so mounting an image meant opening a client's report
 * silently pulled that client's body photo onto the coach's device and into
 * its cache. Nobody had agreed to that.
 *
 * The premise has changed. A photo now reaches this card only if the trainee
 * opened it, read "your coach will see this photo in that day's report", and
 * confirmed. The URL is copied onto the daily report by that action alone; the
 * photo collection itself is still owner-only and a coach cannot read it. So
 * the image shown here is one the client deliberately chose to show — which is
 * the consent the old design had no way to obtain.
 *
 * WHAT HAS NOT CHANGED
 *
 * The URL is still a permanent, public, unauthenticated Cloudinary link.
 * Un-sharing removes it from the report so this card stops rendering it, but
 * it cannot unpublish the bytes or clear a cache. The trainee is told exactly
 * that before sharing ("you can remove it later, though they may already have
 * seen it") — the promise made matches what the system can actually deliver.
 *
 * Genuinely revocable viewing still needs private storage plus short-lived
 * server-signed URLs. Deferred to the custom backend; see
 * V0_RUNTIME_ARCHITECTURE.md.
 *
 * `hasPhoto` AND `sharedPhotoUrl` ARE DIFFERENT FACTS
 *
 * One says a photo exists that day; the other says the client chose to show
 * it. Rendering the first as though it were the second would display an image
 * nobody consented to. They are separate props here for that reason.
 */
type VisualCheckInCardProps = {
  /** That a photo exists for the day. Never implies it was shared. */
  photo?: { createdAt?: unknown; date?: string } | null;
  /**
   * The one image the trainee chose to show, or null.
   *
   * Only ever populated from `dailyReport.sharedPhotoUrl`, which only the
   * trainee can write — the coach rule for that document excludes these keys.
   */
  sharedPhotoUrl?: string | null;
  /** Client-local day being reviewed, so the coach knows what this covers. */
  dayLabel?: string;
};

/** https only. A data: or file: URI here would mean something went wrong. */
const isRenderablePhotoUrl = (url: unknown): url is string =>
  typeof url === "string" && /^https:\/\/[^\s]+$/i.test(url);

export function VisualCheckInCard({ photo, sharedPhotoUrl, dayLabel = "today" }: VisualCheckInCardProps) {
  const shared = isRenderablePhotoUrl(sharedPhotoUrl) ? sharedPhotoUrl : null;
  const loggedAt = photo?.createdAt ? toSafeDate(photo.createdAt) : null;
  const loggedAtLabel = loggedAt && !Number.isNaN(loggedAt.getTime())
    ? loggedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : null;

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <View style={[styles.iconBox, { backgroundColor: 'rgba(16, 185, 129, 0.1)' }]}>
          <Ionicons name="camera" size={14} color={colors.success} />
        </View>
        <Typography variant="label" color={colors.success} style={styles.title}>VISUAL CHECK-IN</Typography>
      </View>

      {shared ? (
        <View style={styles.card}>
          <View style={styles.row}>
            <Ionicons name="eye" size={18} color={colors.success} />
            <View style={{ flex: 1 }}>
              <Typography variant="body">Shared by your client</Typography>
              <Typography variant="label" color={colors.textDim}>
                {photo?.date ? `Client date ${photo.date}` : `Logged ${dayLabel}`}
                {loggedAtLabel ? ` · ${loggedAtLabel}` : ""}
              </Typography>
            </View>
          </View>
          <Image source={{ uri: shared }} style={styles.sharedImage} resizeMode="cover" />
        </View>
      ) : photo ? (
        <View style={styles.card}>
          <View style={styles.row}>
            <Ionicons name="checkmark-circle" size={18} color={colors.success} />
            <View style={{ flex: 1 }}>
              <Typography variant="body">Progress photo logged</Typography>
              <Typography variant="label" color={colors.textDim}>
                {photo.date ? `Client date ${photo.date}` : `Logged ${dayLabel}`}
                {loggedAtLabel ? ` · ${loggedAtLabel}` : ""}
              </Typography>
            </View>
          </View>
          {/* States whose decision this is. "Not shared" alone reads like a
              limitation of the app rather than the client's choice. */}
          <Typography variant="label" color={colors.textDim} style={styles.note}>
            Your client has not shared this one with you. They choose which
            photos you see.
          </Typography>
        </View>
      ) : (
        <View style={styles.emptyCard}>
          <Typography variant="label" color={colors.textDim}>No progress photo logged {dayLabel}</Typography>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, marginStart: 4 },
  iconBox: { width: 26, height: 26, borderRadius: radius.xs, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 12, fontWeight: '900', letterSpacing: 1.5 },
  card: { backgroundColor: colors.surfaceMuted, borderRadius: radius["2xl"], padding: spacing.xl, borderWidth: 1, borderColor: colors.borderStrong, gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  note: { lineHeight: 16 },
  /* 4:5 upright, the shape a body photo is actually taken in. A wide crop
     would cut the head and feet off the very thing being reviewed. */
  sharedImage: {
    width: "100%",
    aspectRatio: 4 / 5,
    borderRadius: radius.xl,
    backgroundColor: colors.bgDark,
  },
  emptyCard: { backgroundColor: colors.bgDark, borderRadius: radius.xl, padding: spacing["3xl"], alignItems: 'center', borderWidth: 1, borderColor: colors.borderSubtle, borderStyle: 'dashed' },
});
