/**
 * SpendWise AI — BLACK LABEL
 * Centralized Country & Language Store.
 * Keeps country selection and language selection independent and persistent
 * across page reloads and sign-in/sign-out cycles.
 * NEVER auto-switches country based on IP or browser geolocation.
 */

import { create } from 'zustand'
import {
  CountryCode,
  LanguageCode,
  getCountryConfig,
  getStrings,
  normalizeCountryCode,
  normalizeLanguageCode,
} from '@/lib/localization'
import { useAuthStore } from '@/stores/authStore'

const COUNTRY_STORAGE_KEY = 'spendwise_country_code_v1'
const LANGUAGE_STORAGE_KEY = 'spendwise_language_code_v1'

function loadPersistedCountry(): CountryCode {
  try {
    const saved = localStorage.getItem(COUNTRY_STORAGE_KEY)
    if (saved === 'IN' || saved === 'TW') return saved
  } catch {}
  return 'IN'
}

function loadPersistedLanguage(country: CountryCode): LanguageCode {
  if (country === 'IN') return 'en'
  try {
    const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY)
    if (saved === 'zh-TW' || saved === 'en') return saved
  } catch {}
  return 'en'
}

interface CountryState {
  countryCode: CountryCode
  language: LanguageCode

  setCountry: (country: CountryCode) => Promise<void>
  setLanguage: (language: LanguageCode) => Promise<void>
  syncFromProfile: (profileCurrency?: string | null, profileLocale?: string | null) => void
}

const initialCountry = loadPersistedCountry()
const initialLanguage = loadPersistedLanguage(initialCountry)

export const useCountryStore = create<CountryState>((set, get) => ({
  countryCode: initialCountry,
  language: initialLanguage,

  setCountry: async (nextCountry) => {
    const normalizedCountry = normalizeCountryCode(nextCountry)
    const cfg = getCountryConfig(normalizedCountry)
    const nextLanguage = normalizeLanguageCode(
      normalizedCountry,
      normalizedCountry === 'IN' ? 'en' : get().language
    )
    const nextLocale = cfg.getLocale(nextLanguage)

    try {
      localStorage.setItem(COUNTRY_STORAGE_KEY, normalizedCountry)
      localStorage.setItem(LANGUAGE_STORAGE_KEY, nextLanguage)
    } catch {}

    set({ countryCode: normalizedCountry, language: nextLanguage })

    // Persist preference to user profile without modifying any historical transactions
    try {
      await useAuthStore.getState().updateProfile({
        currency: cfg.currencyCode,
        locale: nextLocale,
      })
    } catch {}
  },

  setLanguage: async (nextLanguage) => {
    const country = get().countryCode
    const normalizedLang = normalizeLanguageCode(country, nextLanguage)
    const cfg = getCountryConfig(country)
    const nextLocale = cfg.getLocale(normalizedLang)

    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, normalizedLang)
    } catch {}

    set({ language: normalizedLang })

    try {
      await useAuthStore.getState().updateProfile({
        locale: nextLocale,
      })
    } catch {}
  },

  syncFromProfile: (profileCurrency, profileLocale) => {
    // Respect explicit saved user preference in localStorage first so switching persists cleanly
    try {
      const explicit = localStorage.getItem(COUNTRY_STORAGE_KEY)
      if (explicit === 'IN' || explicit === 'TW') {
        const lang = loadPersistedLanguage(explicit)
        set({ countryCode: explicit, language: lang })
        return
      }
    } catch {}

    const inferredCountry = normalizeCountryCode(undefined, profileCurrency)
    const inferredLanguage =
      inferredCountry === 'TW' && profileLocale === 'zh-TW' ? 'zh-TW' : 'en'

    try {
      localStorage.setItem(COUNTRY_STORAGE_KEY, inferredCountry)
      localStorage.setItem(LANGUAGE_STORAGE_KEY, inferredLanguage)
    } catch {}

    set({ countryCode: inferredCountry, language: inferredLanguage })
  },
}))

/** Convenient hook returning active country config, strings, and currency info */
export function useLocalization() {
  const countryCode = useCountryStore((s) => s.countryCode)
  const language = useCountryStore((s) => s.language)
  const setCountry = useCountryStore((s) => s.setCountry)
  const setLanguage = useCountryStore((s) => s.setLanguage)
  const config = getCountryConfig(countryCode)
  const t = getStrings(countryCode, language)

  return {
    countryCode,
    language,
    config,
    locale: config.getLocale(language),
    currencyCode: config.currencyCode,
    currencySymbol: config.currencySymbol,
    timezone: config.timezone,
    isIndia: countryCode === 'IN',
    isTaiwan: countryCode === 'TW',
    t,
    setCountry,
    setLanguage,
  }
}
