import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { getStoredLang, setStoredLang } from '@/lib/api';
import { ru } from './ru';
import { en } from './en';

const initialLang = getStoredLang().toLowerCase();

i18n.use(initReactI18next).init({
  resources: {
    ru: { translation: ru },
    en: { translation: en },
  },
  lng: initialLang,
  fallbackLng: 'ru',
  interpolation: {
    escapeValue: false,
  },
});

document.documentElement.lang = initialLang;

export function changeAppLanguage(lang: 'RU' | 'EN'): void {
  setStoredLang(lang);
  const code = lang.toLowerCase();
  document.documentElement.lang = code;
  void i18n.changeLanguage(code);
}

export default i18n;
