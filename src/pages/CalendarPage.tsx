import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon } from 'lucide-react'
import { useTransactionStore } from '@/stores/transactionStore'
import { useLocalization } from '@/stores/countryStore'
import { formatMarketCurrency, getLocalizedPaymentMethodLabel, getTransactionSourceCurrency } from '@/lib/localization'
import { convertMinorUnits } from '@/lib/currency'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export default function CalendarPage() {
  const { transactions } = useTransactionStore()
  const { countryCode, language, locale, currencyCode } = useLocalization()
  const fmt = (m: number) => formatMarketCurrency(m, countryCode, language)
  const toDisplay = (tx: { amount_minor: number; currency?: string }) =>
    convertMinorUnits(tx.amount_minor, getTransactionSourceCurrency(tx), currencyCode)
  const [cursor, setCursor] = useState(() => {
    const d = new Date()
    return new Date(d.getFullYear(), d.getMonth(), 1)
  })
  const [selectedDay, setSelectedDay] = useState<string>(() => new Date().toISOString().slice(0, 10))

  const year = cursor.getFullYear()
  const month = cursor.getMonth()
  const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const startOffset = new Date(year, month, 1).getDay()

  const byDate = useMemo(() => {
    const map: Record<string, { income: number; expense: number; items: typeof transactions }> = {}
    for (const tx of transactions) {
      if (!tx.date.startsWith(monthPrefix)) continue
      if (!map[tx.date]) map[tx.date] = { income: 0, expense: 0, items: [] }
      if (tx.type === 'income') map[tx.date].income += toDisplay(tx)
      else map[tx.date].expense += toDisplay(tx)
      map[tx.date].items.push(tx)
    }
    return map
  }, [transactions, monthPrefix])

  const selectedItems = byDate[selectedDay]?.items || []

  return (
    <div className="w-full p-4 sm:p-5 lg:p-6 space-y-5 sm:space-y-6 pb-24 md:pb-8 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Financial Calendar
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Track daily cashflow, salary days, and bills at a glance.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            onClick={() => setCursor(new Date(year, month - 1, 1))}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-sm font-semibold min-w-[130px] text-center">
            {cursor.toLocaleString(locale, { month: 'long', year: 'numeric' })}
          </span>
          <Button
            variant="outline"
            size="icon"
            onClick={() => setCursor(new Date(year, month + 1, 1))}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 rounded-2xl border border-border bg-card p-3 sm:p-5 shadow-sm min-w-0">
          <div className="grid grid-cols-7 gap-1 sm:gap-2 text-center text-[10px] sm:text-xs font-medium text-muted-foreground mb-2 sm:mb-3">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 sm:gap-2">
            {Array.from({ length: startOffset }).map((_, i) => (
              <div key={`empty-${i}`} className="h-14 sm:h-20 rounded-lg sm:rounded-xl bg-background/40" />
            ))}
            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const dayNum = idx + 1
              const dateStr = `${monthPrefix}-${String(dayNum).padStart(2, '0')}`
              const data = byDate[dateStr]
              const isSelected = selectedDay === dateStr
              return (
                <button
                  key={dateStr}
                  type="button"
                  onClick={() => setSelectedDay(dateStr)}
                  className={cn(
                    'h-14 sm:h-20 rounded-lg sm:rounded-xl border p-1 sm:p-2 text-left flex flex-col justify-between transition-all hover:border-white/25 min-w-0 overflow-hidden',
                    isSelected ? 'border-white/35 bg-white/[0.08]' : 'border-border bg-background/60'
                  )}
                >
                  <span className="text-xs font-semibold text-foreground">{dayNum}</span>
                  <div className="space-y-0.5">
                    {data?.income ? (
                      <p className="text-[10px] font-medium text-zinc-200 truncate">
                        +{fmt(data.income)}
                      </p>
                    ) : null}
                    {data?.expense ? (
                      <p className="text-[10px] font-medium text-red-400 truncate">
                        -{fmt(data.expense)}
                      </p>
                    ) : null}
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <h2 className="text-base font-semibold text-foreground flex items-center gap-2 mb-4">
            <CalendarIcon className="h-4 w-4 text-emerald-600" />
            {selectedDay}
          </h2>

          {selectedItems.length === 0 ? (
            <p className="text-xs text-muted-foreground py-8 text-center border border-dashed border-border rounded-xl">
              No transactions recorded on {selectedDay}.
            </p>
          ) : (
            <div className="space-y-3">
              {selectedItems.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between py-2 border-b border-border/60 last:border-0"
                >
                  <div className="min-w-0 pr-2">
                    <p className="text-sm font-medium text-foreground truncate">
                      {tx.merchant || tx.description || 'Transaction'}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {getLocalizedPaymentMethodLabel(tx.payment_method, countryCode, language)}
                    </p>
                  </div>
                  <span
                    className={cn(
                      'text-sm font-semibold shrink-0 tabular-nums',
                      tx.type === 'income' ? 'text-zinc-100' : 'text-red-400'
                    )}
                  >
                    {tx.type === 'income' ? '+' : '-'}
                    {fmt(toDisplay(tx))}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
