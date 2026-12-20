import { Transaction, Budget, SavingsGoal, Category } from '@/types'
import { getDirectRate } from '@/lib/currency'
import {
  CountryCode,
  LanguageCode,
  formatMarketCurrency,
  getBaseLedgerCurrency,
  getLocalizedCategoryLabel,
  getTransactionSourceCurrency,
} from '@/lib/localization'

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

export function convertMinor(minor: number, fromCurrency: string, toCurrency: string): number {
  if (!fromCurrency || !toCurrency || fromCurrency === toCurrency) return minor
  return Math.round(minor * getDirectRate(fromCurrency, toCurrency))
}

export function formatMoney(minor: number, currency: string = 'INR'): string {
  const country: CountryCode = currency === 'TWD' ? 'TW' : 'IN'
  return formatMarketCurrency(minor, country, country === 'TW' ? 'en' : 'en')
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
  countryCode: CountryCode = 'IN',
  language: LanguageCode = 'en'
): SafeToSpendResult {
  const currency = countryCode === 'TW' ? 'TWD' : 'INR'
  const fmt = (m: number) => formatMarketCurrency(m, countryCode, language)
  const now = new Date()
  const currentMonth = getMonthPrefix(now)
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
  const remainingDays = Math.max(1, daysInMonth - now.getDate() + 1)

  const monthTx = transactions.filter((t) => t.date.startsWith(currentMonth))
  const monthlyIncomeMinor = monthTx
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + convertMinor(t.amount_minor, getTransactionSourceCurrency(t), currency), 0)
  const monthlyExpenseMinor = monthTx
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + convertMinor(t.amount_minor, getTransactionSourceCurrency(t), currency), 0)

  const totalBudgetMinor = budgets
    .filter((b) => b.start_date?.startsWith(currentMonth) || b.period === 'monthly')
    .reduce((sum, b) => sum + convertMinor(b.total_minor, getBaseLedgerCurrency(), currency), 0)

  const reservedForGoalsMinor = goals.reduce(
    (sum, g) => sum + convertMinor(g.monthly_contribution_minor || 0, getBaseLedgerCurrency(), currency),
    0
  )

  let availablePoolMinor = 0
  let explanation = ''

  if (totalBudgetMinor > 0) {
    availablePoolMinor = Math.max(0, totalBudgetMinor - monthlyExpenseMinor - customReserveMinor)
    explanation =
      countryCode === 'TW' && language === 'zh-TW'
        ? `依據本月預算 ${fmt(totalBudgetMinor)} 扣除已花費 ${fmt(monthlyExpenseMinor)}，平均分配至剩餘 ${remainingDays} 天。`
        : `Based on ${fmt(totalBudgetMinor)} monthly budget minus ${fmt(monthlyExpenseMinor)} spent, divided across ${remainingDays} days left.`
  } else {
    const basePool = monthlyIncomeMinor > 0 ? monthlyIncomeMinor : openingBalanceMinor
    availablePoolMinor = Math.max(0, basePool - monthlyExpenseMinor - reservedForGoalsMinor - customReserveMinor)
    explanation =
      countryCode === 'TW' && language === 'zh-TW'
        ? `依據可用資金 ${fmt(basePool)} 扣除已花費 ${fmt(monthlyExpenseMinor)} 與目標預留 ${fmt(reservedForGoalsMinor)}，平均分配至剩餘 ${remainingDays} 天。`
        : `Based on ${fmt(basePool)} available funds minus ${fmt(monthlyExpenseMinor)} spent and ${fmt(reservedForGoalsMinor)} goal reserves over ${remainingDays} days.`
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
  countryCode: CountryCode = 'IN',
  language: LanguageCode = 'en'
): SpendingHealthResult {
  const currency = countryCode === 'TW' ? 'TWD' : 'INR'
  const fmt = (m: number) => formatMarketCurrency(m, countryCode, language)
  const isZh = countryCode === 'TW' && language === 'zh-TW'

  const now = new Date()
  const currentMonth = getMonthPrefix(now)
  const prevMonth = getPreviousMonthPrefix(now)

  const currTx = transactions.filter((t) => t.date.startsWith(currentMonth))
  const prevTx = transactions.filter((t) => t.date.startsWith(prevMonth))

  const currIncome = currTx
    .filter((t) => t.type === 'income')
    .reduce((s, t) => s + convertMinor(t.amount_minor, getTransactionSourceCurrency(t), currency), 0)
  const currExpense = currTx
    .filter((t) => t.type === 'expense')
    .reduce((s, t) => s + convertMinor(t.amount_minor, getTransactionSourceCurrency(t), currency), 0)
  const prevExpense = prevTx
    .filter((t) => t.type === 'expense')
    .reduce((s, t) => s + convertMinor(t.amount_minor, getTransactionSourceCurrency(t), currency), 0)

  const totalBudget = budgets
    .filter((b) => b.start_date?.startsWith(currentMonth) || b.period === 'monthly')
    .reduce((s, b) => s + convertMinor(b.total_minor, getBaseLedgerCurrency(), currency), 0)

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
    insights.push(
      isZh
        ? `您已使用本月預算的 ${budgetUsedPercent}%。`
        : `You've spent ${budgetUsedPercent}% of your monthly budget.`
    )
  }
  if (monthOverMonthPercent !== null) {
    if (monthOverMonthPercent < 0) {
      insights.push(
        isZh
          ? `本月支出比上月減少 ${Math.abs(monthOverMonthPercent)}%。`
          : `Your spending is ${Math.abs(monthOverMonthPercent)}% lower than last month.`
      )
    } else if (monthOverMonthPercent > 0) {
      insights.push(
        isZh
          ? `本月支出比上月增加 ${monthOverMonthPercent}%。`
          : `Your spending is ${monthOverMonthPercent}% higher than last month.`
      )
    }
  }
  if (currIncome > currExpense) {
    insights.push(
      isZh
        ? `本月目前淨儲蓄為 ${fmt(currIncome - currExpense)}。`
        : `You have ${fmt(currIncome - currExpense)} net savings so far this month.`
    )
  }
  if (insights.length === 0) {
    insights.push(
      isZh
        ? '新增您的收入與支出，即可解鎖即時財務健康分析。'
        : 'Add your income and expenses to unlock real-time spending health insights.'
    )
  }

  let status: SpendingHealthResult['status'] = 'good'
  let headline = isZh ? '本月財務狀況保持良好。' : "You're on track this month."
  if (score >= 85) {
    status = 'excellent'
    headline = isZh ? '本月表現非常出色。' : "You're doing great this month."
  } else if (score < 50) {
    status = 'overspending'
    headline = isZh ? '支出速度高於預期目標。' : 'Spending is above your target pace.'
  } else if (score < 70) {
    status = 'caution'
    headline = isZh ? '請留意非必要支出。' : 'Watch your discretionary spending.'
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
  countryCode: CountryCode = 'IN',
  language: LanguageCode = 'en'
): SavingOpportunity[] {
  const currency = countryCode === 'TW' ? 'TWD' : 'INR'
  const fmt = (m: number) => formatMarketCurrency(m, countryCode, language)
  const isZh = countryCode === 'TW' && language === 'zh-TW'

  const now = new Date()
  const currentMonth = getMonthPrefix(now)
  const prevMonth = getPreviousMonthPrefix(now)
  const catMap = Object.fromEntries(categories.map((c) => [c.id, c]))

  const currExpenses = transactions.filter((t) => t.type === 'expense' && t.date.startsWith(currentMonth))
  const prevExpenses = transactions.filter((t) => t.type === 'expense' && t.date.startsWith(prevMonth))

  const currByCat: Record<string, { total: number; count: number }> = {}
  const prevByCat: Record<string, number> = {}

  for (const tx of currExpenses) {
    const cid = tx.category_id || 'cat-other'
    const converted = convertMinor(tx.amount_minor, getTransactionSourceCurrency(tx), currency)
    if (!currByCat[cid]) currByCat[cid] = { total: 0, count: 0 }
    currByCat[cid].total += converted
    currByCat[cid].count += 1
  }

  for (const tx of prevExpenses) {
    const cid = tx.category_id || 'cat-other'
    const converted = convertMinor(tx.amount_minor, getTransactionSourceCurrency(tx), currency)
    prevByCat[cid] = (prevByCat[cid] || 0) + converted
  }

  const opportunities: SavingOpportunity[] = []

  for (const [cid, stats] of Object.entries(currByCat)) {
    if (stats.total <= 0) continue
    const rawName = catMap[cid]?.name || cid
    const catName = getLocalizedCategoryLabel(rawName, countryCode, language)
    const prevTotal = prevByCat[cid] || 0
    const percentChange = prevTotal > 0 ? Math.round(((stats.total - prevTotal) / prevTotal) * 100) : null

    const reductionRate = stats.count >= 5 ? 0.25 : 0.15
    const potentialMonthlySavingsMinor = Math.round(stats.total * reductionRate)

    let reason = isZh
      ? `本月已在「${catName}」支出 ${fmt(stats.total)}（共 ${stats.count} 筆）。`
      : `You've spent ${fmt(stats.total)} across ${stats.count} transaction${stats.count > 1 ? 's' : ''} this month.`
    if (percentChange !== null && percentChange > 15) {
      reason = isZh
        ? `「${catName}」本月支出較上月增加 ${percentChange}%。`
        : `Your ${catName.toLowerCase()} expenses increased by ${percentChange}% compared to last month.`
    }

    opportunities.push({
      id: `opp-${cid}`,
      categoryName: catName,
      actualMinor: stats.total,
      previousMinor: prevTotal,
      percentChange,
      suggestedReductionLabel: isZh
        ? `嘗試減少 ${Math.round(reductionRate * 100)}% 的「${catName}」支出。`
        : stats.count >= 4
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
