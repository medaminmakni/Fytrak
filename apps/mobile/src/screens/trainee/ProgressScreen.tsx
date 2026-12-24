import React, { useEffect, useState } from "react";
import { StyleSheet, View, Pressable, Text } from "react-native";
import { useRoute, type RouteProp } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import type { TraineeTabsParamList } from "../../navigation/types";
import { ScreenShell } from "../../components/ScreenShell";
import { colors } from "../../theme/colors";
import { spacing } from "../../theme/tokens";
import { InsightsTab } from "./progress/InsightsTab";
import { MetricsTab } from "./progress/MetricsTab";
import { PhotosTab } from "./progress/PhotosTab";
import { DailyTab } from "./progress/DailyTab";

type TabType = "Daily" | "Insights" | "Metrics" | "Photos";

/**
 * `tab` lets a caller land on the pane it actually meant.
 *
 * "Weigh in" and "Photo" on the home screen both navigated to Progress with
 * no target, so both dropped the reader on Daily and left them to find the
 * right tab themselves — two taps away from the thing they had just asked for.
 */
export function ProgressScreen() {
  /* Typed from the navigator's param list, so the accepted values cannot
     drift from what callers are allowed to pass. */
  const route = useRoute<RouteProp<TraineeTabsParamList, "Progress">>();
  const requestedTab = route.params?.tab;

  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<TabType>(requestedTab ?? "Daily");

  /*
   * Applied on every param change, not just at mount.
   *
   * Progress is a tab screen and stays mounted, so initial state alone would
   * only ever work the FIRST time — tapping "Photo" after having visited
   * Progress once would leave whatever tab was last open.
   *
   * Deliberately does not reset to Daily when the param is absent: arriving
   * via the tab bar should leave the reader where they were.
   */
  useEffect(() => {
    if (requestedTab) setActiveTab(requestedTab);
  }, [requestedTab]);



  return (
    <ScreenShell 
      title={t("progress.title")} 
      subtitle={t("progress.subtitle")}
      contentStyle={styles.shellContent}
    >
      <View style={styles.tabBar}>
        <TabButton 
          label={t("progress.tab.Daily")} 
          active={activeTab === "Daily"} 
          onPress={() => setActiveTab("Daily")} 
        />
        <TabButton 
          label={t("progress.tab.Insights")} 
          active={activeTab === "Insights"} 
          onPress={() => setActiveTab("Insights")} 
        />
        <TabButton 
          label={t("progress.tab.Metrics")} 
          active={activeTab === "Metrics"} 
          onPress={() => setActiveTab("Metrics")} 
        />
        <TabButton 
          label={t("progress.tab.Photos")} 
          active={activeTab === "Photos"} 
          onPress={() => setActiveTab("Photos")} 
        />
      </View>

      <View style={{ flex: 1 }}>
        <View style={{ flex: 1, display: activeTab === "Daily" ? "flex" : "none" }}>
          <DailyTab />
        </View>
        <View style={{ flex: 1, display: activeTab === "Insights" ? "flex" : "none" }}>
          <InsightsTab />
        </View>
        <View style={{ flex: 1, display: activeTab === "Metrics" ? "flex" : "none" }}>
          <MetricsTab />
        </View>
        <View style={{ flex: 1, display: activeTab === "Photos" ? "flex" : "none" }}>
          <PhotosTab />
        </View>
      </View>
    </ScreenShell>
  );
}

function TabButton({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!active }} 
      onPress={onPress} 
      style={[styles.tabBtn, active && styles.tabBtnActive]}
    >
      <Text style={[styles.tabText, active && styles.tabTextActive]}>{label}</Text>
      {active && <View style={styles.activeLine} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shellContent: {
    paddingHorizontal: 0,
  },
  tabBar: {
    flexDirection: "row",
    paddingHorizontal: spacing.sm,
    marginBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceInset,
  },
  tabBtn: {
    paddingVertical: 12,
    marginEnd: 24,
    position: "relative",
  },
  tabBtnActive: {
  },
  tabText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 1,
  },
  tabTextActive: {
    color: colors.primary,
  },
  activeLine: {
    position: "absolute",
    bottom: -1,
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: colors.primary,
  },
});
