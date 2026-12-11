/**
 * Multi-Currency & Taiwan (TWD) <-> India (INR) Cross-Border Exchange Engine.
 */

export function isRahulTaiwanUser(email?: string | null): boolean {
  return (email || '').trim().toLowerCase() === 'rahulx0237@gmail.com'
}

export interface CurrencyConfig {
  code: string
  name: string
  symbol: string
  flag: string
  locale: string
  decimals: number
  minorUnitName: string
}

export const SUPPORTED_CURRENCIES: Record<string, CurrencyConfig> = {
  TWD: {
    code: 'TWD',
    name: 'New Taiwan Dollar',
    symbol: 'NT$',
    flag: '🇹🇼',
    locale: 'zh-TW',
    decimals: 0, // In practice, TWD does not use cents/minor decimals
    minorUnitName: 'cents (internal: 100 minor = 1 NT$)',
  },
  INR: {
    code: 'INR',
    name: 'Indian Rupee',
    symbol: '₹',
    flag: '🇮🇳',
    locale: 'en-IN',
    decimals: 2,
    minorUnitName: 'paise',
  },
  USD: {
    code: 'USD',
    name: 'US Dollar',
    symbol: '$',
    flag: '🇺🇸',
    locale: 'en-US',
    decimals: 2,
    minorUnitName: 'cents',
  },
  EUR: {
    code: 'EUR',
    name: 'Euro',
    symbol: '€',
    flag: '🇪🇺',
    locale: 'de-DE',
    decimals: 2,
    minorUnitName: 'cents',
  },
  GBP: {
    code: 'GBP',
    name: 'British Pound',
    symbol: '£',
    flag: '🇬🇧',
    locale: 'en-GB',
    decimals: 2,
    minorUnitName: 'pence',
  },
}

// Default base exchange rates against 1 USD
export const DEFAULT_USD_RATES: Record<string, number> = {
  USD: 1.0,
  TWD: 32.50, // 1 USD = 32.50 TWD
  INR: 86.20, // 1 USD = 86.20 INR => 1 TWD = (86.20 / 32.50) ≈ 2.652 INR
  EUR: 0.92,
  GBP: 0.79,
}

const RATES_STORAGE_KEY = 'spendwise_currency_rates_v1'
const RATES_META_KEY = 'spendwise_currency_meta_v1'
const DAILY_HISTORY_KEY = 'spendwise_daily_rates_history_v1'

export interface RateMeta {
  lastUpdatedDate: string // YYYY-MM-DD
  lastFetchedAt: string   // ISO timestamp
  source: 'live' | 'manual' | 'fallback'
}

export type DailyRateSnapshot = Record<string, number> // currency -> rate per 1 USD

