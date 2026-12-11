import { Transaction, Budget, SavingsGoal, Category } from '@/types'
import { getDirectRate } from '@/lib/currency'

export interface SavingOpportunity {
  id: string
  categoryName: string
  actualMinor: number
  previousMinor: number
  percentChange: number | null
  suggestedReductionLabel: string
  potentialMonthlySavingsMinor: number
  reason: string
}

export interface SafeToSpendResult {
  dailyLimitMinor: number
  remainingDays: number
  availablePoolMinor: number
  monthlyIncomeMinor: number
  monthlyExpenseMinor: number
  reservedForGoalsMinor: number
  explanation: string
}

export interface SpendingHealthResult {
  score: number
  status: 'excellent' | 'good' | 'caution' | 'overspending'
  headline: string
  insights: string[]
  budgetUsedPercent: number
  monthOverMonthPercent: number | null
  savingsRatePercent: number
}

export function convertMinor(
  minor: number,
  fromCurrency: string,
  toCurrency: string,
  dateStr?: string
): number {
  if (!fromCurrency || !toCurrency || fromCurrency === toCurrency) return minor
  return Math.round(minor * getDirectRate(fromCurrency, toCurrency, dateStr))
}

export function formatMoney(minor: number, currency: string = 'TWD'): string {
  const major = Math.round(minor / 100)
  if (currency === 'TWD') {
    const formatted = new Intl.NumberFormat('zh-TW', {
      maximumFractionDigits: 0,
    }).format(major)
    return `NT$ ${formatted}`
  }
  const locale = currency === 'INR' ? 'en-IN' : 'en-US'
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: currency || 'TWD',
    maximumFractionDigits: 0,
  }).format(major)
}

export function formatINR(minor: number, currency: string = 'INR'): string {
  return formatMoney(minor, currency)
}

export function getMonthPrefix(date: Date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  return `${y}-${m}`
}

export function getPreviousMonthPrefix(date: Date = new Date()): string {
  const d = new Date(date.getFullYear(), date.getMonth() - 1, 1)
  return getMonthPrefix(d)
}

export function calculateSafeToSpend(
  transactions: Transaction[],
  budgets: Budget[],
  goals: SavingsGoal[],
  openingBalanceMinor: number = 0,
  customReserveMinor: number = 0,
  activeCurrency: string = 'TWD',
  extraCommittedMinor: number = 0
): SafeToSpendResult {
  const now = new Date()
  const currentMonth = getMonthPrefix(now)
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
  const remainingDays = Math.max(1, daysInMonth - now.getDate() + 1)

  const monthTx = transactions.filter((t) => t.date.startsWith(currentMonth))
  const monthlyIncomeMinor = monthTx
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + convertMinor(t.amount_minor, t.currency || 'TWD', activeCurrency, t.date), 0)
  const monthlyExpenseMinor =
    monthTx
      .filter((t) => t.type === 'expense')
      .reduce((sum, t) => sum + convertMinor(t.amount_minor, t.currency || 'TWD', activeCurrency, t.date), 0) +
    extraCommittedMinor

  const totalBudgetMinor = budgets
    .filter((b) => b.start_date?.startsWith(currentMonth) || b.period === 'monthly')
    .reduce((sum, b) => sum + convertMinor(b.total_minor, b.currency || activeCurrency, activeCurrency), 0)

  const reservedForGoalsMinor = goals.reduce(
    (sum, g) => sum + (g.monthly_contribution_minor || 0),
    0
  )

  // Use remaining budget if budgets are set, otherwise use net available monthly cashflow
  let availablePoolMinor = 0
  let explanation = ''

  if (totalBudgetMinor > 0) {
    availablePoolMinor = Math.max(0, totalBudgetMinor - monthlyExpenseMinor - customReserveMinor)
    explanation = `Based on ${formatMoney(totalBudgetMinor, activeCurrency)} monthly budget minus ${formatMoney(monthlyExpenseMinor, activeCurrency)} spent/committed, divided across ${remainingDays} days left.`
  } else {
    const basePool = monthlyIncomeMinor > 0 ? monthlyIncomeMinor : openingBalanceMinor
    availablePoolMinor = Math.max(0, basePool - monthlyExpenseMinor - reservedForGoalsMinor - customReserveMinor)
    explanation = `Based on ${formatMoney(basePool, activeCurrency)} available funds minus ${formatMoney(monthlyExpenseMinor, activeCurrency)} spent and ${formatMoney(reservedForGoalsMinor, activeCurrency)} goal reserves over ${remainingDays} days.`
  }

  const dailyLimitMinor = Math.round(availablePoolMinor / remainingDays)

  return {
    dailyLimitMinor,
    remainingDays,
    availablePoolMinor,
    monthlyIncomeMinor,
    monthlyExpenseMinor,
    reservedForGoalsMinor,
    explanation,
  }
}

