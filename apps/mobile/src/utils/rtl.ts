import { I18nManager } from "react-native";

/** The arrow that points onwards. Arabic lays screens out right to left. */
export const forwardChevron = I18nManager.isRTL ? "chevron-back" : "chevron-forward";
export const backChevron = I18nManager.isRTL ? "chevron-forward" : "chevron-back";
