/** Names read aloud for controls that show only an icon. */

const en = {
  a11y: {
    back: "Go back",
    menu: "Open the menu",
    showPassword: "Show password",
    hidePassword: "Hide password",
    close: "Close",
    save: "Save",
    create: "Create new",
    message: "Message",
    decrease: "Decrease {{label}}",
    increase: "Increase {{label}}",
    addPhoto: "Add a photo",
    takePhoto: "Take a photo",
    removePhoto: "Remove the photo",
    openPhoto: "Open the photo full screen",
    comparePhotos: "Compare photos",
    deleteSelected: "Delete selected photos",
    skipRest: "Skip rest",
    exerciseDetails: "How to do {{name}}",
    addExercise: "Add {{name}}",
    deleteItem: "Delete {{name}}",
  },
};

type Strings = typeof en;

const fr: Strings = {
  a11y: {
    back: "Retour",
    menu: "Ouvrir le menu",
    showPassword: "Afficher le mot de passe",
    hidePassword: "Masquer le mot de passe",
    close: "Fermer",
    save: "Enregistrer",
    create: "Créer",
    message: "Message",
    decrease: "Diminuer : {{label}}",
    increase: "Augmenter : {{label}}",
    addPhoto: "Ajouter une photo",
    takePhoto: "Prendre une photo",
    removePhoto: "Retirer la photo",
    openPhoto: "Ouvrir la photo en plein écran",
    comparePhotos: "Comparer des photos",
    deleteSelected: "Supprimer les photos sélectionnées",
    skipRest: "Passer le repos",
    exerciseDetails: "Comment faire : {{name}}",
    addExercise: "Ajouter {{name}}",
    deleteItem: "Supprimer {{name}}",
  },
};

const ar: Strings = {
  a11y: {
    back: "رجوع",
    menu: "فتح القائمة",
    showPassword: "إظهار كلمة المرور",
    hidePassword: "إخفاء كلمة المرور",
    close: "إغلاق",
    save: "حفظ",
    create: "إنشاء جديد",
    message: "رسالة",
    decrease: "إنقاص {{label}}",
    increase: "زيادة {{label}}",
    addPhoto: "إضافة صورة",
    takePhoto: "التقاط صورة",
    removePhoto: "إزالة الصورة",
    openPhoto: "فتح الصورة بملء الشاشة",
    comparePhotos: "مقارنة الصور",
    deleteSelected: "حذف الصور المحددة",
    skipRest: "تخطّي الراحة",
    exerciseDetails: "طريقة أداء {{name}}",
    addExercise: "إضافة {{name}}",
    deleteItem: "حذف {{name}}",
  },
};

export const a11yStrings = { en, fr, ar };
