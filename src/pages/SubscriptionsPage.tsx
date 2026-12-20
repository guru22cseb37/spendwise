import { useMemo, useState } from 'react'
import { Repeat, AlertCircle } from 'lucide-react'
import { useTransactionStore } from '@/stores/transactionStore'
import { useLocalization } from '@/stores/countryStore'
import { formatMarketCurrency, getTransactionSourceCurrency } from '@/lib/localization'
import { convertMinorUnits } from '@/lib/currency'
import { Button } from '@/components/ui/button'

export default function SubscriptionsPage() {
  const { transactions } = useTransactionStore()
  const { countryCode, language, currencyCode } = useLocalization()
  const fmt = (m: number) => formatMarketCurrency(m, countryCode, language)
  const [flagged, setFlagged] = useState<Record<string, boolean>>({})

  const detected = useMemo(() => {
    const groups: Record<string, { name: string; count: number; latestAmount: number; lastDate: string }> = {}
    for (const tx of transactions) {
      if (tx.type !== 'expense') continue
      const key = (tx.merchant || tx.description || '').trim().toLowerCase()
      if (!key) continue
      const amt = convertMinorUnits(tx.amount_minor, getTransactionSourceCurrency(tx), currencyCode)
      if (!groups[key]) {
        groups[key] = {
          name: tx.merchant || tx.description || key,
          count: 0,
          latestAmount: amt,
          lastDate: tx.date,
        }
      }
      groups[key].count += 1
      if (tx.date > groups[key].lastDate) {
        groups[key].lastDate = tx.date
        groups[key].latestAmount = amt
      }
    }

    return Object.values(groups)
      .filter((g) => g.count >= 2)
      .sort((a, b) => b.latestAmount - a.latestAmount)
  }, [transactions, currencyCode])

  const totalMonthlyBurn = detected.reduce((s, d) => s + d.latestAmount, 0)

  return (
    <div className="w-full p-4 sm:p-5 lg:p-6 space-y-5 sm:space-y-6 pb-24 md:pb-8 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Subscriptions Tracker
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Automatically detected recurring expenses from your transaction history.
        </p>
      </div>

      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm flex items-center justify-between">
        <div>
          <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Estimated Monthly Recurring Burn
          </span>
          <p className="mt-2 text-3xl font-semibold text-foreground tabular-nums">
            {fmt(totalMonthlyBurn)}
          </p>
        </div>
        <Repeat className="h-8 w-8 text-emerald-600 opacity-80" />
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
                  <p className="text-base font-semibold text-foreground tabular-nums">
                    {fmt(sub.latestAmount)}/mo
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