export function getTodayISO(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function getExchangeRates(): Record<string, number> {
  try {
    const saved = localStorage.getItem(RATES_STORAGE_KEY)
    if (saved) {
      return { ...DEFAULT_USD_RATES, ...JSON.parse(saved) }
    }
  } catch (err) {
    console.error('Failed to parse exchange rates from storage', err)
  }
  return { ...DEFAULT_USD_RATES }
}

export function saveExchangeRates(
  rates: Record<string, number>,
  source: RateMeta['source'] = 'manual',
  dateStr: string = getTodayISO()
): void {
  try {
    const merged = { ...DEFAULT_USD_RATES, ...rates, USD: 1 }
    localStorage.setItem(RATES_STORAGE_KEY, JSON.stringify(merged))
    const meta: RateMeta = {
      lastUpdatedDate: dateStr,
      lastFetchedAt: new Date().toISOString(),
      source,
    }
    localStorage.setItem(RATES_META_KEY, JSON.stringify(meta))
    saveDailyRateSnapshot(dateStr, merged)
  } catch (err) {
    console.error('Failed to save exchange rates', err)
  }
}

export function getRateMeta(): RateMeta {
  try {
    const raw = localStorage.getItem(RATES_META_KEY)
    if (raw) return JSON.parse(raw)
  } catch {}
  return {
    lastUpdatedDate: getTodayISO(),
    lastFetchedAt: '',
    source: 'fallback',
  }
}

export function getDailyRateHistory(): Record<string, DailyRateSnapshot> {
  try {
    const raw = localStorage.getItem(DAILY_HISTORY_KEY)
    if (raw) return JSON.parse(raw)
  } catch {}
  return {}
}

export function saveDailyRateSnapshot(dateStr: string, rates: Record<string, number>): void {
  try {
    const history = getDailyRateHistory()
    // Keep only supported currencies for lightweight storage
    const compact: DailyRateSnapshot = {
      TWD: Number((rates.TWD || DEFAULT_USD_RATES.TWD).toFixed(4)),
      INR: Number((rates.INR || DEFAULT_USD_RATES.INR).toFixed(4)),
      EUR: Number((rates.EUR || DEFAULT_USD_RATES.EUR).toFixed(4)),
      GBP: Number((rates.GBP || DEFAULT_USD_RATES.GBP).toFixed(4)),
    }
    history[dateStr] = compact
    // Trim to most recent 365 days to keep storage lightweight
    const keys = Object.keys(history).sort()
    if (keys.length > 365) {
      for (const oldKey of keys.slice(0, keys.length - 365)) {
        delete history[oldKey]
      }
    }
    localStorage.setItem(DAILY_HISTORY_KEY, JSON.stringify(history))
  } catch {}
}

export function getRateHistoryForMonth(
  monthPrefix: string,
  fromCurrency = 'TWD',
  toCurrency = 'INR'
): Array<{ date: string; rate: number; twdUsd?: number; inrUsd?: number }> {
  const history = getDailyRateHistory()
  return Object.keys(history)
    .filter((d) => d.startsWith(monthPrefix))
    .sort()
    .map((date) => {
      const snap = history[date]
      const fromRate = fromCurrency === 'USD' ? 1 : (snap[fromCurrency] || DEFAULT_USD_RATES[fromCurrency] || 1)
      const toRate = toCurrency === 'USD' ? 1 : (snap[toCurrency] || DEFAULT_USD_RATES[toCurrency] || 1)
      return {
        date,
        rate: toRate / fromRate,
        twdUsd: snap.TWD,
        inrUsd: snap.INR,
      }
    })
}

/**
 * Fetch live daily exchange rates from online APIs.
 * Updates localStorage and daily history for today's date.
 */
export async function fetchLiveExchangeRates(force = false): Promise<{
  rates: Record<string, number>
  meta: RateMeta
  updated: boolean
}> {
  const today = getTodayISO()
  const existingMeta = getRateMeta()

  // If already fetched live today and not forced (and within 1 hour), return cached live rates
  if (
    !force &&
    existingMeta.source === 'live' &&
    existingMeta.lastUpdatedDate === today &&
    existingMeta.lastFetchedAt
  ) {
    const ageMs = Date.now() - new Date(existingMeta.lastFetchedAt).getTime()
    if (ageMs < 60 * 60 * 1000) {
      return { rates: getExchangeRates(), meta: existingMeta, updated: false }
    }
  }

  const extractRates = (rawRates: Record<string, number>): Record<string, number> => ({
    USD: 1.0,
    TWD: Number(rawRates.TWD || rawRates.twd || DEFAULT_USD_RATES.TWD),
    INR: Number(rawRates.INR || rawRates.inr || DEFAULT_USD_RATES.INR),
    EUR: Number(rawRates.EUR || rawRates.eur || DEFAULT_USD_RATES.EUR),
    GBP: Number(rawRates.GBP || rawRates.gbp || DEFAULT_USD_RATES.GBP),
  })

  // Primary: open.er-api.com (free, CORS-enabled, supports TWD & INR)
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/USD', { cache: 'no-store' })
    if (res.ok) {
      const json = await res.json()
      if (json?.rates?.TWD && json?.rates?.INR) {
        const nextRates = extractRates(json.rates)
        saveExchangeRates(nextRates, 'live', today)
        return { rates: nextRates, meta: getRateMeta(), updated: true }
      }
    }
  } catch {
    // Try secondary fallback
  }

  // Secondary: fawazahmed0 currency-api on jsDelivr
  try {
    const res = await fetch(
      'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json',
      { cache: 'no-store' }
    )
    if (res.ok) {
      const json = await res.json()
      if (json?.usd?.twd && json?.usd?.inr) {
        const nextRates = extractRates(json.usd)
        saveExchangeRates(nextRates, 'live', today)
        return { rates: nextRates, meta: getRateMeta(), updated: true }
      }
    }
  } catch {
    // Fallback to stored/default rates
  }

  return { rates: getExchangeRates(), meta: existingMeta, updated: false }
}

/**
 * Get direct exchange rate from baseCurrency to targetCurrency.
 * If dateStr is provided and we have a historical rate for that date, uses that date's rate!
 */
