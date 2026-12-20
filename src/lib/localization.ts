/**
 * SpendWise AI — BLACK LABEL
 * Single authoritative source of truth for Country, Currency, Locale,
 * Timezone, Language, Category Dictionaries, and Regional Formatting.
 */

export type CountryCode = 'IN' | 'TW'
export type LanguageCode = 'en' | 'zh-TW'

export interface CountryConfig {
  countryCode: CountryCode
  countryName: string
  nativeName: string
  flag: string
  currencyCode: 'INR' | 'TWD'
  currencySymbol: '₹' | 'NT$'
  currencyName: string
  defaultLanguage: LanguageCode
  supportedLanguages: LanguageCode[]
  timezone: string
  dateFormat: string
  getLocale: (lang: LanguageCode) => string
}

export const COUNTRY_CONFIGS: Record<CountryCode, CountryConfig> = {
  IN: {
    countryCode: 'IN',
    countryName: 'India',
    nativeName: 'India',
    flag: '🇮🇳',
    currencyCode: 'INR',
    currencySymbol: '₹',
    currencyName: 'Indian Rupee',
    defaultLanguage: 'en',
    supportedLanguages: ['en'],
    timezone: 'Asia/Kolkata',
    dateFormat: 'dd MMM yyyy',
    getLocale: () => 'en-IN',
  },
  TW: {
    countryCode: 'TW',
    countryName: 'Taiwan',
    nativeName: '台灣',
    flag: '🇹🇼',
    currencyCode: 'TWD',
    currencySymbol: 'NT$',
    currencyName: 'New Taiwan Dollar',
    defaultLanguage: 'en',
    supportedLanguages: ['en', 'zh-TW'],
    timezone: 'Asia/Taipei',
    dateFormat: 'yyyy/MM/dd',
    getLocale: (lang) => (lang === 'zh-TW' ? 'zh-TW' : 'en-TW'),
  },
}

export function normalizeCountryCode(value?: string | null, currency?: string | null): CountryCode {
  if (value === 'TW' || value === 'IN') return value
  if (currency === 'TWD') return 'TW'
  return 'IN'
}

export function normalizeLanguageCode(country: CountryCode, language?: string | null): LanguageCode {
  if (country === 'IN') return 'en'
  return language === 'zh-TW' ? 'zh-TW' : 'en'
}

export function getCountryConfig(country: CountryCode): CountryConfig {
  return COUNTRY_CONFIGS[country] || COUNTRY_CONFIGS.IN
}

export function isIndiaMode(country: CountryCode): boolean {
  return country === 'IN'
}

export function isTaiwanMode(country: CountryCode): boolean {
  return country === 'TW'
}

// ============================================================
// CATEGORY DICTIONARIES (Strictly separated IN vs TW)
// ============================================================

export interface LocalizedCategoryEntry {
  id: string
  icon: string
  color: string
  type: 'expense' | 'income'
  labels: {
    IN: { en: string }
    TW: { en: string; 'zh-TW': string }
  }
}

