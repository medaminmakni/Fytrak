/**
 * Strings for shared UI components: toasts and dialogs, the exercise detail
 * sheet, the date field and the rest field.
 *
 * Same conventions as programStrings.ts.
 */

const en = {
  ui: {
    confirm: "Confirm",
    cancel: "Cancel",
    dismiss: "Dismiss",
    tapToDismiss: "{{title}}. Tap to dismiss.",
    exercise: {
      videoError: "Could not open the video. Please try again.",
      video: "Video demonstration",
      openYouTube: "Open on YouTube",
      openVideo: "Open video",
      noVideo: "No video available",
      instructions: "Instructions",
      noInstructions: "No instructions provided for this exercise.",
      targetAreas: "Target areas",
      add: "Add to workout",
    },
    date: {
      placeholder: "Choose a date",
      date: "Date",
      chosenA11y: "{{label}}: {{date}}. Change it.",
      chooseA11y: "Choose {{label}}",
      aDate: "a date",
      clearA11y: "Clear the date",
      done: "Done",
    },
    rest: {
      label: "Rest between sets",
      notSet: "Not set",
      presetA11y: "Rest {{value}}",
      reduceA11y: "Reduce rest by {{seconds}} seconds",
      increaseA11y: "Increase rest by {{seconds}} seconds",
    },
  },
};

type Strings = typeof en;

const fr: Strings = {
  ui: {
    confirm: "Confirmer",
    cancel: "Annuler",
    dismiss: "Fermer",
    tapToDismiss: "{{title}}. Touchez pour fermer.",
    exercise: {
      videoError: "Impossible d'ouvrir la vidéo. Réessayez.",
      video: "Démonstration vidéo",
      openYouTube: "Ouvrir sur YouTube",
      openVideo: "Ouvrir la vidéo",
      noVideo: "Aucune vidéo disponible",
      instructions: "Instructions",
      noInstructions: "Aucune instruction pour cet exercice.",
      targetAreas: "Zones ciblées",
      add: "Ajouter à la séance",
    },
    date: {
      placeholder: "Choisir une date",
      date: "Date",
      chosenA11y: "{{label}} : {{date}}. Modifier.",
      chooseA11y: "Choisir {{label}}",
      aDate: "une date",
      clearA11y: "Effacer la date",
      done: "OK",
    },
    rest: {
      label: "Repos entre les séries",
      notSet: "Non défini",
      presetA11y: "Repos {{value}}",
      reduceA11y: "Réduire le repos de {{seconds}} secondes",
      increaseA11y: "Augmenter le repos de {{seconds}} secondes",
    },
  },
};

const ar: Strings = {
  ui: {
    confirm: "تأكيد",
    cancel: "إلغاء",
    dismiss: "إغلاق",
    tapToDismiss: "\u200f{{title}}. اضغط للإغلاق.",
    exercise: {
      videoError: "تعذّر فتح الفيديو. حاول مجددًا.",
      video: "فيديو توضيحي",
      openYouTube: "فتح على YouTube",
      openVideo: "فتح الفيديو",
      noVideo: "لا يوجد فيديو",
      instructions: "التعليمات",
      noInstructions: "لا توجد تعليمات لهذا التمرين.",
      targetAreas: "المناطق المستهدفة",
      add: "أضف إلى الحصة",
    },
    date: {
      placeholder: "اختر تاريخًا",
      date: "التاريخ",
      chosenA11y: "\u200f{{label}}: {{date}}. تغييره.",
      chooseA11y: "اختر {{label}}",
      aDate: "تاريخًا",
      clearA11y: "مسح التاريخ",
      done: "تم",
    },
    rest: {
      label: "الراحة بين المجموعات",
      notSet: "غير محددة",
      presetA11y: "راحة {{value}}",
      reduceA11y: "إنقاص الراحة {{seconds}} ثانية",
      increaseA11y: "زيادة الراحة {{seconds}} ثانية",
    },
  },
};

export const uiStrings = { en, fr, ar };
