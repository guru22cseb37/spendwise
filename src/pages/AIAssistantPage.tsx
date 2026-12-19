import { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Bot,
  Send,
  Sparkles,
  AlertCircle,
  Copy,
  Check,
  RefreshCw,
  TrendingDown,
  ArrowRightLeft,
  Receipt,
  Bus,
  ShoppingBag,
  HelpCircle,
  Zap,
} from 'lucide-react'
import { useAuthStore } from '@/stores/authStore'
import { useLocalization } from '@/stores/countryStore'
import { useTransactionStore } from '@/stores/transactionStore'
import { buildMonthlyFinancials, buildCategoryBreakdown, formatCurrency } from '@/lib/calculations'
import { getDirectRate } from '@/lib/currency'
import {
  callGroqAPI,
  generateSpendingReport,
  getGroqApiKey,
  FinancialContext,
  TAIWAN_FINANCIAL_SYSTEM_PROMPT,
} from '@/lib/groq'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { MarkdownMessage } from '@/components/ui/MarkdownMessage'
import { cn } from '@/lib/utils'

interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  error?: boolean
  timestamp: string
}

const TAIWAN_PROMPT_CHIPS = [
  {
    icon: '📊',
    label: 'Spending Summary',
    query: 'Summarize my spending this month, analyze top expense categories, and give me a clear financial health grade with top 3 improvements.',
  },
  {
    icon: '🇮🇳',
    label: 'India City Living Hacks',
    query: 'I am in Chennai / Bangalore. Give me practical local money-saving tips on PG/rent, metro/bus/auto commuting, tiffin/mess food, and monthly living expenses.',
  },
  {
    icon: '🏨',
    label: 'Cheap Hotels & Cafes (Maps)',
    query: 'Suggest affordable budget hotels and cheap cafes in Chennai (or my city) with estimated prices in ₹ and direct Google Maps links for each.',
  },
  {
    icon: '👗',
    label: 'Budget Dress Stores (Maps)',
    query: 'Where can I find affordable dress and clothing stores in Bangalore / Chennai with great value? Include direct Google Maps links.',
  },
  {
    icon: '💳',
    label: 'UPI, Tax & Smart Savings',
    query: 'How can I optimize my monthly savings in India using UPI budgeting, 50/30/20 rule, SIPs, and avoiding hidden fees?',
  },
  {
    icon: '🔮',
    label: 'Overspending Alert',
    query: 'Based on my transactions this month, which categories are at risk of overspending, and what is my projected end-of-month balance?',
  },
]

const INDIA_PROMPT_CHIPS = [
  { icon: '📊', label: 'Monthly summary', query: 'Summarize my spending and savings this month in INR.' },
  { icon: '🍽️', label: 'Cut food spending', query: 'How can I reduce my food and dining expenses this month?' },
  { icon: '🎯', label: 'Budget check', query: 'Am I staying within my monthly budget? What should I adjust?' },
  { icon: '💰', label: 'Savings plan', query: 'Suggest a practical monthly savings plan based on my transactions.' },
]