export const CATEGORY_DICTIONARY: LocalizedCategoryEntry[] = [
  {
    id: 'cat-food',
    icon: 'Utensils',
    color: '#a1a1aa',
    type: 'expense',
    labels: {
      IN: { en: 'Food & Dining' },
      TW: { en: 'Food & Dining', 'zh-TW': '餐飲美食' },
    },
  },
  {
    id: 'cat-groceries',
    icon: 'ShoppingBag',
    color: '#d4d4d8',
    type: 'expense',
    labels: {
      IN: { en: 'Groceries' },
      TW: { en: 'Groceries', 'zh-TW': '超市採買' },
    },
  },
  {
    id: 'cat-housing',
    icon: 'Home',
    color: '#71717a',
    type: 'expense',
    labels: {
      IN: { en: 'Housing & Rent' },
      TW: { en: 'Housing & Rent', 'zh-TW': '房租住宿' },
    },
  },
  {
    id: 'cat-transport',
    icon: 'Car',
    color: '#52525b',
    type: 'expense',
    labels: {
      IN: { en: 'Transportation' },
      TW: { en: 'Transit & TPASS', 'zh-TW': '交通通勤' },
    },
  },
  {
    id: 'cat-healthcare',
    icon: 'Heart',
    color: '#e4e4e7',
    type: 'expense',
    labels: {
      IN: { en: 'Healthcare' },
      TW: { en: 'Healthcare & NHI', 'zh-TW': '醫療健保' },
    },
  },
  {
    id: 'cat-entertainment',
    icon: 'ShoppingBag',
    color: '#9ca3af',
    type: 'expense',
    labels: {
      IN: { en: 'Shopping' },
      TW: { en: 'Shopping & Leisure', 'zh-TW': '購物與休閒' },
    },
  },
  {
    id: 'cat-education',
    icon: 'BookOpen',
    color: '#a1a1aa',
    type: 'expense',
    labels: {
      IN: { en: 'Education' },
      TW: { en: 'Education', 'zh-TW': '教育學習' },
    },
  },
  {
    id: 'cat-leisure',
    icon: 'Film',
    color: '#71717a',
    type: 'expense',
    labels: {
      IN: { en: 'Entertainment' },
      TW: { en: 'Entertainment', 'zh-TW': '娛樂消遣' },
    },
  },
  {
    id: 'cat-utilities',
    icon: 'Zap',
    color: '#64748b',
    type: 'expense',
    labels: {
      IN: { en: 'Utilities' },
      TW: { en: 'Utilities & Telecom', 'zh-TW': '水電瓦斯與電信' },
    },
  },
  {
    id: 'cat-travel',
    icon: 'Plane',
    color: '#94a3b8',
    type: 'expense',
    labels: {
      IN: { en: 'Travel' },
      TW: { en: 'Travel', 'zh-TW': '旅遊交通' },
    },
  },
  {
    id: 'cat-personal',
    icon: 'Sparkles',
    color: '#d4d4d8',
    type: 'expense',
    labels: {
      IN: { en: 'Personal Care' },
      TW: { en: 'Personal Care', 'zh-TW': '個人護理' },
    },
  },
  {
    id: 'cat-insurance',
    icon: 'Shield',
    color: '#71717a',
    type: 'expense',
    labels: {
      IN: { en: 'Insurance' },
      TW: { en: 'Insurance', 'zh-TW': '保險規劃' },
    },
  },
  {
    id: 'cat-investments',
    icon: 'TrendingUp',
    color: '#e4e4e7',
    type: 'expense',
    labels: {
      IN: { en: 'Investments' },
      TW: { en: 'Investments', 'zh-TW': '投資理財' },
    },
  },
  {
    id: 'cat-remit',
    icon: 'RepeatIcon',
    color: '#52525b',
    type: 'expense',
    labels: {
      IN: { en: 'Family Transfer' },
      TW: { en: 'Remittance', 'zh-TW': '跨境匯款' },
    },
  },
  {
    id: 'cat-other',
    icon: 'MoreHorizontal',
    color: '#52525b',
    type: 'expense',
    labels: {
      IN: { en: 'Other' },
      TW: { en: 'Other', 'zh-TW': '其他支出' },
    },
  },
  {
    id: 'cat-salary',
    icon: 'TrendingUp',
    color: '#f4f4f5',
    type: 'income',
    labels: {
      IN: { en: 'Salary & Income' },
      TW: { en: 'Salary & Income', 'zh-TW': '薪資收入' },
    },
  },
]

