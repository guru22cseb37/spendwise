import { useMemo, useState } from 'react'
import {
  Briefcase,
  Plus,
  Search,
  Trash2,
  Pencil,
  CheckCircle2,
  Clock,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts'
import { useAuthStore } from '@/stores/authStore'
import { useLocalization } from '@/stores/countryStore'
import {
  useWageStore,
  WageEntry,
  WagePaymentMethod,
  WagePaymentType,
  WageStatus,
} from '@/stores/wageStore'
import { convertMinor, getMonthPrefix } from '@/lib/smartMoneyEngine'
import { formatMarketCurrency } from '@/lib/localization'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

function startOfWeekISO(d: Date): string {
  const copy = new Date(d)
  copy.setDate(copy.getDate() - copy.getDay())
  return copy.toISOString().slice(0, 10)
}

export default function PartTimeIncomePage() {
  const { user } = useAuthStore()
  const { countryCode, language, currencyCode, isTaiwan } = useLocalization()
  const activeCurrency = currencyCode
  const {
    wages,
    includeInDashboard,
    setIncludeInDashboard,
    addWage,
    updateWage,
    deleteWage,
  } = useWageStore()

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<WageEntry | null>(null)
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [sortBy, setSortBy] = useState<'date' | 'amount'>('date')

  // Form state
  const [jobName, setJobName] = useState('')
  const [employerName, setEmployerName] = useState('')
  const [amount, setAmount] = useState('')
  const [currency, setCurrency] = useState<string>(activeCurrency)
  const [paymentType, setPaymentType] = useState<WagePaymentType>('daily')
  const [workDate, setWorkDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [receivedDate, setReceivedDate] = useState('')
  const [status, setStatus] = useState<WageStatus>('received')
  const [paymentMethod, setPaymentMethod] = useState<WagePaymentMethod>('upi')
  const [notes, setNotes] = useState('')

  const openNew = () => {
    setEditing(null)
    setJobName('')
    setEmployerName('')
    setAmount('')
    setCurrency(activeCurrency)
    setPaymentType('daily')
    setWorkDate(new Date().toISOString().slice(0, 10))
    setReceivedDate('')
    setStatus('received')
    setPaymentMethod('upi')
    setNotes('')
    setModalOpen(true)
  }

  const openEdit = (w: WageEntry) => {
    setEditing(w)
    setJobName(w.job_name)
    setEmployerName(w.employer_name || '')
    setAmount(String(w.amount_minor / 100))
    setCurrency(w.currency)
    setPaymentType(w.payment_type)
    setWorkDate(w.work_date)
    setReceivedDate(w.received_date || '')
    setStatus(w.status)
    setPaymentMethod(w.payment_method)
    setNotes(w.notes || '')
    setModalOpen(true)
  }

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    const num = Number(amount)
    if (!jobName.trim() || !num || num <= 0) return

    const payload = {
      user_id: user?.id || 'local-user',
      job_name: jobName.trim(),
      employer_name: employerName.trim() || undefined,
      amount_minor: Math.round(num * 100),
      currency,
      payment_type: paymentType,
      work_date: workDate,
      received_date: receivedDate || undefined,
      status,
      payment_method: paymentMethod,
      notes: notes.trim() || undefined,
    }

    if (editing) {
      updateWage(editing.id, payload)
    } else {
      addWage(payload)
    }
    setModalOpen(false)
  }

  const stats = useMemo(() => {
    const now = new Date()
    const today = now.toISOString().slice(0, 10)
    const monthPrefix = getMonthPrefix(now)
    const yearPrefix = String(now.getFullYear())
    const thisWeekStart = startOfWeekISO(now)
    const lastWeekDate = new Date(now)
    lastWeekDate.setDate(lastWeekDate.getDate() - 7)
    const lastWeekStart = startOfWeekISO(lastWeekDate)

    let monthTotal = 0
    let todayTotal = 0
    let thisWeekTotal = 0
    let lastWeekTotal = 0
    let yearTotal = 0
    let receivedTotal = 0
    let pendingTotal = 0

    for (const w of wages) {
      const val = convertMinor(w.amount_minor, w.currency, activeCurrency)
      if (w.status === 'pending') {
        pendingTotal += val
        continue
      }
      receivedTotal += val
      if (w.work_date === today) todayTotal += val
      if (w.work_date.startsWith(monthPrefix)) monthTotal += val
      if (w.work_date.startsWith(yearPrefix)) yearTotal += val
      if (w.work_date >= thisWeekStart) thisWeekTotal += val
      else if (w.work_date >= lastWeekStart && w.work_date < thisWeekStart) lastWeekTotal += val
    }

    const daysElapsed = Math.max(1, now.getDate())
    const avgDaily = Math.round(monthTotal / daysElapsed)
    const avgWeekly = Math.round(monthTotal / Math.max(1, Math.ceil(daysElapsed / 7)))

    return {
      monthTotal,
      todayTotal,
      thisWeekTotal,
      lastWeekTotal,
      yearTotal,
      receivedTotal,
      pendingTotal,
      avgDaily,
      avgWeekly,
    }
  }, [wages, activeCurrency])

  const filtered = useMemo(() => {
    return wages
      .filter((w) => {
        if (typeFilter !== 'all' && w.payment_type !== typeFilter) return false
        if (statusFilter !== 'all' && w.status !== statusFilter) return false
        if (search.trim()) {
          const q = search.toLowerCase()
          const hay = `${w.job_name} ${w.employer_name || ''} ${w.notes || ''}`.toLowerCase()
          if (!hay.includes(q)) return false
        }
        return true
      })
      .sort((a, b) =>
        sortBy === 'date'
          ? b.work_date.localeCompare(a.work_date)
          : b.amount_minor - a.amount_minor
      )
  }, [wages, typeFilter, statusFilter, search, sortBy])

  const chartData = useMemo(() => {
    const byJob: Record<string, number> = {}
    for (const w of wages) {
      if (w.status === 'pending') continue
      const key = w.job_name
      byJob[key] = (byJob[key] || 0) + Math.round(convertMinor(w.amount_minor, w.currency, activeCurrency) / 100)
    }
    return Object.entries(byJob).map(([name, amount]) => ({ name, amount }))
  }, [wages, activeCurrency])

  const renderAmount = (minor: number) => (
    <div className="tabular-nums">
      <span>{formatMarketCurrency(minor, countryCode, language)}</span>
    </div>
  )

  return (
    <div className="w-full p-4 sm:p-5 lg:p-6 space-y-5 sm:space-y-6 pb-24 md:pb-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground flex items-center gap-2">
            <Briefcase className="h-6 w-6 text-emerald-500" />
            Part-Time Income
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Track daily wages, freelance work, and pending payments separately from regular income.
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <button
            type="button"
            onClick={() => setIncludeInDashboard(!includeInDashboard)}
            className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-medium text-foreground hover:border-emerald-500/50 transition-colors"
          >
            {includeInDashboard ? (
              <ToggleRight className="h-4 w-4 text-emerald-500" />
            ) : (
              <ToggleLeft className="h-4 w-4 text-muted-foreground" />
            )}
            Include in Main Dashboard: {includeInDashboard ? 'ON' : 'OFF'}
          </button>

          <Button onClick={openNew} size="sm" className="rounded-full gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white">
            <Plus className="h-4 w-4" />
            Add Wage
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'This Month', val: stats.monthTotal },
          { label: "Today's Earnings", val: stats.todayTotal },
          { label: 'This Week', val: stats.thisWeekTotal },
          { label: 'Last Week', val: stats.lastWeekTotal },
          { label: 'This Year', val: stats.yearTotal },
          { label: 'Received Wages', val: stats.receivedTotal },
          { label: 'Pending Wages', val: stats.pendingTotal, warn: true },
          { label: 'Avg Daily / Weekly', val: stats.avgDaily, sub: `Weekly: ${formatMarketCurrency(stats.avgWeekly, countryCode, language)}` },
        ].map((card) => (
          <div key={card.label} className="rounded-2xl border border-border bg-card p-4 shadow-sm">
            <p className="text-xs text-muted-foreground">{card.label}</p>
            <div className={cn('mt-1.5 text-xl font-semibold', card.warn ? 'text-amber-500' : 'text-foreground')}>
              {renderAmount(card.val)}
            </div>
            {card.sub && <p className="text-[11px] text-muted-foreground mt-1">{card.sub}</p>}
          </div>
        ))}
      </div>

      {/* Analytics Chart */}
      {chartData.length > 0 && (
        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <h2 className="text-base font-semibold text-foreground mb-4">Earnings by Job / Work</h2>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="amount" name={`Earned (${activeCurrency})`} fill="#22C55E" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Filters & List */}
      <div className="rounded-2xl border border-border bg-card p-5 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-3" />
            <Input
              placeholder="Search job, employer, or notes..."
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="h-10 rounded-md border border-input bg-background px-3 text-xs"
          >
            <option value="all">All Payment Types</option>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
            <option value="hourly">Hourly</option>
            <option value="one_time">One-time</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 rounded-md border border-input bg-background px-3 text-xs"
          >
            <option value="all">All Statuses</option>
            <option value="received">Received</option>
            <option value="pending">Pending</option>
            <option value="partially_paid">Partially Paid</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'date' | 'amount')}
            className="h-10 rounded-md border border-input bg-background px-3 text-xs"
          >
            <option value="date">Sort by Date</option>
            <option value="amount">Sort by Amount</option>
          </select>
        </div>

        {filtered.length === 0 ? (
          <div className="py-10 text-center text-sm text-muted-foreground border border-dashed border-border rounded-xl">
            No wage entries found. Click <strong>Add Wage</strong> to record your part-time earnings.
          </div>
        ) : (
          <div className="divide-y divide-border/60">
            {filtered.map((w) => {
              const displayMinor = convertMinor(w.amount_minor, w.currency, activeCurrency)
              return (
                <div key={w.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-foreground">{w.job_name}</p>
                      <span
                        className={cn(
                          'text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full',
                          w.status === 'received'
                            ? 'bg-emerald-500/15 text-emerald-500'
                            : 'bg-amber-500/15 text-amber-500'
                        )}
                      >
                        {w.status.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {w.employer_name ? `${w.employer_name} · ` : ''}
                      {w.work_date} · {w.payment_type.replace('_', ' ')} · {w.payment_method.replace('_', ' ')}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 self-end sm:self-center">
                    <div className="text-right font-semibold text-sm text-foreground">
                      {renderAmount(displayMinor)}
                    </div>
                    {w.status === 'pending' && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs text-emerald-500"
                        onClick={() =>
                          updateWage(w.id, {
                            status: 'received',
                            received_date: new Date().toISOString().slice(0, 10),
                          })
                        }
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                        Mark Received
                      </Button>
                    )}
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => openEdit(w)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 text-rose-500"
                      onClick={() => deleteWage(w.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Wage Entry' : 'Add Part-Time Wage'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-3">
            <Input
              placeholder="Job / Work Name *"
              value={jobName}
              onChange={(e) => setJobName(e.target.value)}
              required
            />
            <Input
              placeholder="Employer Name (optional)"
              value={employerName}
              onChange={(e) => setEmployerName(e.target.value)}
            />
            <div className="grid grid-cols-2 gap-2.5">
              <Input
                type="number"
                step="0.01"
                placeholder="Amount *"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                {isTaiwan ? (
                  <option value="TWD">TWD (NT$)</option>
                ) : (
                  <option value="INR">INR (₹)</option>
                )}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={paymentType}
                onChange={(e) => setPaymentType(e.target.value as WagePaymentType)}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="hourly">Hourly</option>
                <option value="one_time">One-time</option>
              </select>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as WageStatus)}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="received">Received</option>
                <option value="pending">Pending</option>
                <option value="partially_paid">Partially Paid</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] text-muted-foreground">Work Date</label>
                <Input type="date" value={workDate} onChange={(e) => setWorkDate(e.target.value)} required />
              </div>
              <div>
                <label className="text-[11px] text-muted-foreground">Received Date (optional)</label>
                <Input type="date" value={receivedDate} onChange={(e) => setReceivedDate(e.target.value)} />
              </div>
            </div>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as WagePaymentMethod)}
              className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="upi">UPI</option>
              <option value="cash">Cash</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="other">Other</option>
            </select>
            <Input
              placeholder="Notes (optional)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white">
                {editing ? 'Save Changes' : 'Add Wage'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