export function getDirectRate(fromCurrency: string, toCurrency: string, dateStr?: string): number {
  if (!fromCurrency || !toCurrency || fromCurrency === toCurrency) return 1

  if (dateStr) {
    const history = getDailyRateHistory()
    const snap = history[dateStr]
    if (snap) {
      const fromUsd = fromCurrency === 'USD' ? 1 : snap[fromCurrency]
      const toUsd = toCurrency === 'USD' ? 1 : snap[toCurrency]
      if (fromUsd && toUsd) {
        return toUsd / fromUsd
      }
    }
  }

  const rates = getExchangeRates()
  const fromUsdRate = rates[fromCurrency] || DEFAULT_USD_RATES[fromCurrency] || 1
  const toUsdRate = rates[toCurrency] || DEFAULT_USD_RATES[toCurrency] || 1

  // Amount in USD = Amount(from) / fromUsdRate
  // Amount in TO = Amount in USD * toUsdRate
  return toUsdRate / fromUsdRate
}

/**
 * Convert minor units from one currency to another minor units (optionally using a specific date's rate).
 */
export function convertMinorUnits(
  minorAmount: number,
  fromCurrency: string,
  toCurrency: string,
  dateStr?: string
): number {
  if (!fromCurrency || !toCurrency || fromCurrency === toCurrency || minorAmount === 0) {
    return minorAmount
  }
  const rate = getDirectRate(fromCurrency, toCurrency, dateStr)
  return Math.round(minorAmount * rate)
}

/**
 * Format currency with full internationalization and Taiwan / India custom handling.
 */
export function formatCurrencyUniversal(
  minor: number,
  currency = 'TWD',
  locale = 'zh-TW',
  options: Partial<Intl.NumberFormatOptions> = {}
): string {
  const cfg = SUPPORTED_CURRENCIES[currency] || {
    symbol: currency,
    locale: locale || 'en-US',
    decimals: 2,
  }

  // Convert minor units to normal decimal value
  const decimal = minor / 100

  // Format TWD nicely
  if (currency === 'TWD') {
    const formatted = new Intl.NumberFormat('zh-TW', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
      ...options,
    }).format(Math.round(decimal))
    return `NT$ ${formatted}`
  }

  // Format INR nicely
  if (currency === 'INR') {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
      ...options,
    }).format(decimal)
  }

  try {
    return new Intl.NumberFormat(cfg.locale, {
      style: 'currency',
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: cfg.decimals,
      ...options,
    }).format(decimal)
  } catch {
    return `${cfg.symbol} ${decimal.toFixed(cfg.decimals)}`
  }
}

/**
 * Compact currency formatting (e.g. NT$ 15K, ₹1.5L)
 */
export function formatCurrencyUniversalCompact(
  minor: number,
  currency = 'TWD'
): string {
  const decimal = minor / 100

  if (currency === 'INR') {
    if (Math.abs(decimal) >= 10000000) {
      return `₹${(decimal / 10000000).toFixed(1)}Cr`
    }
    if (Math.abs(decimal) >= 100000) {
      return `₹${(decimal / 100000).toFixed(1)}L`
    }
    if (Math.abs(decimal) >= 1000) {
      return `₹${(decimal / 1000).toFixed(1)}K`
    }
    return `₹${Math.round(decimal)}`
  }

  if (currency === 'TWD') {
    if (Math.abs(decimal) >= 1000000) {
      return `NT$ ${(decimal / 1000000).toFixed(1)}M`
    }
    if (Math.abs(decimal) >= 1000) {
      return `NT$ ${(decimal / 1000).toFixed(1)}K`
    }
    return `NT$ ${Math.round(decimal)}`
  }

  if (Math.abs(decimal) >= 1000000) {
    return `${SUPPORTED_CURRENCIES[currency]?.symbol || '$'}${(decimal / 1000000).toFixed(1)}M`
  }
  if (Math.abs(decimal) >= 1000) {
    return `${SUPPORTED_CURRENCIES[currency]?.symbol || '$'}${(decimal / 1000).toFixed(1)}K`
  }
  return formatCurrencyUniversal(minor, currency)
}

/**
 * Convert major units from one currency to another.
 * E.g., convertAmount(100, 'TWD', 'INR') returns ~265
 */
export function convertAmount(
  amount: number,
  fromCurrency: string,
  toCurrency: string
): number {
  if (fromCurrency === toCurrency || amount === 0) return amount
  const rate = getDirectRate(fromCurrency, toCurrency)
  return Math.round(amount * rate * 100) / 100
}

/**
 * Format dual currency badge string e.g. "≈ ₹ 265"
 */
export function formatDualCurrencyBadge(
  minor: number,
  primaryCurrency = 'TWD',
  secondaryCurrency = 'INR'
): string {
  const converted = convertMinorUnits(minor, primaryCurrency, secondaryCurrency)
  return `≈ ${formatCurrencyUniversal(converted, secondaryCurrency)}`
}
