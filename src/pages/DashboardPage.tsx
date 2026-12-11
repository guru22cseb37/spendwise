import { useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  ArrowDownRight,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Wallet,
  ChevronRight,
  Activity,
} from 'lucide-react'
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts'
import { useAuthStore } from '@/stores/authStore'
import { useTransactionStore, formatCategoryName } from '@/stores/transactionStore'
import { useBudgetStore } from '@/stores/budgetStore'
import { useGoalStore } from '@/stores/goalStore'
import { useSaveModeStore } from '@/stores/saveModeStore'
import { useWageStore } from '@/stores/wageStore'
import { useOpeningBalanceStore } from '@/stores/openingBalanceStore'
import { useCurrencyStore } from '@/stores/currencyStore'
import { useRecurringStore, getMonthlyNormalizedMinor } from '@/stores/recurringStore'
import {
  calculateSafeToSpend,
  calculateSpendingHealth,
  convertMinor,
  detectSavingOpportunities,
  formatMoney,
  getMonthPrefix,
} from '@/lib/smartMoneyEngine'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export default function DashboardPage() {
  const { user, profile } = useAuthStore()
  const { transactions, categories, fetchAllTransactions, fetchCategories } = useTransactionStore()
  const { budgets, fetchBudgets } = useBudgetStore()
  const { goals, fetchGoals } = useGoalStore()
  const { saveModeEnabled, toggleSaveMode } = useSaveModeStore()
  const { wages, includeInDashboard } = useWageStore()
  const { config: openingConfig } = useOpeningBalanceStore()
  const { rates, meta: rateMeta } = useCurrencyStore()
  const {
    recurring,
    includeRecurringInBudget,
    includeSubscriptionsInBudget,
    setIncludeRecurringInBudget,
    setIncludeSubscriptionsInBudget,
  } = useRecurringStore()

  const userId = user?.id || 'local-user'
  const activeCurrency = profile?.currency || 'TWD'
  const showConversion = profile?.show_conversion ?? (activeCurrency === 'TWD')

  useEffect(() => {
    fetchAllTransactions(userId)
    fetchCategories(userId)
    fetchBudgets(userId)
    fetchGoals(userId)
  }, [userId, fetchAllTransactions, fetchCategories, fetchBudgets, fetchGoals])

  const currentMonth = getMonthPrefix()

  // Recurring & Subscriptions monthly commitment in activeCurrency
  const committedExtras = useMemo(() => {
    const recurringExpenseMinor = recurring
      .filter((r) => r.is_active && r.type === 'expense')
      .reduce((sum, r) => sum + getMonthlyNormalizedMinor(r, activeCurrency), 0)

    const groups: Record<string, { count: number; latestMinor: number; lastDate: string }> = {}
    for (const tx of transactions) {
      if (tx.type !== 'expense') continue
      const key = (tx.merchant || tx.description || '').trim().toLowerCase()
      if (!key) continue
      const conv = convertMinor(tx.amount_minor, tx.currency || 'TWD', activeCurrency, tx.date)
      if (!groups[key]) {
        groups[key] = { count: 0, latestMinor: conv, lastDate: tx.date }
      }
      groups[key].count += 1
      if (tx.date > groups[key].lastDate) {
        groups[key].lastDate = tx.date
        groups[key].latestMinor = conv
      }
    }
    const subscriptionsMinor = Object.values(groups)
      .filter((g) => g.count >= 2)
      .reduce((s, g) => s + g.latestMinor, 0)

    const totalExtra =
      (includeRecurringInBudget ? recurringExpenseMinor : 0) +
      (includeSubscriptionsInBudget ? subscriptionsMinor : 0)

    return { recurringExpenseMinor, subscriptionsMinor, totalExtra }
  }, [recurring, transactions, activeCurrency, includeRecurringInBudget, includeSubscriptionsInBudget, rates])

  const metrics = useMemo(() => {
    const opening =
      openingConfig.amount_minor > 0
        ? convertMinor(openingConfig.amount_minor, openingConfig.currency, activeCurrency)
        : convertMinor(profile?.opening_balance_minor || 0, activeCurrency, activeCurrency)
    const sinceDate = openingConfig.amount_minor > 0 ? openingConfig.date : ''
    const eligibleTx = sinceDate ? transactions.filter((t) => t.date >= sinceDate) : transactions
    const totalIncome = eligibleTx
      .filter((t) => t.type === 'income')
      .reduce((s, t) => s + convertMinor(t.amount_minor, t.currency || 'TWD', activeCurrency, t.date), 0)
    const totalWageIncome = includeInDashboard
      ? wages
          .filter((w) => w.status !== 'pending' && (!sinceDate || w.work_date >= sinceDate))
          .reduce((s, w) => s + convertMinor(w.amount_minor, w.currency, activeCurrency, w.work_date), 0)
      : 0
    const totalExpense = eligibleTx
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + convertMinor(t.amount_minor, t.currency || 'TWD', activeCurrency, t.date), 0)
    const totalBudgetMinor = budgets
      .filter((b) => b.start_date?.startsWith(currentMonth) || b.period === 'monthly')
      .reduce((s, b) => s + convertMinor(b.total_minor, b.currency || activeCurrency, activeCurrency), 0)
    const totalFundsMinor =
      opening + totalIncome + totalWageIncome > 0
        ? opening + totalIncome + totalWageIncome
        : totalBudgetMinor
    const totalBalanceMinor = totalFundsMinor - totalExpense

    const monthTx = transactions.filter((t) => t.date.startsWith(currentMonth))
    const monthWageIncome = includeInDashboard
      ? wages
          .filter((w) => w.status !== 'pending' && w.work_date.startsWith(currentMonth))
          .reduce((s, w) => s + convertMinor(w.amount_minor, w.currency, activeCurrency, w.work_date), 0)
      : 0
    const monthIncomeMinor =
      monthTx
        .filter((t) => t.type === 'income')
        .reduce((s, t) => s + convertMinor(t.amount_minor, t.currency || 'TWD', activeCurrency, t.date), 0) +
      monthWageIncome
    const monthExpenseMinor = monthTx
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + convertMinor(t.amount_minor, t.currency || 'TWD', activeCurrency, t.date), 0)
    const monthSavingsMinor = monthIncomeMinor - monthExpenseMinor

    return {
      openingMinor: opening,
      totalFundsMinor,
      totalExpenseMinor: totalExpense,
      totalBalanceMinor,
      monthIncomeMinor,
      monthExpenseMinor,
      monthSavingsMinor,
    }
  }, [transactions, budgets, wages, includeInDashboard, activeCurrency, openingConfig, profile?.opening_balance_minor, currentMonth, rates])

  const safeToSpend = useMemo(
    () =>
      calculateSafeToSpend(
        transactions,
        budgets,
        goals,
        convertMinor(profile?.opening_balance_minor || 0, activeCurrency, activeCurrency),
        0,
        activeCurrency,
        committedExtras.totalExtra
      ),
    [transactions, budgets, goals, profile?.opening_balance_minor, activeCurrency, committedExtras.totalExtra, rates]
  )

  const health = useMemo(
    () => calculateSpendingHealth(transactions, budgets, activeCurrency, committedExtras.totalExtra),
    [transactions, budgets, activeCurrency, committedExtras.totalExtra, rates]
  )

  const opportunities = useMemo(
    () => detectSavingOpportunities(transactions, categories, activeCurrency),
    [transactions, categories, activeCurrency, rates]
  )

  const dailyChartData = useMemo(() => {
    const byDay: Record<string, { day: string; expense: number; income: number }> = {}
    const monthTx = transactions.filter((t) => t.date.startsWith(currentMonth))
    for (const tx of monthTx) {
      const day = tx.date.slice(8, 10)
      if (!byDay[day]) byDay[day] = { day: `${day}`, expense: 0, income: 0 }
      const converted = convertMinor(tx.amount_minor, tx.currency || 'TWD', activeCurrency, tx.date)
      if (tx.type === 'expense') byDay[day].expense += Math.round(converted / 100)
      else byDay[day].income += Math.round(converted / 100)
    }
    return Object.values(byDay).sort((a, b) => Number(a.day) - Number(b.day))
  }, [transactions, currentMonth, activeCurrency, rates])

  const recentTransactions = useMemo(
    () => [...transactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6),
    [transactions]
  )

  const catMap = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c])),
    [categories]
  )

  const healthBadgeColor =
    health.status === 'excellent'
      ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
      : health.status === 'good'
      ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
      : health.status === 'caution'
      ? 'bg-amber-500/10 text-amber-600 border-amber-500/20'
      : 'bg-rose-500/10 text-rose-600 border-rose-500/20'

  return (
    <div className="p-4 lg:p-6 space-y-6 pb-24 md:pb-8 max-w-7xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Money Overview
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Spend smarter, control leaks, and build your savings.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant={saveModeEnabled ? 'default' : 'outline'}
            size="sm"
            onClick={toggleSaveMode}
            className={cn(
              'rounded-full gap-2 transition-all',
              saveModeEnabled && 'bg-emerald-600 hover:bg-emerald-700 text-white'
            )}
          >
            <ShieldCheck className="h-4 w-4" />
            {saveModeEnabled ? 'Save Mode: ON' : 'Enable Save Mode'}
          </Button>
          <Link to="/save-mode">
            <Button variant="outline" size="sm" className="rounded-full">
              Save Center
            </Button>
          </Link>
        </div>
      </div>

      {/* Hero Row: Total Balance + Safe to Spend Today */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Total Balance Card */}
        <div className="lg:col-span-2 rounded-2xl border border-border bg-card p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Total Balance
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 bg-emerald-500/10 px-2.5 py-1 rounded-full">
              <TrendingUp className="h-3.5 w-3.5" />
              Live · {rateMeta.lastUpdatedDate}
            </span>
          </div>

          <div className="mt-3 text-4xl sm:text-5xl font-semibold tracking-tight text-foreground">
            {formatMoney(metrics.totalBalanceMinor, activeCurrency)}
          </div>
          {showConversion && activeCurrency === 'TWD' && (
            <p className="mt-1 text-xs text-muted-foreground">
              Approximately {formatMoney(convertMinor(metrics.totalBalanceMinor, 'TWD', 'INR'), 'INR')}
            </p>
          )}
          <p className="mt-1.5 text-xs text-muted-foreground">
            {metrics.openingMinor > 0 && (
              <>
                Opening: <span className="text-foreground font-medium">{formatMoney(metrics.openingMinor, activeCurrency)}</span>
                {' · '}
              </>
            )}
            Total funds: <span className="text-foreground font-medium">{formatMoney(metrics.totalFundsMinor, activeCurrency)}</span>
            {' · '}
            Reduction: <span className="text-rose-500 font-medium">-{formatMoney(metrics.totalExpenseMinor, activeCurrency)}</span>
          </p>

          <div className="mt-6 grid grid-cols-3 gap-4 pt-5 border-t border-border">
            <div>
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <ArrowUpRight className="h-3.5 w-3.5 text-emerald-600" />
                Income this month
              </p>
              <p className="mt-1 text-lg font-semibold text-foreground">
                {formatMoney(metrics.monthIncomeMinor, activeCurrency)}
              </p>
              {showConversion && activeCurrency === 'TWD' && (
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  ≈ {formatMoney(convertMinor(metrics.monthIncomeMinor, 'TWD', 'INR'), 'INR')}
                </p>
              )}
            </div>
            <div>
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <ArrowDownRight className="h-3.5 w-3.5 text-rose-500" />
                Expenses this month
              </p>
              <p className="mt-1 text-lg font-semibold text-foreground">
                {formatMoney(metrics.monthExpenseMinor, activeCurrency)}
              </p>
              {showConversion && activeCurrency === 'TWD' && (
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  ≈ {formatMoney(convertMinor(metrics.monthExpenseMinor, 'TWD', 'INR'), 'INR')}
                </p>
              )}
            </div>
            <div>
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <Wallet className="h-3.5 w-3.5 text-emerald-600" />
                Savings this month
              </p>
              <p
                className={cn(
                  'mt-1 text-lg font-semibold',
                  metrics.monthSavingsMinor >= 0 ? 'text-emerald-600' : 'text-rose-500'
                )}
              >
                {formatMoney(metrics.monthSavingsMinor, activeCurrency)}
              </p>
              {showConversion && activeCurrency === 'TWD' && (
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  ≈ {formatMoney(convertMinor(metrics.monthSavingsMinor, 'TWD', 'INR'), 'INR')}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Safe to Spend Today Card */}
        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Safe to Spend Today
              </span>
              <span className="text-xs text-muted-foreground">
                {safeToSpend.remainingDays}d left
              </span>
            </div>
            <div className="mt-3 text-4xl font-semibold tracking-tight text-emerald-600">
              {formatMoney(safeToSpend.dailyLimitMinor, activeCurrency)}
            </div>
            {showConversion && activeCurrency === 'TWD' && (
              <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                ≈ {formatMoney(convertMinor(safeToSpend.dailyLimitMinor, 'TWD', 'INR'), 'INR')} / day
              </p>
            )}
            <p className="mt-1 text-xs font-medium text-foreground">
              Your recommended spending limit for today
            </p>
            <p className="mt-3 text-xs text-muted-foreground leading-relaxed">
              {safeToSpend.explanation}
            </p>

            {/* Recurring & Subscriptions Budget Inclusion Checkboxes */}
            <div className="mt-3 pt-3 border-t border-border/60 space-y-1.5">
              <label className="flex items-center justify-between gap-2 text-xs cursor-pointer select-none">
                <span className="flex items-center gap-2 text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={includeRecurringInBudget}
                    onChange={(e) => setIncludeRecurringInBudget(e.target.checked)}
                    className="rounded border-border accent-emerald-600 h-3.5 w-3.5"
                  />
                  Include Recurring
                </span>
                <span className="font-medium text-foreground tabular-nums">
                  {formatMoney(committedExtras.recurringExpenseMinor, activeCurrency)}
                </span>
              </label>
              <label className="flex items-center justify-between gap-2 text-xs cursor-pointer select-none">
                <span className="flex items-center gap-2 text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={includeSubscriptionsInBudget}
                    onChange={(e) => setIncludeSubscriptionsInBudget(e.target.checked)}
                    className="rounded border-border accent-emerald-600 h-3.5 w-3.5"
                  />
                  Include Subscriptions
                </span>
                <span className="font-medium text-foreground tabular-nums">
                  {formatMoney(committedExtras.subscriptionsMinor, activeCurrency)}
                </span>
              </label>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-border flex items-center justify-between">
            <span className="text-xs text-muted-foreground">
              Available pool: {formatMoney(safeToSpend.availablePoolMinor, activeCurrency)}
            </span>
            <Link
              to="/budgets"
              className="text-xs font-medium text-emerald-600 hover:underline inline-flex items-center"
            >
              Adjust <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* Spending Health + Saving Opportunities */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Your Spending Health */}
        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
              <Activity className="h-4 w-4 text-emerald-600" />
              Your spending health
            </h2>
            <span
              className={cn(
                'text-xs font-semibold px-2.5 py-0.5 rounded-full border',
                healthBadgeColor
              )}
            >
              {health.score}/100
            </span>
          </div>

          <p className="mt-3 text-sm font-medium text-foreground">{health.headline}</p>

          <ul className="mt-4 space-y-2.5">
            {health.insights.map((line, i) => (
              <li key={i} className="text-xs text-muted-foreground flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 rounded-full bg-emerald-600 shrink-0" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Your Saving Opportunities */}
        <div className="lg:col-span-2 rounded-2xl border border-border bg-card p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-emerald-600" />
                Your Saving Opportunities
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Actionable reductions calculated from your actual transactions.
              </p>
            </div>
            <Link
              to="/save-mode"
              className="text-xs font-medium text-emerald-600 hover:underline"
            >
              Open Save Mode
            </Link>
          </div>

          {opportunities.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              Record a few expenses this month to automatically detect saving opportunities.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {opportunities.map((opp) => (
                <div
                  key={opp.id}
                  className="rounded-xl border border-border bg-background/60 p-4 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {opp.categoryName}
                      </span>
                      <span className="text-xs font-semibold text-emerald-600">
                        Save {formatMoney(opp.potentialMonthlySavingsMinor, activeCurrency)}/mo
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-foreground font-medium">{opp.reason}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {opp.suggestedReductionLabel}
                    </p>
                  </div>
                  <div className="mt-3 pt-2.5 border-t border-border/70 flex justify-end">
                    <Link to="/budgets">
                      <Button variant="ghost" size="sm" className="h-7 text-xs text-emerald-600 px-2">
                        Create saving plan
                      </Button>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Spending Chart + Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Daily Spending Chart */}
        <div className="lg:col-span-2 rounded-2xl border border-border bg-card p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-foreground">
                Monthly Cashflow
              </h2>
              <p className="text-xs text-muted-foreground">
                Daily income vs expenses for {currentMonth}
              </p>
            </div>
          </div>

          {dailyChartData.length === 0 ? (
            <div className="h-60 flex items-center justify-center text-sm text-muted-foreground border border-dashed border-border rounded-xl">
              No transactions recorded for {currentMonth} yet.
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dailyChartData}>
                  <defs>
                    <linearGradient id="smExpense" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#EF6461" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#EF6461" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="smIncome" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#16A34A" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#16A34A" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E9EBEF" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#7B8190' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#7B8190' }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="income"
                    name="Income"
                    stroke="#16A34A"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#smIncome)"
                  />
                  <Area
                    type="monotone"
                    dataKey="expense"
                    name="Expenses"
                    stroke="#EF6461"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#smExpense)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Recent Transactions */}
        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-foreground">Recent Activity</h2>
            <Link
              to="/transactions"
              className="text-xs font-medium text-emerald-600 hover:underline"
            >
              View all
            </Link>
          </div>

          {recentTransactions.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground border border-dashed border-border rounded-xl p-6 text-center">
              No transactions yet. Use the + button to add your first expense.
            </div>
          ) : (
            <div className="space-y-3">
              {recentTransactions.map((tx) => {
                const cat = tx.category_id ? catMap[tx.category_id] : undefined
                return (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between py-2 border-b border-border/60 last:border-0"
                  >
                    <div className="min-w-0 pr-3">
                      <p className="text-sm font-medium text-foreground truncate">
                        {tx.merchant || tx.description || (cat ? formatCategoryName(cat.name, profile?.currency) : 'Transaction')}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {tx.date} · {cat ? formatCategoryName(cat.name, profile?.currency) : 'General'}
                      </p>
                    </div>
                    <span
                      className={cn(
                        'text-sm font-semibold shrink-0',
                        tx.type === 'income' ? 'text-emerald-600' : 'text-foreground'
                      )}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatMoney(
                        convertMinor(tx.amount_minor, tx.currency || 'TWD', activeCurrency, tx.date),
                        activeCurrency
                      )}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