// Aliases for legacy / short IDs stored in Supabase or CSV/UPI imports
const CATEGORY_ID_ALIASES: Record<string, string> = {
  food: 'cat-food',
  groceries: 'cat-groceries',
  housing: 'cat-housing',
  rent: 'cat-housing',
  transport: 'cat-transport',
  transportation: 'cat-transport',
  healthcare: 'cat-healthcare',
  health: 'cat-healthcare',
  shopping: 'cat-entertainment',
  entertainment: 'cat-leisure',
  education: 'cat-education',
  utilities: 'cat-utilities',
  bills: 'cat-utilities',
  travel: 'cat-travel',
  personal: 'cat-personal',
  insurance: 'cat-insurance',
  investments: 'cat-investments',
  other: 'cat-other',
  salary: 'cat-salary',
  income: 'cat-salary',
  remit: 'cat-remit',
}

/** Remove parenthetical Chinese annotations and CJK chars when in India mode */
export function stripTaiwanAnnotations(text: string): string {
  if (!text) return ''
  return text
    .replace(/\s*\([^)]*[\u4e00-\u9fff][^)]*\)/g, '')
    .replace(/[\u4e00-\u9fff]+/g, '')
    .replace(/\bTPASS\b/gi, 'Transit')
    .replace(/\bNHI\b/gi, '')
    .replace(/\s*&\s*$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

/** Resolve any category id/raw name into a strictly localized label */
export function getLocalizedCategoryLabel(
  categoryIdOrName: string | null | undefined,
  country: CountryCode,
  language: LanguageCode = 'en'
): string {
  if (!categoryIdOrName) {
    return country === 'TW' && language === 'zh-TW' ? '其他' : 'Other'
  }
  const normalizedKey = categoryIdOrName.toLowerCase().trim()
  const canonicalId = CATEGORY_ID_ALIASES[normalizedKey] || normalizedKey

  const entry =
    CATEGORY_DICTIONARY.find((c) => c.id === canonicalId) ||
    CATEGORY_DICTIONARY.find(
      (c) =>
        normalizedKey.includes(c.id.replace('cat-', '')) ||
        c.labels.IN.en.toLowerCase() === normalizedKey ||
        c.labels.TW.en.toLowerCase() === normalizedKey ||
        c.labels.TW['zh-TW'] === categoryIdOrName
    )

  if (entry) {
    if (country === 'IN') return entry.labels.IN.en
    return language === 'zh-TW' ? entry.labels.TW['zh-TW'] : entry.labels.TW.en
  }

  // Fallback for custom user-created categories
  if (country === 'IN') {
    const cleaned = stripTaiwanAnnotations(categoryIdOrName)
    return cleaned || 'Other'
  }
  return categoryIdOrName
}

// ============================================================
// REGIONAL CURRENCY & DATE FORMATTING
// ============================================================

export function formatMarketCurrency(
  minor: number,
  country: CountryCode,
  language: LanguageCode = 'en',
  options: { maximumFractionDigits?: number; minimumFractionDigits?: number; compact?: boolean } = {}
): string {
  const cfg = getCountryConfig(country)
  const decimal = minor / 100

  if (options.compact) {
    const neg = decimal < 0 ? '-' : ''
    const abs = Math.abs(decimal)
    if (country === 'IN') {
      if (abs >= 10000000) return `${neg}₹${(abs / 10000000).toFixed(1)}Cr`
      if (abs >= 100000) return `${neg}₹${(abs / 100000).toFixed(1)}L`
      if (abs >= 1000) return `${neg}₹${(abs / 1000).toFixed(1)}K`
      return `${neg}₹${Math.round(abs)}`
    }
    if (abs >= 1000000) return `${neg}NT$${(abs / 1000000).toFixed(1)}M`
    if (abs >= 1000) return `${neg}NT$${(abs / 1000).toFixed(1)}K`
    return `${neg}NT$${Math.round(abs)}`
  }

  if (country === 'TW') {
    const neg = decimal < 0 ? '-' : ''
    const absFormatted = new Intl.NumberFormat(cfg.getLocale(language), {
      minimumFractionDigits: options.minimumFractionDigits ?? 0,
      maximumFractionDigits: options.maximumFractionDigits ?? 0,
    }).format(Math.round(Math.abs(decimal)))
    return `${neg}NT$${absFormatted}`
  }

  // India: Indian numbering system (₹1,25,000)
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: options.minimumFractionDigits ?? 0,
    maximumFractionDigits: options.maximumFractionDigits ?? 0,
  }).format(decimal)
}