export function calculateSpendingHealth(
  transactions: Transaction[],
  budgets: Budget[],
  activeCurrency: string = 'TWD',
  extraCommittedMinor: number = 0
): SpendingHealthResult {
  const now = new Date()
  const currentMonth = getMonthPrefix(now)
  const prevMonth = getPreviousMonthPrefix(now)

  const currTx = transactions.filter((t) => t.date.startsWith(currentMonth))
  const prevTx = transactions.filter((t) => t.date.startsWith(prevMonth))

  const currIncome = currTx
    .filter((t) => t.type === 'income')
    .reduce((s, t) => s + convertMinor(t.amount_minor, t.currency || 'TWD', activeCurrency, t.date), 0)
  const currExpense =
    currTx
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + convertMinor(t.amount_minor, t.currency || 'TWD', activeCurrency, t.date), 0) +
    extraCommittedMinor
  const prevExpense = prevTx
    .filter((t) => t.type === 'expense')
    .reduce((s, t) => s + convertMinor(t.amount_minor, t.currency || 'TWD', activeCurrency, t.date), 0)

  const totalBudget = budgets
    .filter((b) => b.start_date?.startsWith(currentMonth) || b.period === 'monthly')
    .reduce((s, b) => s + convertMinor(b.total_minor, b.currency || activeCurrency, activeCurrency), 0)

  const budgetUsedPercent = totalBudget > 0 ? Math.round((currExpense / totalBudget) * 100) : 0
  const monthOverMonthPercent =
    prevExpense > 0 ? Math.round(((currExpense - prevExpense) / prevExpense) * 100) : null
  const savingsRatePercent =
    currIncome > 0 ? Math.max(0, Math.round(((currIncome - currExpense) / currIncome) * 100)) : 0

  let score = 75
  if (currIncome > 0) {
    if (savingsRatePercent >= 30) score += 15
    else if (savingsRatePercent >= 15) score += 8
    else if (currExpense > currIncome) score -= 25
  }
  if (totalBudget > 0) {
    if (budgetUsedPercent <= 75) score += 10
    else if (budgetUsedPercent <= 95) score -= 5
    else score -= 20
  }
  if (monthOverMonthPercent !== null && monthOverMonthPercent < 0) {
    score += 5
  }
  score = Math.max(15, Math.min(98, score))

  const insights: string[] = []
  if (totalBudget > 0) {
    insights.push(`You've spent ${budgetUsedPercent}% of your monthly budget.`)
  }
  if (monthOverMonthPercent !== null) {
    if (monthOverMonthPercent < 0) {
      insights.push(`Your spending is ${Math.abs(monthOverMonthPercent)}% lower than last month.`)
    } else if (monthOverMonthPercent > 0) {
      insights.push(`Your spending is ${monthOverMonthPercent}% higher than last month.`)
    }
  }
  if (currIncome > currExpense) {
    insights.push(`You have ${formatMoney(currIncome - currExpense, activeCurrency)} net savings so far this month.`)
  }
  if (insights.length === 0) {
    insights.push('Add your income and expenses to unlock real-time spending health insights.')
  }

  let status: SpendingHealthResult['status'] = 'good'
  let headline = "You're on track this month."
  if (score >= 85) {
    status = 'excellent'
    headline = "You're doing great this month."
  } else if (score < 50) {
    status = 'overspending'
    headline = 'Spending is above your target pace.'
  } else if (score < 70) {
    status = 'caution'
    headline = 'Watch your discretionary spending.'
  }

  return {
    score,
    status,
    headline,
    insights,
    budgetUsedPercent,
    monthOverMonthPercent,
    savingsRatePercent,
  }
}

export function detectSavingOpportunities(
  transactions: Transaction[],
  categories: Category[],
  activeCurrency: string = 'TWD'
): SavingOpportunity[] {
  const now = new Date()
  const currentMonth = getMonthPrefix(now)
  const prevMonth = getPreviousMonthPrefix(now)
  const catMap = Object.fromEntries(categories.map((c) => [c.id, c]))

  const currExpenses = transactions.filter((t) => t.type === 'expense' && t.date.startsWith(currentMonth))
  const prevExpenses = transactions.filter((t) => t.type === 'expense' && t.date.startsWith(prevMonth))

  const currByCat: Record<string, { total: number; count: number }> = {}
  const prevByCat: Record<string, number> = {}

  for (const tx of currExpenses) {
    const cid = tx.category_id || 'other'
    if (!currByCat[cid]) currByCat[cid] = { total: 0, count: 0 }
    currByCat[cid].total += convertMinor(tx.amount_minor, tx.currency || 'TWD', activeCurrency, tx.date)
    currByCat[cid].count += 1
  }

  for (const tx of prevExpenses) {
    const cid = tx.category_id || 'other'
    prevByCat[cid] = (prevByCat[cid] || 0) + convertMinor(tx.amount_minor, tx.currency || 'TWD', activeCurrency, tx.date)
  }

  const opportunities: SavingOpportunity[] = []

  for (const [cid, stats] of Object.entries(currByCat)) {
    if (stats.total <= 0) continue
    const catName = catMap[cid]?.name || 'General'
    const prevTotal = prevByCat[cid] || 0
    const percentChange = prevTotal > 0 ? Math.round(((stats.total - prevTotal) / prevTotal) * 100) : null

    // Suggest a realistic 15-25% reduction on top spending categories
    const reductionRate = stats.count >= 5 ? 0.25 : 0.15
    const potentialMonthlySavingsMinor = Math.round(stats.total * reductionRate)

    let reason = `You've spent ${formatMoney(stats.total, activeCurrency)} across ${stats.count} transaction${stats.count > 1 ? 's' : ''} this month.`
    if (percentChange !== null && percentChange > 15) {
      reason = `Your ${catName.toLowerCase()} expenses increased by ${percentChange}% compared to last month.`
    }

    opportunities.push({
      id: `opp-${cid}`,
      categoryName: catName,
      actualMinor: stats.total,
      previousMinor: prevTotal,
      percentChange,
      suggestedReductionLabel:
        stats.count >= 4
          ? `Cut ${Math.max(1, Math.floor(stats.count * 0.25))} ${catName.toLowerCase()} purchases this month.`
          : `Trim ${Math.round(reductionRate * 100)}% of ${catName.toLowerCase()} spending.`,
      potentialMonthlySavingsMinor,
      reason,
    })
  }

  return opportunities
    .sort((a, b) => b.potentialMonthlySavingsMinor - a.potentialMonthlySavingsMinor)
    .slice(0, 4)
}
