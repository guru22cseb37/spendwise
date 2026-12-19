import { useEffect, useMemo, useState } from 'react'
import { Sparkles, CornerDownLeft, X } from 'lucide-react'
import { useAuthStore } from '@/stores/authStore'
import { useTransactionStore } from '@/stores/transactionStore'
import { useLocalization } from '@/stores/countryStore'
import { formatMarketCurrency } from '@/lib/localization'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

function parseNaturalCommand(input: string) {
  const text = input.trim()
  if (!text) return null

  const amountMatch = text.match(/(\d+(?:\.\d{1,2})?)/)
  if (!amountMatch) return null
  const amount = Number(amountMatch[1])
  if (!amount || Number.isNaN(amount)) return null

  const lower = text.toLowerCase()
  const isIncome = /\b(received|earned|salary|income|bonus|refund|got)\b/.test(lower)
  const type: 'income' | 'expense' = isIncome ? 'income' : 'expense'

  let payment_method: 'cash' | 'upi' | 'credit_card' | 'debit_card' | 'bank_transfer' = 'upi'
  if (/\bcash\b/.test(lower)) payment_method = 'cash'
  else if (/\bcredit\b/.test(lower)) payment_method = 'credit_card'
  else if (/\bdebit\b/.test(lower)) payment_method = 'debit_card'
  else if (/\b(bank|transfer|neft|imps)\b/.test(lower)) payment_method = 'bank_transfer'

  let category_id = 'other'
  if (/\b(swiggy|zomato|food|lunch|dinner|breakfast|coffee|tea|restaurant)\b/.test(lower)) {
    category_id = 'food'
  } else if (/\b(uber|ola|metro|bus|petrol|fuel|train|flight|transport)\b/.test(lower)) {
    category_id = 'transport'
  } else if (/\b(amazon|flipkart|shopping|clothes|shoes)\b/.test(lower)) {
    category_id = 'shopping'
  } else if (/\b(netflix|spotify|movie|entertainment|game)\b/.test(lower)) {
    category_id = 'entertainment'
  } else if (/\b(rent|electricity|wifi|internet|bill|recharge)\b/.test(lower)) {
    category_id = 'bills'
  }

  const cleanedMerchant = text
    .replace(/(\d+(?:\.\d{1,2})?)/g, '')
    .replace(/\b(spent|paid|received|earned|got|on|for|via|by|in|at|rs|inr|₹)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim()

  return {
    amount,
    type,
    payment_method,
    category_id,
    merchant: cleanedMerchant || (isIncome ? 'Income' : 'Quick Expense'),
  }
}

export function QuickCommandBar() {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [saving, setSaving] = useState(false)
  const { user } = useAuthStore()
  const { countryCode, language, currencyCode, isTaiwan } = useLocalization()
  const { createTransaction } = useTransactionStore()

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen((prev) => !prev)
      } else if (e.key === 'Escape') {
        setOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const parsed = useMemo(() => parseNaturalCommand(query), [query])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!parsed || saving) return
    setSaving(true)
    try {
      await createTransaction(user?.id || 'local-user', {
        amount: String(parsed.amount),
        currency: currencyCode,
        type: parsed.type,
        category_id: parsed.category_id,
        date: new Date().toISOString().slice(0, 10),
        time: new Date().toTimeString().slice(0, 5),
        merchant: parsed.merchant,
        description: parsed.merchant,
        payment_method: parsed.payment_method,
        notes: 'Added via Quick Command (Ctrl+K)',
        tags: ['quick-entry'],
        is_recurring: false,
      })
      setQuery('')
      setOpen(false)
    } finally {
      setSaving(false)
    }
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-start justify-center pt-24 px-4">
      <div className="w-full max-w-lg rounded-2xl border border-border bg-card shadow-2xl overflow-hidden">
        <form onSubmit={handleSubmit} className="p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-emerald-600 shrink-0" />
            <Input
              autoFocus
              placeholder={
                isTaiwan
                  ? 'Try "Spent 120 on lunch" or "Received 30000 salary"'
                  : 'Try "Spent 450 on Swiggy via UPI" or "Received 25000 salary"'
              }
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="border-0 focus-visible:ring-0 px-0 text-sm"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => setOpen(false)}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          {parsed ? (
            <div className="flex items-center justify-between rounded-xl bg-background/80 border border-border px-3 py-2 text-xs">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={
                    parsed.type === 'income'
                      ? 'font-semibold text-emerald-600'
                      : 'font-semibold text-rose-500'
                  }
                >
                  {parsed.type === 'income' ? 'Income' : 'Expense'}
                </span>
                <span className="font-semibold text-foreground tabular-nums">
                  {formatMarketCurrency(parsed.amount * 100, countryCode, language)}
                </span>
                <span className="text-muted-foreground">· {parsed.merchant}</span>
                <span className="text-muted-foreground">· {parsed.payment_method}</span>
              </div>
              <Button type="submit" size="sm" className="h-7 text-xs gap-1" disabled={saving}>
                Save <CornerDownLeft className="h-3 w-3" />
              </Button>
            </div>
          ) : (
            <p className="text-[11px] text-muted-foreground">
              Press <kbd className="px-1.5 py-0.5 rounded bg-secondary text-foreground">Ctrl+K</kbd> anytime to log an expense or income in 1 second.
            </p>
          )}
        </form>
      </div>
    </div>
  )
}
