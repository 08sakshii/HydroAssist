import i18n from "i18next";
import { initReactI18next } from "react-i18next";

const resources = {
  en: {
    translation: {
      dashboard: "Dashboard",
      assistant: "AI Assistant",
      borewell: "Borewell Advisor",
      compare: "Compare Districts",
      trends: "Trends",
      scenario: "Scenario Simulator",
      explorer: "Data Explorer",
      settings: "Settings",
      guest: "Guest User",
    },
  },
  hi: {
    translation: {
      dashboard: "डैशबोर्ड",
      assistant: "एआई सहायक",
      borewell: "बोरवेल सलाहकार",
      compare: "जिलों की तुलना",
      trends: "रुझान",
      scenario: "परिदृश्य सिम्युलेटर",
      explorer: "डेटा एक्सप्लोरर",
      settings: "सेटिंग्स",
      guest: "अतिथि उपयोगकर्ता",
    },
  },
  mr: {
    translation: {
      dashboard: "डॅशबोर्ड",
      assistant: "एआय सहाय्यक",
      borewell: "बोअरवेल सल्लागार",
      compare: "जिल्हे तुलना",
      trends: "कल",
      scenario: "परिस्थिती सिम्युलेटर",
      explorer: "डेटा एक्सप्लोरर",
      settings: "सेटिंग्ज",
      guest: "अतिथी वापरकर्ता",
    },
  },
};

i18n.use(initReactI18next).init({
  resources,
  lng: "en",
  fallbackLng: "en",
  interpolation: { escapeValue: false },
});