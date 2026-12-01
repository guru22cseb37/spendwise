import { create } from 'zustand'
import { apiFetch } from '@/lib/api'

export interface NoSpendChallenge {
  id: string
  title: string
  durationDays: number
  startDate: string
  endDate: string
  completedDays: number
  savedMinor: number
  active: boolean
}

export interface CooldownItem {
  id: string
  name: string
  priceMinor: number
  category: string
  reason: string
  hours: number
  createdAt: string
  expiresAt: string
  status: 'waiting' | 'kept_saving' | 'bought'
}

interface SaveModeState {
  saveModeEnabled: boolean
  dailyLimitMinor: number
  weeklyTargetMinor: number
  savedThisWeekMinor: number
  challenges: NoSpendChallenge[]
  cooldowns: CooldownItem[]

  toggleSaveMode: () => void
  updateSaveTargets: (dailyLimitMinor: number, weeklyTargetMinor: number) => void
  logAvoidedSpend: (amountMinor: number) => void
  startChallenge: (title: string, durationDays: number) => void
  markChallengeDay: (id: string, estimatedSavedMinor: number) => void
  addCooldown: (item: Omit<CooldownItem, 'id' | 'createdAt' | 'expiresAt' | 'status'>) => void
  resolveCooldown: (id: string, status: 'kept_saving' | 'bought') => void
  extendCooldown: (id: string, extraHours: number) => void
}

const STORAGE_KEY = 'smartmoney_save_mode_v1'

function loadState(): Partial<SaveModeState> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw)
  } catch {}
  return {}
}

function persistState(state: Partial<SaveModeState>) {
  const payload = {
    saveModeEnabled: state.saveModeEnabled,
    dailyLimitMinor: state.dailyLimitMinor,
    weeklyTargetMinor: state.weeklyTargetMinor,
    savedThisWeekMinor: state.savedThisWeekMinor,
    challenges: state.challenges,
    cooldowns: state.cooldowns,
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
  } catch {}
  apiFetch('/save-mode', {
    method: 'PUT',
    body: JSON.stringify(payload),
  }).catch(() => {})
}

const initial = loadState()

export const useSaveModeStore = create<SaveModeState>((set, get) => ({
  saveModeEnabled: initial.saveModeEnabled ?? false,
  dailyLimitMinor: initial.dailyLimitMinor ?? 50000, // ₹500
  weeklyTargetMinor: initial.weeklyTargetMinor ?? 200000, // ₹2,000
  savedThisWeekMinor: initial.savedThisWeekMinor ?? 0,
  challenges: initial.challenges ?? [],
  cooldowns: initial.cooldowns ?? [],

  toggleSaveMode: () => {
    const next = !get().saveModeEnabled
    set({ saveModeEnabled: next })
    persistState(get())
  },

  updateSaveTargets: (dailyLimitMinor, weeklyTargetMinor) => {
    set({ dailyLimitMinor, weeklyTargetMinor })
    persistState(get())
  },

  logAvoidedSpend: (amountMinor) => {
    set({ savedThisWeekMinor: get().savedThisWeekMinor + amountMinor })
    persistState(get())
  },

  startChallenge: (title, durationDays) => {
    const start = new Date()
    const end = new Date(start.getTime() + durationDays * 86400000)
    const challenge: NoSpendChallenge = {
      id: crypto.randomUUID(),
      title,
      durationDays,
      startDate: start.toISOString(),
      endDate: end.toISOString(),
      completedDays: 0,
      savedMinor: 0,
      active: true,
    }
    set({ challenges: [challenge, ...get().challenges] })
    persistState(get())
  },

  markChallengeDay: (id, estimatedSavedMinor) => {
    const updated = get().challenges.map((c) => {
      if (c.id !== id) return c
      const completedDays = Math.min(c.durationDays, c.completedDays + 1)
      return {
        ...c,
        completedDays,
        savedMinor: c.savedMinor + estimatedSavedMinor,
        active: completedDays < c.durationDays,
      }
    })
    set({
      challenges: updated,
      savedThisWeekMinor: get().savedThisWeekMinor + estimatedSavedMinor,
    })
    persistState(get())
  },

  addCooldown: (item) => {
    const now = new Date()
    const expiresAt = new Date(now.getTime() + item.hours * 3600000)
    const entry: CooldownItem = {
      ...item,
      id: crypto.randomUUID(),
      createdAt: now.toISOString(),
      expiresAt: expiresAt.toISOString(),
      status: 'waiting',
    }
    set({ cooldowns: [entry, ...get().cooldowns] })
    persistState(get())
  },

  resolveCooldown: (id, status) => {
    const target = get().cooldowns.find((c) => c.id === id)
    const updated = get().cooldowns.map((c) => (c.id === id ? { ...c, status } : c))
    const extraSaved = status === 'kept_saving' && target ? target.priceMinor : 0
    set({
      cooldowns: updated,
      savedThisWeekMinor: get().savedThisWeekMinor + extraSaved,
    })
    persistState(get())
  },

  extendCooldown: (id, extraHours) => {
    const updated = get().cooldowns.map((c) => {
      if (c.id !== id) return c
      const nextExpiry = new Date(new Date(c.expiresAt).getTime() + extraHours * 3600000)
      return { ...c, hours: c.hours + extraHours, expiresAt: nextExpiry.toISOString() }
    })
    set({ cooldowns: updated })
    persistState(get())
  },
}))