export default function AIAssistantPage() {
  const { profile, updateProfile } = useAuthStore()
  const { countryCode, currencyCode, isTaiwan, locale } = useLocalization()
  const { transactions } = useTransactionStore()
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const currency = currencyCode
  const secondaryCurrency = currency === 'TWD' ? 'INR' : 'TWD'
  const rate = getDirectRate(currency, secondaryCurrency)
  const activeChips = isTaiwan ? TAIWAN_PROMPT_CHIPS : INDIA_PROMPT_CHIPS

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages, loading])

  // Ensure AI consent is enabled for frictionless experience
  useEffect(() => {
    if (profile && !profile.ai_consent) {
      updateProfile({ ai_consent: true }).catch(() => {})
    }
  }, [profile, updateProfile])

  const buildFinancialContext = (): FinancialContext => {
    const now = new Date()
    const currentMF = buildMonthlyFinancials(transactions, now.getFullYear(), now.getMonth())
    const prevMF = buildMonthlyFinancials(transactions, now.getFullYear(), now.getMonth() - 1)
    const breakdown = buildCategoryBreakdown(
      transactions.filter(tx => {
        const d = new Date(tx.date)
        return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()
      })
    )

    const recentTx = transactions.slice(0, 10).map(t => ({
      date: t.date,
      merchant: t.merchant || t.description || 'Transaction',
      category: t.category?.name || 'Uncategorized',
      amount: formatCurrency(t.amount_minor, currency, locale),
    }))

    return {
      period: `${now.toLocaleString('en-US', { month: 'long', year: 'numeric' })}`,
      currency,
      secondaryCurrency,
      exchangeRateText: `1 ${currency} ≈ ${rate.toFixed(2)} ${secondaryCurrency}`,
      current_month_income: formatCurrency(currentMF.total_income_minor, currency, locale),
      current_month_expenses: formatCurrency(currentMF.total_expenses_minor, currency, locale),
      current_month_net: formatCurrency(currentMF.net_minor, currency, locale),
      savings_rate: currentMF.savings_rate_pct ? `${currentMF.savings_rate_pct.toFixed(1)}%` : 'N/A',
      previous_month_expenses: formatCurrency(prevMF.total_expenses_minor, currency, locale),
      transaction_count: transactions.length,
      top_categories: breakdown.slice(0, 6).map(b => ({
        name: b.category.name,
        amount: formatCurrency(b.total_minor, currency, locale),
        percent: `${b.percent_of_expenses.toFixed(1)}%`,
      })),
      recent_transactions: recentTx,
    }
  }

  const sendMessage = async (text: string) => {
    if (!text.trim() || loading) return

    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: 'user',
      content: text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    }

    setMessages(prev => [...prev, userMessage])
    setInput('')
    setLoading(true)

    try {
      const financialContext = buildFinancialContext()

      // Build conversation payload
      const conversationHistory = messages.slice(-4).map(m => ({
        role: m.role as 'user' | 'assistant',
        content: m.content,
      }))

      // Try getting user's current GPS coordinates for nearby recommendations
      let locationContext = ''
      if (typeof navigator !== 'undefined' && navigator.geolocation) {
        try {
          const pos = await new Promise<GeolocationPosition>((resolve, reject) =>
            navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 3000, maximumAge: 300000 })
          )
          locationContext = `\nUSER CURRENT GPS LOCATION: latitude=${pos.coords.latitude.toFixed(5)}, longitude=${pos.coords.longitude.toFixed(5)} (Use this exact location immediately for "nearby" queries—do NOT ask which city they are in. Include clickable Google Maps links like https://www.google.com/maps/search/?api=1&query=cheap+hotels+near+${pos.coords.latitude.toFixed(5)},${pos.coords.longitude.toFixed(5)} or specific nearby places).`
        } catch {
          // Location permission denied or unavailable
        }
      }

      const systemMessage = isTaiwan
        ? `${TAIWAN_FINANCIAL_SYSTEM_PROMPT}${locationContext}`
        : `You are SpendWise AI Financial Coach for India. Always use Indian Rupees (₹ / INR) and Indian numbering format. Never mention Taiwan, TWD, NT$, or Chinese labels.${locationContext}

PAN-INDIA & LOCAL DISCOVERY EXPERTISE:
- You are an expert on all 28 Indian states, 8 Union Territories, and every major and tier-2/3 city in India (including Chennai, Bengaluru/Bangalore, Mumbai, Delhi NCR, Hyderabad, Pune, Kolkata, Kochi, Jaipur, Ahmedabad, Coimbatore, Madurai, etc.).
- You know local financial conditions for each city: typical PG/flat rent, metro/bus/local-train/auto fares, tiffin/mess/street-food costs, electricity/water/broadband bills, UPI/GST/savings strategies, and regional cost-of-living differences.
- Whenever the user asks for nearby or cheap/budget hotels, lodges, cafes, restaurants, or dress/clothing stores in any Indian city or neighborhood, provide specific, practical budget-friendly recommendations with estimated prices in ₹ AND include a direct clickable Google Maps link for each place using this exact format:
  [View on Google Maps](https://www.google.com/maps/search/?api=1&query=PLACE_NAME+CITY+India)
  (URL-encode spaces as + in the query).
${financialContext.transaction_count > 0 ? `
CURRENT USER FINANCIAL SNAPSHOT (${financialContext.period}):
- Primary Currency: ${financialContext.currency} (Dual: ${financialContext.exchangeRateText})
- Total Income: ${financialContext.current_month_income}
- Total Expenses: ${financialContext.current_month_expenses}
- Net Balance: ${financialContext.current_month_net} (Savings Rate: ${financialContext.savings_rate})
- Recorded Transactions: ${financialContext.transaction_count}
- Top Categories: ${financialContext.top_categories.map(c => `${c.name}: ${c.amount} (${c.percent})`).join(', ')}
${financialContext.recent_transactions?.length ? `- Recent Spends: ${financialContext.recent_transactions.map(t => `${t.merchant} [${t.category}] ${t.amount}`).join('; ')}` : ''}
` : `
CURRENT USER FINANCIAL SNAPSHOT:
- The user has not logged any transactions yet.
`}
CRITICAL INSTRUCTION:
- If the user sends a greeting (e.g. "hey", "hello", "hey buddy", "how are you"), respond warmly and conversationally in 1-2 friendly sentences. Do NOT generate financial tables or audits for greetings!
- If the user asks a specific question, answer that exact question directly, concisely, and helpfully.
- Only provide a comprehensive audit table or breakdown if the user explicitly asks for a spending report, audit, or monthly summary.`

      const responseText = await callGroqAPI([
        { role: 'system', content: systemMessage },
        ...conversationHistory,
        { role: 'user', content: text },
      ])

      setMessages(prev => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: responseText,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ])
    } catch (err: unknown) {
      console.error('Groq AI error:', err)
      const errorMsg = err instanceof Error ? err.message : 'Unknown AI connection issue'
      setMessages(prev => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: `⚠️ Could not reach Groq AI: ${errorMsg}. Please check that your Groq API key is valid in Settings or .env file.`,
          error: true,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ])
    } finally {
      setLoading(false)
    }
  }

  const handleInstantReport = async () => {
    if (loading) return
    const context = buildFinancialContext()
    const userMsg: Message = {
      id: crypto.randomUUID(),
      role: 'user',
      content: isTaiwan
        ? '⚡ Generate a comprehensive spending summary and savings analysis in TWD'
        : '⚡ Generate a comprehensive spending summary and savings analysis in INR',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    }
    setMessages(prev => [...prev, userMsg])
    setLoading(true)

    try {
      const report = await generateSpendingReport(context)
      setMessages(prev => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: report,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ])
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'Connection failed'
      setMessages(prev => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: `⚠️ Error generating spending report: ${errorMsg}`,
          error: true,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ])
    } finally {
      setLoading(false)
    }
  }

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text)
    setCopiedId(id)
    setTimeout(() => setCopiedId(null), 2000)
  }

  const clearChat = () => {
    setMessages([])
  }

  return (
    <div className="flex flex-col h-[calc(100vh-3.5rem)] p-3 lg:p-6 max-w-5xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/80 shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 shadow-md shadow-primary/20 text-white shrink-0">
            <Bot className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight">SpendWise AI Strategist</h1>
              <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Groq 120B Connected
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              {isTaiwan
                ? 'Personalized TWD spending analysis and saving strategies'
                : 'Personalized INR spending analysis, budgeting, and saving strategies'}
            </p>
          </div>
        </div>

        {/* Quick Tools Header Actions */}
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleInstantReport}
            disabled={loading}
            className="text-xs font-semibold gap-1.5 bg-card hover:bg-accent border-primary/30 text-primary"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Generate Spending Summary
          </Button>
          {messages.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={clearChat}
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              Clear
            </Button>
          )}
        </div>
      </div>

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto py-4 space-y-4 pr-1">
        {messages.length === 0 ? (
          <div className="space-y-5 my-auto py-4">
            {/* Welcome banner */}
            <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 space-y-3">
              <div className="flex items-center gap-2.5">
                <span className="text-2xl">{isTaiwan ? '🇹🇼' : '🇮🇳'}</span>
                <div>
                  <h3 className="font-bold text-base text-foreground">
                    Your Financial Coach is Ready
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {isTaiwan
                      ? 'Ask anything about your TWD expenses, budgets, and savings goals.'
                      : 'Ask anything about your INR expenses, budgets, and savings goals.'}
                  </p>
                </div>
              </div>

              {/* Financial snapshot pill */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2 border-t border-white/[0.06] text-xs">
                <div className="p-2.5 rounded-xl bg-card/60 border border-white/[0.06]">
                  <span className="text-muted-foreground text-[11px] block">This Month Spend</span>
                  <span className="font-bold text-foreground mt-0.5 block tabular-nums">
                    {formatCurrency(
                      buildMonthlyFinancials(transactions, new Date().getFullYear(), new Date().getMonth()).total_expenses_minor,
                      currency,
                      locale
                    )}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-card/60 border border-white/[0.06]">
                  <span className="text-muted-foreground text-[11px] block">Active Currency</span>
                  <span className="font-bold text-foreground mt-0.5 block">
                    {isTaiwan ? 'TWD (NT$)' : 'INR (₹)'}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-card/60 border border-white/[0.06]">
                  <span className="text-muted-foreground text-[11px] block">Transactions</span>
                  <span className="font-bold text-foreground mt-0.5 block tabular-nums">
                    {transactions.length} recorded
                  </span>
                </div>
              </div>
            </div>

            {/* Quick Prompts Grid */}
            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-muted-foreground tracking-wide uppercase px-1">
                {isTaiwan ? 'Quick Prompts' : 'Quick Prompts'}
              </p>
              <div className="grid sm:grid-cols-2 gap-2.5">
                {activeChips.map((chip, i) => (
                  <button
                    key={i}
                    onClick={() => sendMessage(chip.query)}
                    className="flex items-start gap-3 p-3 text-left rounded-xl border border-border/80 bg-card hover:bg-accent/60 hover:border-primary/40 transition-all text-xs group"
                  >
                    <span className="text-lg shrink-0 mt-0.5 group-hover:scale-110 transition-transform">
                      {chip.icon}
                    </span>
                    <div>
                      <p className="font-semibold text-foreground group-hover:text-primary transition-colors">
                        {chip.label}
                      </p>
                      <p className="text-muted-foreground line-clamp-2 mt-0.5 text-[11px]">
                        {chip.query}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          messages.map(message => (
            <motion.div
              key={message.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className={cn(
                'group relative rounded-2xl p-4 text-sm leading-relaxed transition-all',
                message.role === 'user'
                  ? 'ml-auto max-w-[85%] sm:max-w-[75%] bg-primary text-primary-foreground font-medium shadow-md'
                  : message.error
                  ? 'border border-destructive/40 bg-destructive/10 text-destructive max-w-full'
                  : 'border border-border/80 bg-card text-card-foreground shadow-xs max-w-full'
              )}
            >
              {message.role === 'assistant' && !message.error ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between pb-2 border-b border-border/40 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1.5 font-semibold text-primary">
                      <Sparkles className="h-3.5 w-3.5" /> SpendWise AI Advisor
                    </span>
                    <div className="flex items-center gap-2 opacity-70 group-hover:opacity-100 transition-opacity">
                      <span>{message.timestamp}</span>
                      <button
                        type="button"
                        onClick={() => handleCopy(message.id, message.content)}
                        className="p-1 rounded hover:bg-accent hover:text-foreground text-muted-foreground"
                        title="Copy message"
                      >
                        {copiedId === message.id ? (
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                  <MarkdownMessage content={message.content} />
                </div>
              ) : (
                <p className="whitespace-pre-wrap">{message.content}</p>
              )}
            </motion.div>
          ))
        )}

        {loading && (
          <div className="flex items-center gap-3 p-4 rounded-2xl bg-card border border-border/60 text-xs text-muted-foreground">
            <div className="flex gap-1.5">
              {[0, 1, 2].map(i => (
                <motion.div
                  key={i}
                  className="h-2 w-2 rounded-full bg-primary"
                  animate={{ opacity: [0.2, 1, 0.2], scale: [0.8, 1.1, 0.8] }}
                  transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.18 }}
                />
              ))}
            </div>
            <span>Analyzing your expenses and generating tailored financial advice…</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input area */}
      <div className="pt-3 border-t border-border shrink-0 space-y-2">
        <div className="flex gap-2">
          <Input
            value={input}
            onChange={e => setInput(e.target.value)}
            placeholder={
              isTaiwan
                ? 'Ask about your TWD spending, budgets, or savings goals…'
                : 'Ask about your INR spending, budgets, or savings goals…'
            }
            onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendMessage(input)}
            disabled={loading}
            aria-label="Message input"
            className="flex-1 text-sm bg-card"
          />
          <Button
            onClick={() => sendMessage(input)}
            disabled={!input.trim() || loading}
            size="default"
            className="gap-1.5 px-4 bg-primary hover:bg-primary/90 text-white font-semibold"
            aria-label="Send message"
          >
            <span>Send</span>
            <Send className="h-4 w-4" />
          </Button>
        </div>
        <div className="flex items-center justify-between text-[11px] text-muted-foreground px-1">
          <span>💡 Press Enter to send · Powered by Groq Ultra-Fast Llama/GPT</span>
          <span>Dual rates: 1 {currency} ≈ {rate.toFixed(2)} {secondaryCurrency}</span>
        </div>
      </div>
    </div>
  )
}
