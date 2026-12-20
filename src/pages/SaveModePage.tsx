import { useState } from 'react'
import { ShieldCheck, Flame, Clock, TrendingUp, CheckCircle2, Plus } from 'lucide-react'
import { useSaveModeStore } from '@/stores/saveModeStore'
import { useLocalization } from '@/stores/countryStore'
import { formatMarketCurrency } from '@/lib/localization'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

function projectWealth(monthly: number, initial: number, annualRatePct: number, years: number) {
  const months = years * 12
  const r = annualRatePct / 100 / 12
  if (r === 0) return initial + monthly * months
  return Math.round(initial * Math.pow(1 + r, months) + monthly * ((Math.pow(1 + r, months) - 1) / r))
}

export default function SaveModePage() {
  const { countryCode, language, currencySymbol } = useLocalization()
  const formatINR = (minor: number) => formatMarketCurrency(minor, countryCode, language)
  const {
    saveModeEnabled,
    dailyLimitMinor,
    weeklyTargetMinor,
    savedThisWeekMinor,
    challenges,
    cooldowns,
    toggleSaveMode,
    startChallenge,
    markChallengeDay,
    addCooldown,
    resolveCooldown,
    extendCooldown,
  } = useSaveModeStore()

  // Cooldown form state
  const [itemName, setItemName] = useState('')
  const [itemPrice, setItemPrice] = useState('')
  const [itemHours, setItemHours] = useState(48)

  // Wealth simulator state
  const [monthlySave, setMonthlySave] = useState(3000)
  const [startingAmt, setStartingAmt] = useState(10000)
  const [annualReturn, setAnnualReturn] = useState(10)

  const weeklyProgress =
    weeklyTargetMinor > 0
      ? Math.min(100, Math.round((savedThisWeekMinor / weeklyTargetMinor) * 100))
      : 0

  const handleAddCooldown = (e: React.FormEvent) => {
    e.preventDefault()
    const price = Number(itemPrice)
    if (!itemName.trim() || !price || price <= 0) return
    addCooldown({
      name: itemName.trim(),
      priceMinor: Math.round(price * 100),
      category: 'Discretionary',
      reason: 'Impulse check',
      hours: itemHours,
    })
    setItemName('')
    setItemPrice('')
  }

  return (
    <div className="w-full p-4 sm:p-5 lg:p-6 space-y-5 sm:space-y-6 pb-24 md:pb-8 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Save Mode &amp; Wealth Center
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Control impulse spending, run no-spend challenges, and simulate your future wealth.
          </p>
        </div>
        <Button
          onClick={toggleSaveMode}
          className={cn(
            'rounded-full gap-2',
            saveModeEnabled ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : ''
          )}
          variant={saveModeEnabled ? 'default' : 'outline'}
        >
          <ShieldCheck className="h-4 w-4" />
          {saveModeEnabled ? 'SAVE MODE ACTIVATED' : 'Activate Save Mode'}
        </Button>
      </div>

      {/* Save Mode Status Card */}
      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-600">
              {saveModeEnabled ? 'Save Mode Active' : 'Save Mode Standby'}
            </span>
            <h2 className="text-lg font-semibold text-foreground mt-1">
              Weekly target: {formatINR(weeklyTargetMinor)} · Daily limit: {formatINR(dailyLimitMinor)}
            </h2>
            <p className="text-xs text-muted-foreground mt-1">
              Saved so far this week: <strong className="text-foreground">{formatINR(savedThisWeekMinor)}</strong> ({weeklyProgress}%)
            </p>
          </div>
          <div className="w-full md:w-64">
            <div className="h-2.5 w-full rounded-full bg-secondary overflow-hidden">
              <div
                className="h-full bg-emerald-600 transition-all duration-500"
                style={{ width: `${weeklyProgress}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* No-Spend Challenges + Spending Cooldown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* No-Spend Challenges */}
        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
              <Flame className="h-4 w-4 text-emerald-600" />
              No-Spend Challenges
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              { label: '24h Reset', days: 1 },
              { label: '3-Day Sprint', days: 3 },
              { label: '7-Day Focus', days: 7 },
              { label: '30-Day Mastery', days: 30 },
            ].map((preset) => (
              <Button
                key={preset.days}
                variant="outline"
                size="sm"
                className="rounded-full text-xs"
                onClick={() => startChallenge(preset.label, preset.days)}
              >
                <Plus className="h-3.5 w-3.5 mr-1" />
                {preset.label}
              </Button>
            ))}
          </div>

          {challenges.length === 0 ? (
            <p className="text-xs text-muted-foreground py-4 text-center border border-dashed border-border rounded-xl">
              Start a challenge above to build a no-spend streak on non-essential purchases.
            </p>
          ) : (
            <div className="space-y-3">
              {challenges.slice(0, 4).map((c) => (
                <div
                  key={c.id}
                  className="rounded-xl border border-border p-3.5 flex items-center justify-between"
                >
                  <div>
                    <p className="text-sm font-medium text-foreground">{c.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {c.completedDays}/{c.durationDays} days · Saved {formatINR(c.savedMinor)}
                    </p>
                  </div>
                  {c.active ? (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs text-emerald-600"
                      onClick={() => markChallengeDay(c.id, 20000)}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                      Log Day (+₹200)
                    </Button>
                  ) : (
                    <span className="text-xs font-semibold text-emerald-600">Completed</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Spending Cooldown */}
        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-4">
          <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
            <Clock className="h-4 w-4 text-amber-500" />
            Spending Cooldown
          </h2>

          <form onSubmit={handleAddCooldown} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <Input
              placeholder="Item (e.g. Headphones)"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
            />
            <Input
              type="number"
              placeholder={`Price (${currencySymbol})`}
              value={itemPrice}
              onChange={(e) => setItemPrice(e.target.value)}
            />
            <div className="flex gap-2">
              <select
                value={itemHours}
                onChange={(e) => setItemHours(Number(e.target.value))}
                className="h-10 rounded-md border border-input bg-background px-2 text-xs"
              >
                <option value={24}>24h</option>
                <option value={48}>48h</option>
                <option value={72}>72h</option>
              </select>
              <Button type="submit" size="sm" className="h-10 flex-1">
                Cool Down
              </Button>
            </div>
          </form>

          {cooldowns.length === 0 ? (
            <p className="text-xs text-muted-foreground py-4 text-center border border-dashed border-border rounded-xl">
              Pause before buying non-essential items. Add an item to start a cooldown timer.
            </p>
          ) : (
            <div className="space-y-3">
              {cooldowns.slice(0, 4).map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      {item.name} — {formatINR(item.priceMinor)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {item.status === 'waiting'
                        ? `${item.hours}h cooldown active`
                        : item.status === 'kept_saving'
                        ? 'Skipped — added to savings'
                        : 'Purchased'}
                    </p>
                  </div>
                  {item.status === 'waiting' && (
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                        onClick={() => resolveCooldown(item.id, 'kept_saving')}
                      >
                        Keep saving
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs"
                        onClick={() => extendCooldown(item.id, 24)}
                      >
                        +24h
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 text-xs text-muted-foreground"
                        onClick={() => resolveCooldown(item.id, 'bought')}
                      >
                        Buy
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Future Wealth Simulator */}
      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-5">
        <div>
          <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-emerald-600" />
            Future Wealth Simulator
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Projections are illustrative estimates based on your assumed return rate, not guaranteed returns.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="text-xs font-medium text-muted-foreground">Monthly Savings ({currencySymbol})</label>
            <Input
              type="number"
              className="mt-1"
              value={monthlySave}
              onChange={(e) => setMonthlySave(Math.max(0, Number(e.target.value)))}
            />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Starting Amount ({currencySymbol})</label>
            <Input
              type="number"
              className="mt-1"
              value={startingAmt}
              onChange={(e) => setStartingAmt(Math.max(0, Number(e.target.value)))}
            />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Assumed Annual Return (%)</label>
            <Input
              type="number"
              className="mt-1"
              value={annualReturn}
              onChange={(e) => setAnnualReturn(Math.max(0, Math.min(30, Number(e.target.value))))}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 3, 5, 10].map((yr) => {
            const projected = projectWealth(monthlySave, startingAmt, annualReturn, yr)
            const contributed = startingAmt + monthlySave * yr * 12
            return (
              <div key={yr} className="rounded-xl border border-border bg-background/60 p-4">
                <span className="text-xs font-medium text-muted-foreground">{yr} Year{yr > 1 ? 's' : ''}</span>
                <p className="mt-1 text-xl font-semibold text-emerald-600">
                  {formatINR(projected * 100)}
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Contributions: {formatINR(contributed * 100)}
                </p>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
