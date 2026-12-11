import { useMemo, useState } from 'react'
import { Repeat, AlertCircle } from 'lucide-react'
import { useAuthStore } from '@/stores/authStore'
import { useTransactionStore } from '@/stores/transactionStore'
import { useRecurringStore } from '@/stores/recurringStore'
import { useCurrencyStore } from '@/stores/currencyStore'
import { convertMinor, formatMoney } from '@/lib/smartMoneyEngine'
import { Button } from '@/components/ui/button'

export default function SubscriptionsPage() {
  const { profile } = useAuthStore()
  const { transactions } = useTransactionStore()
  const { includeSubscriptionsInBudget, setIncludeSubscriptionsInBudget } = useRecurringStore()
  const { rates } = useCurrencyStore()
  const [flagged, setFlagged] = useState<Record<string, boolean>>({})

  const activeCurrency = profile?.currency || 'TWD'

  const detected = useMemo(() => {
    const groups: Record<string, { name: string; count: number; latestAmount: number; lastDate: string }> = {}
    for (const tx of transactions) {
      if (tx.type !== 'expense') continue
      const key = (tx.merchant || tx.description || '').trim().toLowerCase()
      if (!key) continue
      const convertedAmount = convertMinor(tx.amount_minor, tx.currency || 'TWD', activeCurrency, tx.date)
      if (!groups[key]) {
        groups[key] = {
          name: tx.merchant || tx.description || key,
          count: 0,
          latestAmount: convertedAmount,
          lastDate: tx.date,
        }
      }
      groups[key].count += 1
      if (tx.date > groups[key].lastDate) {
        groups[key].lastDate = tx.date
        groups[key].latestAmount = convertedAmount
      }
    }

    return Object.values(groups)
      .filter((g) => g.count >= 2)
      .sort((a, b) => b.latestAmount - a.latestAmount)
  }, [transactions, activeCurrency, rates])

  const totalMonthlyBurn = detected.reduce((s, d) => s + d.latestAmount, 0)

  return (
    <div className="p-4 lg:p-6 space-y-6 pb-24 md:pb-8 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Subscriptions Tracker
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Automatically detected recurring expenses from your transaction history.
        </p>
      </div>

      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Estimated Monthly Recurring Burn
          </span>
          <p className="mt-2 text-3xl font-semibold text-foreground">
            {formatMoney(totalMonthlyBurn, activeCurrency)}
          </p>
          <label className="mt-3 inline-flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeSubscriptionsInBudget}
              onChange={(e) => setIncludeSubscriptionsInBudget(e.target.checked)}
              className="rounded border-border accent-emerald-600 h-4 w-4"
            />
            <span>Include subscriptions in Monthly Budget &amp; Reports</span>
          </label>
        </div>
        <Repeat className="h-8 w-8 text-emerald-600 opacity-80 shrink-0" />
      </div>

      {detected.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
          No recurring charges detected yet. Once you have 2+ expenses with the same merchant or description, they will appear here automatically.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {detected.map((sub) => {
            const isFlagged = Boolean(flagged[sub.name])
            return (
              <div
                key={sub.name}
                className="rounded-2xl border border-border bg-card p-5 shadow-sm flex items-center justify-between"
              >
                <div>
                  <p className="text-sm font-semibold text-foreground">{sub.name}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {sub.count} charges · Last: {sub.lastDate}
                  </p>
                  {isFlagged && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-600 mt-1.5">
                      <AlertCircle className="h-3 w-3" />
                      Marked to review / cancel
                    </span>
                  )}
                </div>
                <div className="text-right space-y-2">
                  <p className="text-base font-semibold text-foreground">
                    {formatMoney(sub.latestAmount, activeCurrency)}/mo
                  </p>
                  <Button
                    size="sm"
                    variant={isFlagged ? 'default' : 'outline'}
                    className="h-7 text-xs"
                    onClick={() => setFlagged((prev) => ({ ...prev, [sub.name]: !prev[sub.name] }))}
                  >
                    {isFlagged ? 'Flagged' : 'Flag unused'}
                  </Button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
