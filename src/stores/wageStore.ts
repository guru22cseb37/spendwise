import { create } from 'zustand'
import { supabase } from '@/lib/supabase'

export type WagePaymentType = 'daily' | 'weekly' | 'monthly' | 'hourly' | 'one_time'
export type WageStatus = 'received' | 'pending' | 'partially_paid'
export type WagePaymentMethod = 'cash' | 'upi' | 'bank_transfer' | 'other'
export type EmploymentType = 'part_time' | 'full_time'

export interface WageEntry {
  id: string
  user_id: string
  job_name: string              // What work / role
  employer_name?: string        // Company / Workplace
  employment_type?: EmploymentType // 'part_time' | 'full_time'
  amount_minor: number
  hourly_rate_minor?: number    // Optional hourly/base rate for auto-calc
  hours_worked?: number         // Calculated or manual hours
  currency: string
  payment_type: WagePaymentType
  work_date: string             // YYYY-MM-DD
  start_time?: string           // HH:MM
  end_time?: string             // HH:MM
  received_date?: string
  status: WageStatus
  payment_method: WagePaymentMethod
  notes?: string
  synced_tx_id?: string
  created_at: string
  updated_at: string
}

export function calculateHoursBetween(startTime?: string, endTime?: string): number {
  if (!startTime || !endTime) return 0
  const [sh, sm] = startTime.split(':').map(Number)
  const [eh, em] = endTime.split(':').map(Number)
  if (Number.isNaN(sh) || Number.isNaN(sm) || Number.isNaN(eh) || Number.isNaN(em)) return 0
  let startMins = sh * 60 + sm
  let endMins = eh * 60 + em
  if (endMins < startMins) endMins += 24 * 60 // Overnight shift
  return Math.round(((endMins - startMins) / 60) * 100) / 100
}

interface WageState {
  wages: WageEntry[]
  includeInDashboard: boolean
  setIncludeInDashboard: (val: boolean) => void
  fetchWages: (userId?: string) => Promise<void>
  addWage: (entry: Omit<WageEntry, 'id' | 'created_at' | 'updated_at'>) => Promise<WageEntry>
  updateWage: (id: string, updates: Partial<WageEntry>) => Promise<void>
  deleteWage: (id: string) => Promise<void>
}

const STORAGE_KEY = 'spendwise_part_time_wages_v1'
const TOGGLE_KEY = 'spendwise_part_time_include_v1'
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function getWageStorageKey(userId?: string | null): string {
  if (!userId || userId === 'guest' || userId === 'local-user') {
    return STORAGE_KEY
  }
  return `spendwise_wages_${userId}`
}

function loadWages(userId?: string | null): WageEntry[] {
  try {
    const raw = localStorage.getItem(getWageStorageKey(userId))
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        return parsed.map((w) => ({
          ...w,
          employment_type: w.employment_type || 'part_time',
          currency: w.currency || 'TWD',
        }))
      }
    }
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

function saveWages(wages: WageEntry[], userId?: string | null) {
  try {
    localStorage.setItem(getWageStorageKey(userId), JSON.stringify(wages))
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

  fetchWages: async (userId) => {
    const local = loadWages(userId)
    set({ wages: local })
    if (userId && UUID_REGEX.test(userId)) {
      try {
        const { data } = await supabase
          .from('work_logs')
          .select('*')
          .order('work_date', { ascending: false })
        if (data && data.length > 0) {
          const byId = new Map<string, WageEntry>()
          for (const lw of local) byId.set(lw.id, lw)
          for (const rw of data as WageEntry[]) byId.set(rw.id, rw)
          const merged = Array.from(byId.values()).sort((a, b) =>
            b.work_date.localeCompare(a.work_date)
          )
          saveWages(merged, userId)
          set({ wages: merged })
        }
      } catch {
        // Local data remains active
      }
    }
  },

  addWage: async (entry) => {
    const now = new Date().toISOString()
    const newEntry: WageEntry = {
      ...entry,
      employment_type: entry.employment_type || 'part_time',
      id: crypto.randomUUID(),
      created_at: now,
      updated_at: now,
    }
    const updated = [newEntry, ...get().wages]
    saveWages(updated, entry.user_id)
    set({ wages: updated })

    if (entry.user_id && UUID_REGEX.test(entry.user_id)) {
      try {
        const { synced_tx_id: _s, ...dbPayload } = newEntry
        await supabase.from('work_logs').insert(dbPayload)
      } catch {}
    }
    return newEntry
  },

  updateWage: async (id, updates) => {
    const updated = get().wages.map((w) =>
      w.id === id ? { ...w, ...updates, updated_at: new Date().toISOString() } : w
    )
    const target = updated.find((w) => w.id === id)
    saveWages(updated, target?.user_id)
    set({ wages: updated })

    if (target && UUID_REGEX.test(target.user_id)) {
      try {
        const { id: _id, created_at: _ca, user_id: _uid, synced_tx_id: _s, ...valid } = updates
        await supabase.from('work_logs').update(valid).eq('id', id)
      } catch {}
    }
  },

  deleteWage: async (id) => {
    const target = get().wages.find((w) => w.id === id)
    const updated = get().wages.filter((w) => w.id !== id)
    saveWages(updated, target?.user_id)
    set({ wages: updated })

    if (target && UUID_REGEX.test(target.user_id)) {
      try {
        await supabase.from('work_logs').delete().eq('id', id)
      } catch {}
    }
  },
}))
