import { create } from 'zustand'

export type WagePaymentType = 'daily' | 'weekly' | 'monthly' | 'hourly' | 'one_time'
export type WageStatus = 'received' | 'pending' | 'partially_paid'
export type WagePaymentMethod = 'cash' | 'upi' | 'bank_transfer' | 'other'

export interface WageEntry {
  id: string
  user_id: string
  job_name: string
  employer_name?: string
  amount_minor: number
  currency: string
  payment_type: WagePaymentType
  work_date: string
  received_date?: string
  status: WageStatus
  payment_method: WagePaymentMethod
  notes?: string
  created_at: string
  updated_at: string
}

interface WageState {
  wages: WageEntry[]
  includeInDashboard: boolean
  setIncludeInDashboard: (val: boolean) => void
  addWage: (entry: Omit<WageEntry, 'id' | 'created_at' | 'updated_at'>) => void
  updateWage: (id: string, updates: Partial<WageEntry>) => void
  deleteWage: (id: string) => void
}

const STORAGE_KEY = 'spendwise_part_time_wages_v1'
const TOGGLE_KEY = 'spendwise_part_time_include_v1'

function loadWages(): WageEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw)
  } catch {}
  return []
}

function loadToggle(): boolean {
  try {
    const raw = localStorage.getItem(TOGGLE_KEY)
    if (raw !== null) return raw === 'true'
  } catch {}
  return true
}

function saveWages(wages: WageEntry[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(wages))
  } catch {}
}

export const useWageStore = create<WageState>((set, get) => ({
  wages: loadWages(),
  includeInDashboard: loadToggle(),

  setIncludeInDashboard: (val) => {
    try {
      localStorage.setItem(TOGGLE_KEY, String(val))
    } catch {}
    set({ includeInDashboard: val })
  },

  addWage: (entry) => {
    const now = new Date().toISOString()
    const newEntry: WageEntry = {
      ...entry,
      id: crypto.randomUUID(),
      created_at: now,
      updated_at: now,
    }
    const updated = [newEntry, ...get().wages]
    saveWages(updated)
    set({ wages: updated })
  },

  updateWage: (id, updates) => {
    const updated = get().wages.map((w) =>
      w.id === id ? { ...w, ...updates, updated_at: new Date().toISOString() } : w
    )
    saveWages(updated)
    set({ wages: updated })
  },

  deleteWage: (id) => {
    const updated = get().wages.filter((w) => w.id !== id)
    saveWages(updated)
    set({ wages: updated })
  },
}))
