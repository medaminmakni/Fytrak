import i18n from "../../i18n";
import {KeyboardAvoidingView, Platform, Modal, View, Text, TextInput, ScrollView, Pressable, StyleSheet} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../../theme/colors";
import { templateSummary } from "../../features/plans/templateSummary";
import { CoachTemplate } from "../../services/userSession";

type TemplateLibraryModalProps = {
    visible: boolean;
    onClose: () => void;
    searchQuery: string;
    onSearchChange: (text: string) => void;
    filteredTemplates: CoachTemplate[];
    onApplyTemplate: (t: CoachTemplate) => void;
};

export function TemplateLibraryModal({
    visible,
    onClose,
    searchQuery,
    onSearchChange,
    filteredTemplates,
    onApplyTemplate,
}: TemplateLibraryModalProps) {
    return (
        <Modal
            visible={visible}
            animationType="slide"
            transparent={true}
            onRequestClose={onClose}
        >
            {/* The sheet lifts with the keyboard; without this it opens over the field. */}
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
      <View style={styles.modalOverlay}>
                <View style={styles.modalContent}>
                    <View style={styles.modalHeader}>
                        <Text style={styles.modalTitle}>{i18n.t("forms.template.pick")}</Text>
                        <Pressable accessibilityRole="button" accessibilityLabel={i18n.t("a11y.close")} onPress={onClose} style={styles.closeBtn}>
                            <Ionicons name="close" size={24} color="#fff" />
                        </Pressable>
                    </View>

                    <View style={styles.modalSearch}>
                        <Ionicons name="search" size={18} color={colors.iconFaint} />
                        <TextInput accessibilityLabel={i18n.t("forms.template.search")}
                            style={styles.modalSearchInput}
                            placeholder={i18n.t("forms.template.search")}
                            placeholderTextColor={colors.textMuted}
                            value={searchQuery}
                            onChangeText={onSearchChange}
                        />
                    </View>

                    <ScrollView style={styles.modalList} keyboardShouldPersistTaps="handled">
                        {filteredTemplates.length === 0 ? (
                            <Text style={styles.emptyText}>{i18n.t("forms.template.none")}</Text>
                        ) : (
                            filteredTemplates.map(t => (
                                <Pressable accessibilityRole="button" key={t.id} style={styles.modalItem} onPress={() => onApplyTemplate(t)}>
                                    <View style={{ flex: 1 }}>
                                        <Text style={styles.modalItemTitle}>{t.title}</Text>
                                        {/*
                                          Described by the shared summariser.
                                          This read `data.exercises` — the
                                          WORKOUT shape — so a program template,
                                          whose exercises sit inside
                                          weeks[].sessions[], always showed
                                          "0 exercises".
                                        */}
                                        <Text style={styles.modalItemSub}>{templateSummary(t)}</Text>
                                    </View>
                                    <Ionicons name="add-circle-outline" size={24} color={colors.primary} />
                                </Pressable>
                            ))
                        )}
                    </ScrollView>
                </View>
            </View>
      </KeyboardAvoidingView>
        </Modal>
    );
}

const styles = StyleSheet.create({
    modalOverlay: {
        flex: 1,
        backgroundColor: "rgba(0,0,0,0.8)",
        justifyContent: "flex-end",
    },
    modalContent: {
        backgroundColor: colors.surface,
        borderTopLeftRadius: 32,
        borderTopRightRadius: 32,
        height: "85%",
        padding: 24,
    },
    modalHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    modalTitle: {
        color: "#fff",
        fontSize: 24,
        fontWeight: "900",
    },
    closeBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: "#222",
        alignItems: "center",
        justifyContent: "center",
    },
    modalSearch: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: colors.surfaceInset,
        borderRadius: 16,
        paddingHorizontal: 16,
        height: 50,
        marginTop: 20,
        marginBottom: 16,
        gap: 12,
        borderWidth: 1,
        borderColor: colors.surfaceInset,
    },
    modalSearchInput: {
        flex: 1,
        color: "#fff",
        fontSize: 16,
    },
    modalList: {
        flex: 1,
    },
    emptyText: {
        color: colors.textMuted,
        fontSize: 14,
        textAlign: "center",
        marginTop: 40,
    },
    modalItem: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingVertical: 16,
        borderBottomWidth: 1,
        borderBottomColor: "#222",
    },
    modalItemTitle: {
        color: "#ffffff",
        fontSize: 16,
        fontWeight: "700",
    },
    modalItemSub: {
        color: colors.textMuted,
        fontSize: 13,
        marginTop: 4,
    },
});