/**
 * Accounts whose legacy transactions (without a `currency` column, or recorded
 * on/before 2026-12-20 while the app defaulted to INR) were actually entered in TWD.
 * Strictly scoped — does NOT affect any other account.
 */
const TAIWAN_LEGACY_BASE_EMAILS = new Set(['rahulx0237@gmail.com'])
const TAIWAN_LEGACY_CUTOFF_DATE = '2026-12-20'

let _activeUserEmail: string | null = null

export function setActiveUserEmailForCurrency(email?: string | null): void {
  _activeUserEmail = email ? email.trim().toLowerCase() : null
}

export function isTaiwanLegacyAccount(email?: string | null): boolean {
  const e = (email ?? _activeUserEmail ?? '').trim().toLowerCase()
  return Boolean(e) && TAIWAN_LEGACY_BASE_EMAILS.has(e)
}

export function getBaseLedgerCurrency(): 'INR' | 'TWD' {
  return isTaiwanLegacyAccount() ? 'TWD' : 'INR'
}

/**
 * Determine the TRUE original currency of a stored transaction/record.
 * - For rahulx0237@gmail.com ONLY: legacy rows without a currency column (or
 *   existing rows dated on/before 2026-12-20 mistakenly stamped INR) are TWD.
 * - For every other account: uses stored currency, falling back to 'INR'.
 */
export function getTransactionSourceCurrency(
  record?: { currency?: string | null; date?: string | null; work_date?: string | null } | null,
  defaultBaseCurrency?: 'INR' | 'TWD'
): string {
  const c = record?.currency?.trim().toUpperCase()
  const recordDate = (record?.date || record?.work_date || '').slice(0, 10)

  if (isTaiwanLegacyAccount()) {
    if (!c) return 'TWD'
    if (c === 'INR' && (!recordDate || recordDate <= TAIWAN_LEGACY_CUTOFF_DATE)) {
      return 'TWD'
    }
    return c.length === 3 ? c : 'TWD'
  }

  if (c && c.length === 3) return c
  return defaultBaseCurrency || 'INR'
}

