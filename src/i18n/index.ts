import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import si from './locales/si.json';
import ta from './locales/ta.json';

const LANG_KEY = 'devora_lang';

const savedLang = typeof window !== 'undefined' ? localStorage.getItem(LANG_KEY) : null;
const initialLang = savedLang === 'si' || savedLang === 'ta' || savedLang === 'en' ? savedLang : 'en';

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    si: { translation: si },
    ta: { translation: ta },
  },
  lng: initialLang,
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
});

if (typeof document !== 'undefined') {
  document.documentElement.lang = initialLang;
}

export function setAppLanguage(lang: 'en' | 'si' | 'ta'): void {
  i18n.changeLanguage(lang);
  localStorage.setItem(LANG_KEY, lang);
  document.documentElement.lang = lang;
}

export default i18n;
