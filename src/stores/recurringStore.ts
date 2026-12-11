import { create } from 'zustand'
import { addMonths, format } from 'date-fns'
import { RecurringTransaction } from '@/types'
import { convertMinorUnits } from '@/lib/currency'

const STORAGE_KEY = 'spendwise_recurring_v2'
const FLAGS_KEY = 'spendwise_recurring_budget_flags_v1'

interface BudgetInclusionFlags {
  includeRecurringInBudget: boolean
  includeSubscriptionsInBudget: boolean
}

function loadFlags(): BudgetInclusionFlags {
  try {
    const raw = localStorage.getItem(FLAGS_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      return {
        includeRecurringInBudget: parsed.includeRecurringInBudget ?? true,
        includeSubscriptionsInBudget: parsed.includeSubscriptionsInBudget ?? true,
      }
    }
  } catch {}
  return { includeRecurringInBudget: true, includeSubscriptionsInBudget: true }
}

function saveFlags(flags: BudgetInclusionFlags) {
  try {
    localStorage.setItem(FLAGS_KEY, JSON.stringify(flags))
  } catch {}
}

function loadRecurring(userId = 'local-user'): RecurringTransaction[] {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved !== null) {
      const parsed = JSON.parse(saved)
      if (Array.isArray(parsed)) {
        return parsed.map((r) => ({ ...r, currency: r.currency || 'TWD' }))
      }
    }
  } catch {}

  const now = new Date()
  const nextMonth = addMonths(now, 1)
  const dueDateStr = format(nextMonth, 'yyyy-MM-05')

  const defaults: RecurringTransaction[] = [
    {
      id: 'rec-rent-taipei',
      user_id: userId,
      merchant: 'Taipei Studio Rent (房租)',
      description: 'Monthly apartment rent via Taiwan ATM transfer',
      amount_minor: 1400000,
      currency: 'TWD',
      type: 'expense',
      category_id: 'cat-housing',
      payment_method: 'bank_transfer',
      frequency: 'monthly',
      start_date: format(now, 'yyyy-MM-01'),
      end_date: null,
      next_due_date: dueDateStr,
      is_active: true,
      last_generated_date: null,
      created_at: now.toISOString(),
    },
    {
      id: 'rec-tpass-1200',
      user_id: userId,
      merchant: 'TPASS 1200 Commuter Pass (基北北桃)',
      description: 'Unlimited Taiwan MRT, Bus, Light Rail, TRA',
      amount_minor: 120000,
      currency: 'TWD',
      type: 'expense',
      category_id: 'cat-transport',
      payment_method: 'easycard',
      frequency: 'monthly',
      start_date: format(now, 'yyyy-MM-01'),
      end_date: null,
      next_due_date: dueDateStr,
      is_active: true,
      last_generated_date: null,
      created_at: now.toISOString(),
    },
    {
      id: 'rec-cht-5g',
      user_id: userId,
      merchant: 'Chunghwa Telecom 5G (中華電信)',
      description: 'Unlimited 5G Mobile Plan in Taiwan',
      amount_minor: 59900,
      currency: 'TWD',
      type: 'expense',
      category_id: 'cat-utilities',
      payment_method: 'credit_card',
      frequency: 'monthly',
      start_date: format(now, 'yyyy-MM-01'),
      end_date: null,
      next_due_date: dueDateStr,
      is_active: true,
      last_generated_date: null,
      created_at: now.toISOString(),
    },
    {
      id: 'rec-salary-stipend',
      user_id: userId,
      merchant: 'Monthly Taiwan Stipend / Salary',
      description: 'Direct deposit into Post Office / Bank',
      amount_minor: 3800000,
      currency: 'TWD',
      type: 'income',
      category_id: 'cat-salary',
      payment_method: 'bank_transfer',
      frequency: 'monthly',
      start_date: format(now, 'yyyy-MM-01'),
      end_date: null,
      next_due_date: dueDateStr,
      is_active: true,
      last_generated_date: null,
      created_at: now.toISOString(),
    },
  ]

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(defaults))
  } catch {}
  return defaults
}

function persistRecurring(items: RecurringTransaction[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  } catch {}
}

export function getMonthlyNormalizedMinor(
  item: RecurringTransaction,
  targetCurrency: string
): number {
  const converted = convertMinorUnits(item.amount_minor, item.currency || 'TWD', targetCurrency)
  if (item.frequency === 'monthly') return converted
  if (item.frequency === 'weekly') return Math.round((converted * 52) / 12)
  if (item.frequency === 'yearly') return Math.round(converted / 12)
  if (item.frequency === 'daily') return converted * 30
  return converted
}

interface RecurringState extends BudgetInclusionFlags {
  recurring: RecurringTransaction[]
  setRecurring: (items: RecurringTransaction[]) => void
  addRecurring: (item: RecurringTransaction) => void
  toggleActive: (id: string) => void
  deleteRecurring: (id: string) => void
  clearAll: () => void
  resetDefaults: (userId: string) => void
  setIncludeRecurringInBudget: (val: boolean) => void
  setIncludeSubscriptionsInBudget: (val: boolean) => void
}

const initialFlags = loadFlags()

export const useRecurringStore = create<RecurringState>((set, get) => ({
  recurring: loadRecurring(),
  includeRecurringInBudget: initialFlags.includeRecurringInBudget,
  includeSubscriptionsInBudget: initialFlags.includeSubscriptionsInBudget,

  setRecurring: (items) => {
    persistRecurring(items)
    set({ recurring: items })
  },

  addRecurring: (item) => {
    const updated = [item, ...get().recurring]
    persistRecurring(updated)
    set({ recurring: updated })
  },

  toggleActive: (id) => {
    const updated = get().recurring.map((r) =>
      r.id === id ? { ...r, is_active: !r.is_active } : r
    )
    persistRecurring(updated)
    set({ recurring: updated })
  },

  deleteRecurring: (id) => {
    const updated = get().recurring.filter((r) => r.id !== id)
    persistRecurring(updated)
    set({ recurring: updated })
  },

  clearAll: () => {
    persistRecurring([])
    set({ recurring: [] })
  },

  resetDefaults: (userId) => {
    try {
      localStorage.removeItem(STORAGE_KEY)
    } catch {}
    const defaults = loadRecurring(userId)
    set({ recurring: defaults })
  },

  setIncludeRecurringInBudget: (val) => {
    const next = {
      includeRecurringInBudget: val,
      includeSubscriptionsInBudget: get().includeSubscriptionsInBudget,
    }
    saveFlags(next)
    set({ includeRecurringInBudget: val })
  },

  setIncludeSubscriptionsInBudget: (val) => {
    const next = {
      includeRecurringInBudget: get().includeRecurringInBudget,
      includeSubscriptionsInBudget: val,
    }
    saveFlags(next)
    set({ includeSubscriptionsInBudget: val })
  },
}))