export function formatMarketDate(
  dateStr: string,
  country: CountryCode,
  language: LanguageCode = 'en'
): string {
  try {
    const d = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T00:00:00`)
    if (Number.isNaN(d.getTime())) return dateStr
    const cfg = getCountryConfig(country)
    if (country === 'IN') {
      return new Intl.DateTimeFormat('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        timeZone: cfg.timezone,
      }).format(d)
    }
    return new Intl.DateTimeFormat(cfg.getLocale(language), {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      timeZone: cfg.timezone,
    }).format(d)
  } catch {
    return dateStr
  }
}

/** Payment method labels localized strictly per market */
export function getLocalizedPaymentMethodLabel(
  method: string | undefined,
  country: CountryCode,
  language: LanguageCode = 'en'
): string {
  const m = (method || 'cash').toLowerCase()
  if (country === 'IN') {
    const map: Record<string, string> = {
      cash: 'Cash',
      upi: 'UPI',
      credit_card: 'Credit Card',
      debit_card: 'Debit Card',
      bank_transfer: 'Bank Transfer',
      netbanking: 'Net Banking',
      wallet: 'Wallet',
      other: 'Other',
      // Map legacy Taiwan-specific payment codes cleanly to neutral labels in India mode
      easycard: 'Card',
      line_pay: 'Digital Wallet',
      px_pay: 'Digital Wallet',
      jko_pay: 'Digital Wallet',
    }
    return map[m] || m.replace(/_/g, ' ')
  }

  if (language === 'zh-TW') {
    const map: Record<string, string> = {
      cash: '現金',
      easycard: '悠遊卡 EasyCard',
      line_pay: 'LINE Pay',
      px_pay: '全支付 PX Pay',
      jko_pay: '街口支付',
      credit_card: '信用卡',
      debit_card: '金融卡',
      bank_transfer: 'ATM 轉帳',
      upi: '轉帳',
      other: '其他',
    }
    return map[m] || m.replace(/_/g, ' ')
  }

  const mapEn: Record<string, string> = {
    cash: 'Cash',
    easycard: 'EasyCard',
    line_pay: 'LINE Pay',
    px_pay: 'PX Pay',
    jko_pay: 'JKOPay',
    credit_card: 'Credit Card',
    debit_card: 'Debit Card',
    bank_transfer: 'ATM Transfer',
    other: 'Other',
  }
  return mapEn[m] || m.replace(/_/g, ' ')
}

// ============================================================
// UI COPY DICTIONARY (Core Navigation & Dashboard)
// ============================================================

export interface LocalizedStrings {
  dashboard: {
    eyebrow: string
    title: string
    subtitle: string
    totalBalance: string
    opening: string
    totalFunds: string
    reduction: string
    incomeThisMonth: string
    expensesThisMonth: string
    savingsThisMonth: string
    safeToSpend: string
    recommendedLimit: string
    daysLeft: string
    availablePool: string
    adjust: string
    spendingHealth: string
    savingOpportunities: string
    savingOpportunitiesSub: string
    openSaveMode: string
    createSavingPlan: string
    monthlyCashflow: string
    dailyCashflowSub: string
    recentActivity: string
    viewAll: string
    noTransactionsYet: string
    noOpportunitiesYet: string
    liveLedger: string
    income: string
    expenses: string
    quickEntry: string
    enableSaveMode: string
    saveModeOn: string
    saveCenter: string
    approxPrefix: string
  }
  nav: {
    groups: {
      main: string
      moneyManagement: string
      analytics: string
      tools: string
    }
    dashboard: string
    transactions: string
    budgets: string
    goals: string
    saveMode: string
    partTime: string
    recurring: string
    subscriptions: string
    calendar: string
    reports: string
    coach: string
    taiwanLottery: string
    settings: string
    lightMode: string
    darkMode: string
    signOut: string
  }
  common: {
    add: string
    save: string
    cancel: string
    delete: string
    edit: string
    country: string
    language: string
    currency: string
  }
}

const EN_STRINGS: LocalizedStrings = {
  dashboard: {
    eyebrow: 'YOUR FINANCIAL WORLD.',
    title: 'Your Money Overview',
    subtitle: 'Manage your money smarter.',
    totalBalance: 'Total Balance',
    opening: 'Opening',
    totalFunds: 'Total funds',
    reduction: 'Reduction',
    incomeThisMonth: 'Income this month',
    expensesThisMonth: 'Expenses this month',
    savingsThisMonth: 'Savings this month',
    safeToSpend: 'Safe to Spend Today',
    recommendedLimit: 'Your recommended spending limit for today',
    daysLeft: 'd left',
    availablePool: 'Available pool',
    adjust: 'Adjust',
    spendingHealth: 'Your spending health',
    savingOpportunities: 'Your Saving Opportunities',
    savingOpportunitiesSub: 'Actionable reductions calculated from your actual transactions.',
    openSaveMode: 'Open Save Mode',
    createSavingPlan: 'Create saving plan',
    monthlyCashflow: 'Monthly Cashflow',
    dailyCashflowSub: 'Daily income vs expenses for',
    recentActivity: 'Recent Activity',
    viewAll: 'View all',
    noTransactionsYet: 'No transactions yet. Use the + button to add your first expense.',
    noOpportunitiesYet: 'Record a few expenses this month to automatically detect saving opportunities.',
    liveLedger: 'Live Ledger',
    income: 'Income',
    expenses: 'Expenses',
    quickEntry: 'Quick Entry',
    enableSaveMode: 'Enable Save Mode',
    saveModeOn: 'Save Mode: ON',
    saveCenter: 'Save Center',
    approxPrefix: 'Approximately',
  },
  nav: {
    groups: {
      main: 'MAIN',
      moneyManagement: 'MONEY MANAGEMENT',
      analytics: 'ANALYTICS',
      tools: 'TOOLS',
    },
    dashboard: 'Dashboard',
    transactions: 'Transactions',
    budgets: 'Budgets',
    goals: 'Savings Goals',
    saveMode: 'Save Mode',
    partTime: 'Part-Time Income',
    recurring: 'Recurring',
    subscriptions: 'Subscriptions',
    calendar: 'Calendar',
    reports: 'Reports & Insights',
    coach: 'Financial Coach',
    taiwanLottery: 'Receipt Lottery',
    settings: 'Settings',
    lightMode: 'Light mode',
    darkMode: 'Dark mode',
    signOut: 'Sign out',
  },
  common: {
    add: 'Add',
    save: 'Save',
    cancel: 'Cancel',
    delete: 'Delete',
    edit: 'Edit',
    country: 'Country',
    language: 'Language',
    currency: 'Currency',
  },
}

const ZH_TW_STRINGS: LocalizedStrings = {
  dashboard: {
    eyebrow: '您的財務世界。',
    title: '財務總覽',
    subtitle: '更聰明地管理您的資產與日常支出。',
    totalBalance: '總餘額',
    opening: '期初餘額',
    totalFunds: '總資金',
    reduction: '總支出',
    incomeThisMonth: '本月收入',
    expensesThisMonth: '本月支出',
    savingsThisMonth: '本月儲蓄',
    safeToSpend: '今日安全花費額度',
    recommendedLimit: '建議的今日花費上限',
    daysLeft: '天剩餘',
    availablePool: '可用額度',
    adjust: '調整',
    spendingHealth: '消費健康度',
    savingOpportunities: '節省機會分析',
    savingOpportunitiesSub: '根據您的實際交易紀錄計算的可行節流建議。',
    openSaveMode: '開啟省錢模式',
    createSavingPlan: '建立省錢計畫',
    monthlyCashflow: '每月現金流',
    dailyCashflowSub: '每日收入與支出趨勢：',
    recentActivity: '近期交易',
    viewAll: '查看全部',
    noTransactionsYet: '尚無交易紀錄。點擊 + 按鈕新增您的第一筆紀錄。',
    noOpportunitiesYet: '紀錄幾筆本月支出後，系統將自動分析節省機會。',
    liveLedger: '即時帳本',
    income: '收入',
    expenses: '支出',
    quickEntry: '快速記帳',
    enableSaveMode: '開啟省錢模式',
    saveModeOn: '省錢模式：開啟',
    saveCenter: '省錢中心',
    approxPrefix: '約',
  },
  nav: {
    groups: {
      main: '主要功能',
      moneyManagement: '資金管理',
      analytics: '數據分析',
      tools: '實用工具',
    },
    dashboard: '財務總覽',
    transactions: '交易紀錄',
    budgets: '預算管理',
    goals: '儲蓄目標',
    saveMode: '省錢模式',
    partTime: '兼職收入',
    recurring: '固定收支',
    subscriptions: '訂閱管理',
    calendar: '財務行事曆',
    reports: '報表與洞察',
    coach: '財務教練',
    taiwanLottery: '統一發票對獎',
    settings: '系統設定',
    lightMode: '淺色模式',
    darkMode: '深色模式',
    signOut: '登出',
  },
  common: {
    add: '新增',
    save: '儲存',
    cancel: '取消',
    delete: '刪除',
    edit: '編輯',
    country: '國家 / 地區',
    language: '顯示語言',
    currency: '幣別',
  },
}

export function getStrings(country: CountryCode, language: LanguageCode): LocalizedStrings {
  if (country === 'TW' && language === 'zh-TW') {
    return ZH_TW_STRINGS
  }
  return EN_STRINGS
}
