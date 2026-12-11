import { create } from 'zustand'
import {
  fetchLiveExchangeRates,
  getExchangeRates,
  getRateMeta,
  saveExchangeRates,
  RateMeta,
  getTodayISO,
} from '@/lib/currency'

interface CurrencyState {
  rates: Record<string, number>
  meta: RateMeta
  isFetching: boolean
  refreshRates: (force?: boolean) => Promise<boolean>
  setCustomRates: (rates: Record<string, number>) => void
}

export const useCurrencyStore = create<CurrencyState>((set) => ({
  rates: getExchangeRates(),
  meta: getRateMeta(),
  isFetching: false,

  refreshRates: async (force = false) => {
    set({ isFetching: true })
    try {
      const { rates, meta, updated } = await fetchLiveExchangeRates(force)
      set({ rates, meta, isFetching: false })
      return updated
    } catch {
      set({ isFetching: false })
      return false
    }
  },

  setCustomRates: (rates) => {
    saveExchangeRates(rates, 'manual', getTodayISO())
    set({
      rates: getExchangeRates(),
      meta: getRateMeta(),
    })
  },
}))
