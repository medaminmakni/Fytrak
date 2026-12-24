import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { DashboardSection } from "./DashboardSection";
import { ActivityItem } from "./ActivityItem";
import { dashboardStyles } from "./dashboardStyles";
import type { ActivityItemData } from "./dashboardTypes";

type Props = {
  items: ActivityItemData[];
};

export function ActivityFeed({ items }: Props) {
  const { t } = useTranslation();
  return (
    <DashboardSection
      title={t("coachDash.feed.title")}
      isEmpty={items.length === 0}
      emptyText={t("coachDash.feed.empty")}
    >
      <View style={dashboardStyles.list}>
        {items.map((item) => (
          <ActivityItem key={item.id} item={item} />
        ))}
      </View>
    </DashboardSection>
  );
}
