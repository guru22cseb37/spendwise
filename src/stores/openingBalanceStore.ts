import { create } from 'zustand'
import { useAuthStore } from '@/stores/authStore'

export interface OpeningBalanceConfig {
  amount_minor: number
  currency: string
  date: string
  account_name: string
  notes: string
  updated_at: string
}

interface OpeningBalanceState {
  config: OpeningBalanceConfig
  saveOpeningBalance: (next: Omit<OpeningBalanceConfig, 'updated_at'>) => void
  resetOpeningBalance: () => void
}

const STORAGE_KEY = 'spendwise_opening_balance_v1'

const DEFAULT_CONFIG: OpeningBalanceConfig = {
  amount_minor: 0,
  currency: 'INR',
  date: new Date().toISOString().slice(0, 10),
  account_name: '',
  notes: '',
  updated_at: new Date().toISOString(),
}

function loadConfig(): OpeningBalanceConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && typeof parsed === 'object') return { ...DEFAULT_CONFIG, ...parsed }
    }
  } catch {}
  return DEFAULT_CONFIG
}

export const useOpeningBalanceStore = create<OpeningBalanceState>((set) => ({
  config: loadConfig(),

  saveOpeningBalance: (next) => {
    const updated: OpeningBalanceConfig = {
      ...next,
      updated_at: new Date().toISOString(),
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
    } catch {}
    set({ config: updated })
    useAuthStore.getState().updateProfile({ opening_balance_minor: updated.amount_minor }).catch(() => {})
  },

  resetOpeningBalance: () => {
    const reset: OpeningBalanceConfig = {
      ...DEFAULT_CONFIG,
      date: new Date().toISOString().slice(0, 10),
      updated_at: new Date().toISOString(),
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(reset))
    } catch {}
    set({ config: reset })
    useAuthStore.getState().updateProfile({ opening_balance_minor: 0 }).catch(() => {})
  },
}))
