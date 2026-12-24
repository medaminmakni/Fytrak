/**
 * Strings for the coach–client conversation (shared by both apps).
 *
 * Same conventions as programStrings.ts.
 */

const en = {
  chat: {
    today: "Today",
    yesterday: "Yesterday",
    yourClient: "Your client",
    yourCoach: "Your coach",
    verifiedCoach: "Verified coach",
    photoA11y: "{{name}}'s profile photo",
    openImageA11y: "Open image full screen",
    closeImageA11y: "Close image",
    read: " · Read",
    placeholder: "Message {{name}}",
    placeholderClient: "Message your client",
    placeholderCoach: "Message your coach",
    opening: "Opening conversation...",
    unavailable: "Conversation unavailable",
    sendA11y: "Send message",
    attachA11y: "Send a photo",
    image: "Photo",
    errors: {
      resolve: "Could not open this conversation.",
      load: "Could not load messages.",
      send: "Message not sent. It is back in the box — tap send to try again.",
      notReady: "The conversation is not available yet.",
      galleryPermission: "Allow photo access to send images.",
      upload: "The photo could not be sent. Please try again.",
    },
  },
};

type Strings = typeof en;

const fr: Strings = {
  chat: {
    today: "Aujourd'hui",
    yesterday: "Hier",
    yourClient: "Votre client",
    yourCoach: "Votre coach",
    verifiedCoach: "Coach vérifié",
    photoA11y: "Photo de profil de {{name}}",
    openImageA11y: "Ouvrir l'image en plein écran",
    closeImageA11y: "Fermer l'image",
    read: " · Lu",
    placeholder: "Écrire à {{name}}",
    placeholderClient: "Écrire à votre client",
    placeholderCoach: "Écrire à votre coach",
    opening: "Ouverture de la conversation...",
    unavailable: "Conversation indisponible",
    sendA11y: "Envoyer le message",
    attachA11y: "Envoyer une photo",
    image: "Photo",
    errors: {
      resolve: "Impossible d'ouvrir cette conversation.",
      load: "Impossible de charger les messages.",
      send: "Message non envoyé. Il est de retour dans la zone de saisie — touchez envoyer pour réessayer.",
      notReady: "La conversation n'est pas encore disponible.",
      galleryPermission: "Autorisez l'accès aux photos pour envoyer des images.",
      upload: "La photo n'a pas pu être envoyée. Réessayez.",
    },
  },
};

const ar: Strings = {
  chat: {
    today: "اليوم",
    yesterday: "أمس",
    yourClient: "متدرّبك",
    yourCoach: "مدرّبك",
    verifiedCoach: "مدرّب موثّق",
    photoA11y: "صورة {{name}}",
    openImageA11y: "فتح الصورة بملء الشاشة",
    closeImageA11y: "إغلاق الصورة",
    read: " · مقروءة",
    placeholder: "راسل {{name}}",
    placeholderClient: "راسل متدرّبك",
    placeholderCoach: "راسل مدرّبك",
    opening: "جارٍ فتح المحادثة...",
    unavailable: "المحادثة غير متاحة",
    sendA11y: "إرسال الرسالة",
    attachA11y: "إرسال صورة",
    image: "صورة",
    errors: {
      resolve: "تعذّر فتح هذه المحادثة.",
      load: "تعذّر تحميل الرسائل.",
      send: "لم تُرسل الرسالة. أعدناها إلى مربع الكتابة — اضغط إرسال للمحاولة مجددًا.",
      notReady: "المحادثة غير متاحة بعد.",
      galleryPermission: "اسمح بالوصول إلى الصور لإرسالها.",
      upload: "تعذّر إرسال الصورة. حاول مجددًا.",
    },
  },
};

export const chatStrings = { en, fr, ar };
