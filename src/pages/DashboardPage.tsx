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
import { useTransactionStore } from '@/stores/transactionStore'
import { useBudgetStore } from '@/stores/budgetStore'
import { useGoalStore } from '@/stores/goalStore'
import { useSaveModeStore } from '@/stores/saveModeStore'
import { useWageStore } from '@/stores/wageStore'
import { useOpeningBalanceStore } from '@/stores/openingBalanceStore'
import { useLocalization } from '@/stores/countryStore'
import {
  formatMarketCurrency,
  formatMarketDate,
  getBaseLedgerCurrency,
  getLocalizedCategoryLabel,
  getTransactionSourceCurrency,
} from '@/lib/localization'
import {
  calculateSafeToSpend,
  calculateSpendingHealth,
  convertMinor,
  detectSavingOpportunities,
  getMonthPrefix,
} from '@/lib/smartMoneyEngine'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export default function DashboardPage() {
  const { user, profile } = useAuthStore()
  const { countryCode, language, currencyCode, timezone, t } = useLocalization()
  const { transactions, categories, fetchAllTransactions, fetchCategories } = useTransactionStore()
  const { budgets, fetchBudgets } = useBudgetStore()
  const { goals, fetchGoals } = useGoalStore()
  const { saveModeEnabled, toggleSaveMode } = useSaveModeStore()
  const { wages, includeInDashboard } = useWageStore()
  const { config: openingConfig } = useOpeningBalanceStore()

  const userId = user?.id || 'local-user'
  const activeCurrency = currencyCode
  const fmt = (minor: number) => formatMarketCurrency(minor, countryCode, language)

  useEffect(() => {
    fetchAllTransactions(userId)
    fetchCategories(userId)
    fetchBudgets(userId)
    fetchGoals(userId)
  }, [userId, fetchAllTransactions, fetchCategories, fetchBudgets, fetchGoals])

  const currentMonth = getMonthPrefix()

  const metrics = useMemo(() => {
    const opening =
      openingConfig.amount_minor > 0
        ? convertMinor(openingConfig.amount_minor, openingConfig.currency, activeCurrency)
        : convertMinor(profile?.opening_balance_minor || 0, getBaseLedgerCurrency(), activeCurrency)
    const sinceDate = openingConfig.amount_minor > 0 ? openingConfig.date : ''
    const eligibleTx = sinceDate ? transactions.filter((t) => t.date >= sinceDate) : transactions
    const totalIncome = eligibleTx
      .filter((t) => t.type === 'income')
      .reduce((s, t) => s + convertMinor(t.amount_minor, getTransactionSourceCurrency(t), activeCurrency), 0)
    const totalWageIncome = includeInDashboard
      ? wages
          .filter((w) => w.status !== 'pending' && (!sinceDate || w.work_date >= sinceDate))
          .reduce((s, w) => s + convertMinor(w.amount_minor, getTransactionSourceCurrency(w), activeCurrency), 0)
      : 0
    const totalExpense = eligibleTx
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + convertMinor(t.amount_minor, getTransactionSourceCurrency(t), activeCurrency), 0)
    const totalBudgetMinor = budgets
      .filter((b) => b.start_date?.startsWith(currentMonth) || b.period === 'monthly')
      .reduce((s, b) => s + convertMinor(b.total_minor, getBaseLedgerCurrency(), activeCurrency), 0)
    const totalFundsMinor =
      opening + totalIncome + totalWageIncome > 0
        ? opening + totalIncome + totalWageIncome
        : totalBudgetMinor
    const totalBalanceMinor = totalFundsMinor - totalExpense

    const monthTx = transactions.filter((t) => t.date.startsWith(currentMonth))
    const monthWageIncome = includeInDashboard
      ? wages
          .filter((w) => w.status !== 'pending' && w.work_date.startsWith(currentMonth))
          .reduce((s, w) => s + convertMinor(w.amount_minor, getTransactionSourceCurrency(w), activeCurrency), 0)
      : 0
    const monthIncomeMinor =
      monthTx
        .filter((t) => t.type === 'income')
        .reduce((s, t) => s + convertMinor(t.amount_minor, getTransactionSourceCurrency(t), activeCurrency), 0) +
      monthWageIncome
    const monthExpenseMinor = monthTx
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + convertMinor(t.amount_minor, getTransactionSourceCurrency(t), activeCurrency), 0)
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
  }, [transactions, budgets, wages, includeInDashboard, activeCurrency, openingConfig, profile?.opening_balance_minor, currentMonth])

  const safeToSpend = useMemo(
    () =>
      calculateSafeToSpend(
        transactions,
        budgets,
        goals,
        profile?.opening_balance_minor || 0,
        0,
        countryCode,
        language
      ),
    [transactions, budgets, goals, profile?.opening_balance_minor, countryCode, language]
  )

  const health = useMemo(
    () => calculateSpendingHealth(transactions, budgets, countryCode, language),
    [transactions, budgets, countryCode, language]
  )

  const opportunities = useMemo(
    () => detectSavingOpportunities(transactions, categories, countryCode, language),
    [transactions, categories, countryCode, language]
  )

  const dailyChartData = useMemo(() => {
    const byDay: Record<string, { day: string; expense: number; income: number }> = {}
    const monthTx = transactions.filter((t) => t.date.startsWith(currentMonth))
    for (const tx of monthTx) {
      const day = tx.date.slice(8, 10)
      if (!byDay[day]) byDay[day] = { day: `${day}`, expense: 0, income: 0 }
      const convertedMajor = Math.round(
        convertMinor(tx.amount_minor, getTransactionSourceCurrency(tx), activeCurrency) / 100
      )
      if (tx.type === 'expense') byDay[day].expense += convertedMajor
      else byDay[day].income += convertedMajor
    }
    return Object.values(byDay).sort((a, b) => Number(a.day) - Number(b.day))
  }, [transactions, currentMonth, activeCurrency])

  const recentTransactions = useMemo(
    () => [...transactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6),
    [transactions]
  )

  const catMap = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c])),
    [categories]
  )

  const healthBadgeColor =
    health.status === 'overspending'
      ? 'bg-red-950/60 text-red-400 border-red-800/40'
      : 'bg-white/[0.06] text-zinc-200 border-white/15'

  const formattedToday = useMemo(() => {
    try {
      return new Intl.DateTimeFormat(countryCode === 'TW' ? (language === 'zh-TW' ? 'zh-TW' : 'en-TW') : 'en-IN', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: timezone,
      }).format(new Date())
    } catch {
      return new Date().toDateString()
    }
  }, [countryCode, language, timezone])

  return (
    <div className="w-full p-4 sm:p-5 lg:p-6 space-y-5 sm:space-y-6 pb-24 md:pb-8 max-w-7xl mx-auto">
      {/* Editorial Black Label Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-zinc-500">
            {t.dashboard.eyebrow}
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground mt-1">
            {t.dashboard.title}
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            {t.dashboard.subtitle} · {formattedToday}
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }))}
            className="rounded-full gap-2 border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-xs"
          >
            <Sparkles className="h-3.5 w-3.5 text-zinc-300" />
            {t.dashboard.quickEntry}
            <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] rounded bg-white/10 text-muted-foreground">
              Ctrl+K
            </kbd>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={toggleSaveMode}
            className={cn(
              'rounded-full gap-2 transition-all',
              saveModeEnabled && 'bg-white text-black border-white hover:bg-zinc-200'
            )}
          >
            <ShieldCheck className="h-4 w-4" />
            {saveModeEnabled ? t.dashboard.saveModeOn : t.dashboard.enableSaveMode}
          </Button>
          <Link to="/save-mode">
            <Button variant="outline" size="sm" className="rounded-full">
              {t.dashboard.saveCenter}
            </Button>
          </Link>
        </div>
      </div>

      {/* Hero Row: Total Balance + Safe to Spend Today */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Total Balance Card */}
        <div className="lg:col-span-2 rounded-2xl border border-border bg-card p-6 sm:p-7 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              {t.dashboard.totalBalance}
            </span>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-300 bg-white/[0.06] border border-white/10 px-2.5 py-1 rounded-full">
              <TrendingUp className="h-3.5 w-3.5" />
              {t.dashboard.liveLedger}
            </span>
          </div>

          <div className="mt-4 text-4xl sm:text-5xl font-semibold tracking-tight text-foreground tabular-nums">
            {fmt(metrics.totalBalanceMinor)}
          </div>
          <p className="mt-2 text-xs text-muted-foreground tabular-nums">
            {metrics.openingMinor > 0 && (
              <>
                {t.dashboard.opening}: <span className="text-foreground font-medium">{fmt(metrics.openingMinor)}</span>
                {' · '}
              </>
            )}
            {t.dashboard.totalFunds}: <span className="text-foreground font-medium">{fmt(metrics.totalFundsMinor)}</span>
            {' · '}
            {t.dashboard.reduction}: <span className="text-red-400 font-medium">-{fmt(metrics.totalExpenseMinor)}</span>
          </p>

          <div className="mt-6 grid grid-cols-1 min-[420px]:grid-cols-3 gap-3 sm:gap-4 pt-5 border-t border-white/[0.08]">
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground flex items-center gap-1 truncate">
                <ArrowUpRight className="h-3.5 w-3.5 text-zinc-300 shrink-0" />
                <span className="truncate">{t.dashboard.incomeThisMonth}</span>
              </p>
              <p className="mt-1 text-base sm:text-lg font-semibold text-foreground tabular-nums truncate">
                {fmt(metrics.monthIncomeMinor)}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground flex items-center gap-1 truncate">
                <ArrowDownRight className="h-3.5 w-3.5 text-red-400 shrink-0" />
                <span className="truncate">{t.dashboard.expensesThisMonth}</span>
              </p>
              <p className="mt-1 text-base sm:text-lg font-semibold text-foreground tabular-nums truncate">
                {fmt(metrics.monthExpenseMinor)}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground flex items-center gap-1 truncate">
                <Wallet className="h-3.5 w-3.5 text-zinc-300 shrink-0" />
                <span className="truncate">{t.dashboard.savingsThisMonth}</span>
              </p>
              <p
                className={cn(
                  'mt-1 text-base sm:text-lg font-semibold tabular-nums truncate',
                  metrics.monthSavingsMinor >= 0 ? 'text-zinc-100' : 'text-red-400'
                )}
              >
                {fmt(metrics.monthSavingsMinor)}
              </p>
            </div>
          </div>
        </div>

        {/* Safe to Spend Today Card */}
        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                {t.dashboard.safeToSpend}
              </span>
              <span className="text-xs text-muted-foreground tabular-nums">
                {safeToSpend.remainingDays}{t.dashboard.daysLeft}
              </span>
            </div>
            <div className="mt-4 text-4xl font-semibold tracking-tight text-foreground tabular-nums">
              {fmt(safeToSpend.dailyLimitMinor)}
            </div>
            <p className="mt-1.5 text-xs font-medium text-zinc-300">
              {t.dashboard.recommendedLimit}
            </p>
            <p className="mt-3 text-xs text-muted-foreground leading-relaxed">
              {safeToSpend.explanation}
            </p>
          </div>

          <div className="mt-5 pt-4 border-t border-white/[0.08] flex items-center justify-between">
            <span className="text-xs text-muted-foreground tabular-nums">
              {t.dashboard.availablePool}: {fmt(safeToSpend.availablePoolMinor)}
            </span>
            <Link
              to="/budgets"
              className="text-xs font-medium text-zinc-200 hover:text-white inline-flex items-center"
            >
              {t.dashboard.adjust} <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* Spending Health + Saving Opportunities */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
              <Activity className="h-4 w-4 text-zinc-300" />
              {t.dashboard.spendingHealth}
            </h2>
            <span
              className={cn(
                'text-xs font-semibold px-2.5 py-0.5 rounded-full border tabular-nums',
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
                <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-zinc-400 shrink-0" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="lg:col-span-2 rounded-2xl border border-border bg-card p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-zinc-300" />
                {t.dashboard.savingOpportunities}
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                {t.dashboard.savingOpportunitiesSub}
              </p>
            </div>
            <Link
              to="/save-mode"
              className="text-xs font-medium text-zinc-300 hover:text-white"
            >
              {t.dashboard.openSaveMode}
            </Link>
          </div>

          {opportunities.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/10 p-6 text-center text-sm text-muted-foreground">
              {t.dashboard.noOpportunitiesYet}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {opportunities.map((opp) => (
                <div
                  key={opp.id}
                  className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground truncate">
                        {opp.categoryName}
                      </span>
                      <span className="text-xs font-semibold text-zinc-200 shrink-0 tabular-nums">
                        {fmt(opp.potentialMonthlySavingsMinor)}/mo
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-foreground font-medium">{opp.reason}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {opp.suggestedReductionLabel}
                    </p>
                  </div>
                  <div className="mt-3 pt-2.5 border-t border-white/[0.06] flex justify-end">
                    <Link to="/budgets">
                      <Button variant="ghost" size="sm" className="h-7 text-xs text-zinc-300 hover:text-white px-2">
                        {t.dashboard.createSavingPlan}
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
        <div className="lg:col-span-2 rounded-2xl border border-border bg-card p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-foreground">
                {t.dashboard.monthlyCashflow}
              </h2>
              <p className="text-xs text-muted-foreground">
                {t.dashboard.dailyCashflowSub} {currentMonth}
              </p>
            </div>
          </div>

          {dailyChartData.length === 0 ? (
            <div className="h-60 flex items-center justify-center text-sm text-muted-foreground border border-dashed border-white/10 rounded-xl">
              {t.dashboard.noTransactionsYet}
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dailyChartData}>
                  <defs>
                    <linearGradient id="smExpense" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#991B1B" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#991B1B" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="smIncome" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#E4E4E7" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#E4E4E7" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#A1A1AA' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#A1A1AA' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0d1017',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '10px',
                      color: '#f4f4f5',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="income"
                    name={t.dashboard.income}
                    stroke="#E4E4E7"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#smIncome)"
                  />
                  <Area
                    type="monotone"
                    dataKey="expense"
                    name={t.dashboard.expenses}
                    stroke="#DC2626"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#smExpense)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-foreground">{t.dashboard.recentActivity}</h2>
            <Link
              to="/transactions"
              className="text-xs font-medium text-zinc-300 hover:text-white"
            >
              {t.dashboard.viewAll}
            </Link>
          </div>

          {recentTransactions.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground border border-dashed border-white/10 rounded-xl p-6 text-center">
              {t.dashboard.noTransactionsYet}
            </div>
          ) : (
            <div className="space-y-3">
              {recentTransactions.map((tx) => {
                const rawCat = tx.category_id ? catMap[tx.category_id] : tx.category
                const catName = getLocalizedCategoryLabel(
                  rawCat?.id || tx.category_id || rawCat?.name,
                  countryCode,
                  language
                )
                const convertedMinor = convertMinor(
                  tx.amount_minor,
                  getTransactionSourceCurrency(tx),
                  activeCurrency
                )
                return (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between py-2 border-b border-white/[0.06] last:border-0"
                  >
                    <div className="min-w-0 pr-3">
                      <p className="text-sm font-medium text-foreground truncate">
                        {tx.merchant || tx.description || catName}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatMarketDate(tx.date, countryCode, language)} · {catName}
                      </p>
                    </div>
                    <span
                      className={cn(
                        'text-sm font-semibold shrink-0 tabular-nums',
                        tx.type === 'income' ? 'text-zinc-100' : 'text-red-400'
                      )}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {fmt(convertedMinor)}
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
