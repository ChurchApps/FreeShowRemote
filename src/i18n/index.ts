import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import * as Localization from 'expo-localization';

// Locale files are required on demand so only the active language (and English) is evaluated at startup.
const locales: Record<string, () => object> = {
  ar: () => require('./locales/ar.json'),
  cs: () => require('./locales/cs_CZ.json'),
  de: () => require('./locales/de.json'),
  en: () => require('./locales/en.json'),
  'en-GB': () => require('./locales/en_GB.json'),
  'en-ZM': () => require('./locales/en_ZM.json'),
  es: () => require('./locales/es.json'),
  fi: () => require('./locales/fi.json'),
  fr: () => require('./locales/fr_FR.json'),
  hu: () => require('./locales/hu.json'),
  it: () => require('./locales/it.json'),
  ja: () => require('./locales/ja.json'),
  ko: () => require('./locales/ko.json'),
  lt: () => require('./locales/lt.json'),
  nl: () => require('./locales/nl.json'),
  no: () => require('./locales/no.json'),
  pl: () => require('./locales/pl.json'),
  'pt-BR': () => require('./locales/pt_BR.json'),
  'pt-PT': () => require('./locales/pt_PT.json'),
  pt: () => require('./locales/pt_BR.json'), // Default Portuguese to Brazilian
  ro: () => require('./locales/ro.json'),
  ru: () => require('./locales/ru.json'),
  sk: () => require('./locales/sk.json'),
  sl: () => require('./locales/sl.json'),
  sr: () => require('./locales/sr.json'),
  sv: () => require('./locales/sv.json'),
  tr: () => require('./locales/tr.json'),
  uk: () => require('./locales/ua.json'), // Ukrainian uses 'uk' as language code
  zh: () => require('./locales/zh_CN.json'), // Default Chinese to Simplified
  'zh-CN': () => require('./locales/zh_CN.json'),
};

const supportedLanguages = Object.keys(locales);

// Get device locale info
const deviceLocale = Localization.getLocales()[0];
const deviceLanguage = deviceLocale?.languageCode ?? 'en';
const deviceRegion = deviceLocale?.regionCode;

// Build full locale tag (e.g., 'en-GB', 'pt-BR')
const fullLocale = deviceRegion ? `${deviceLanguage}-${deviceRegion}` : deviceLanguage;

// Try full locale first, then just language code, then fallback to English
const getLanguage = (): string => {
  if (supportedLanguages.includes(fullLocale)) {
    return fullLocale;
  }
  if (supportedLanguages.includes(deviceLanguage)) {
    return deviceLanguage;
  }
  return 'en';
};

const lng = getLanguage();
const resources: Record<string, { translation: object }> = { en: { translation: locales.en() } };
if (lng !== 'en') resources[lng] = { translation: locales[lng]() };

i18n.use(initReactI18next).init({
  resources,
  lng,
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  react: { useSuspense: false },
});

export default i18n;
