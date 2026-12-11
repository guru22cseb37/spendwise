import { useEffect, useMemo, useState } from 'react'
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
  Building2,
  ArrowUpRight,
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
import {
  useWageStore,
  WageEntry,
  WagePaymentMethod,
  WagePaymentType,
  WageStatus,
  EmploymentType,
  calculateHoursBetween,
} from '@/stores/wageStore'
import { useTransactionStore } from '@/stores/transactionStore'
import { useCurrencyStore } from '@/stores/currencyStore'
import { useUIStore } from '@/stores/uiStore'
import { convertMinor, formatMoney, getMonthPrefix } from '@/lib/smartMoneyEngine'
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
  const { user, profile } = useAuthStore()
  const activeCurrency = profile?.currency || 'TWD'
  const { rates } = useCurrencyStore()
  const { addToast } = useUIStore()
  const { createTransaction } = useTransactionStore()
  const {
    wages,
    includeInDashboard,
    setIncludeInDashboard,
    fetchWages,
    addWage,
    updateWage,
    deleteWage,
  } = useWageStore()

  useEffect(() => {
    fetchWages(user?.id)
  }, [user?.id, fetchWages])

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<WageEntry | null>(null)
  const [search, setSearch] = useState('')
  const [employmentFilter, setEmploymentFilter] = useState<string>('all')
  const [periodFilter, setPeriodFilter] = useState<'all' | 'this_week' | 'last_week' | 'this_month'>('all')
  const [typeFilter, setTypeFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [sortBy, setSortBy] = useState<'date' | 'amount'>('date')

  // Form state
  const [jobName, setJobName] = useState('')
  const [employerName, setEmployerName] = useState('')
  const [employmentType, setEmploymentType] = useState<EmploymentType>('part_time')
  const [hourlyRate, setHourlyRate] = useState('')
  const [amount, setAmount] = useState('')
  const [currency, setCurrency] = useState(activeCurrency)
  const [paymentType, setPaymentType] = useState<WagePaymentType>('hourly')
  const [workDate, setWorkDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [startTime, setStartTime] = useState('09:00')
  const [endTime, setEndTime] = useState('13:00')
  const [receivedDate, setReceivedDate] = useState('')
  const [status, setStatus] = useState<WageStatus>('received')
  const [paymentMethod, setPaymentMethod] = useState<WagePaymentMethod>('bank_transfer')
  const [notes, setNotes] = useState('')

  const computedHours = useMemo(() => calculateHoursBetween(startTime, endTime), [startTime, endTime])

  const handleTimeOrRateChange = (
    nextStart: string,
    nextEnd: string,
    nextRate: string,
    nextPayType: WagePaymentType = paymentType
  ) => {
    setStartTime(nextStart)
    setEndTime(nextEnd)
    setHourlyRate(nextRate)
    const hrs = calculateHoursBetween(nextStart, nextEnd)
    const rateNum = parseFloat(nextRate)
    if (nextPayType === 'hourly' && hrs > 0 && rateNum > 0) {
      setAmount(String(Math.round(hrs * rateNum * 100) / 100))
    }
  }

  const openNew = () => {
    setEditing(null)
    setJobName('')
    setEmployerName('')
    setEmploymentType('part_time')
    setHourlyRate('')
    setAmount('')
    setCurrency(activeCurrency)
    setPaymentType('hourly')
    setWorkDate(new Date().toISOString().slice(0, 10))
    setStartTime('09:00')
    setEndTime('13:00')
    setReceivedDate('')
    setStatus('received')
    setPaymentMethod('bank_transfer')
    setNotes('')
    setModalOpen(true)
  }

  const openEdit = (w: WageEntry) => {
    setEditing(w)
    setJobName(w.job_name)
    setEmployerName(w.employer_name || '')
    setEmploymentType(w.employment_type || 'part_time')
    setHourlyRate(w.hourly_rate_minor ? String(w.hourly_rate_minor / 100) : '')
    setAmount(String(w.amount_minor / 100))
    setCurrency(w.currency)
    setPaymentType(w.payment_type)
    setWorkDate(w.work_date)
    setStartTime(w.start_time || '')
    setEndTime(w.end_time || '')
    setReceivedDate(w.received_date || '')
    setStatus(w.status)
    setPaymentMethod(w.payment_method)
    setNotes(w.notes || '')
    setModalOpen(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    const num = Number(amount)
    if (!jobName.trim() || !num || num <= 0) return

    const hours = calculateHoursBetween(startTime, endTime)
    const rateNum = parseFloat(hourlyRate)

    const payload = {
      user_id: user?.id || 'local-user',
      job_name: jobName.trim(),
      employer_name: employerName.trim() || undefined,
      employment_type: employmentType,
      amount_minor: Math.round(num * 100),
      hourly_rate_minor: rateNum > 0 ? Math.round(rateNum * 100) : undefined,
      hours_worked: hours > 0 ? hours : undefined,
      currency,
      payment_type: paymentType,
      work_date: workDate,
      start_time: startTime || undefined,
      end_time: endTime || undefined,
      received_date: receivedDate || undefined,
      status,
      payment_method: paymentMethod,
      notes: notes.trim() || undefined,
    }

    if (editing) {
      await updateWage(editing.id, payload)
      addToast({ title: 'Work entry updated', variant: 'success', duration: 2500 })
    } else {
      await addWage(payload)
      addToast({ title: 'Work entry added', variant: 'success', duration: 2500 })
    }
    setModalOpen(false)
  }

  const handlePostToLedger = async (w: WageEntry) => {
    if (w.synced_tx_id) return
    const tx = await createTransaction(user?.id || 'local-user', {
      amount: String(w.amount_minor / 100),
      currency: w.currency,
      type: 'income',
      category_id: 'cat-salary',
      date: w.received_date || w.work_date,
      time: w.start_time || '12:00',
      merchant: w.employer_name ? `${w.employer_name} — ${w.job_name}` : w.job_name,
      description: `${w.employment_type === 'full_time' ? 'Full-Time' : 'Part-Time'} salary${w.hours_worked ? ` (${w.hours_worked}h)` : ''}`,
      payment_method: w.payment_method === 'upi' ? 'upi' : w.payment_method === 'cash' ? 'cash' : 'bank_transfer',
      tags: ['work-salary', w.employment_type || 'part_time'],
      notes: w.notes || '',
      is_recurring: false,
    })
    if (tx) {
      await updateWage(w.id, { synced_tx_id: tx.id })
      addToast({
        title: 'Posted to Transactions Ledger',
        description: `${w.job_name} added as income in ${w.currency}.`,
        variant: 'success',
      })
    }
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
    let thisWeekHours = 0
    let monthHours = 0

    for (const w of wages) {
      const val = convertMinor(w.amount_minor, w.currency, activeCurrency, w.work_date)
      const hrs = w.hours_worked ?? calculateHoursBetween(w.start_time, w.end_time)

      if (w.work_date.startsWith(monthPrefix)) monthHours += hrs
      if (w.work_date >= thisWeekStart) thisWeekHours += hrs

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
      thisWeekHours: Math.round(thisWeekHours * 10) / 10,
      monthHours: Math.round(monthHours * 10) / 10,
    }
  }, [wages, activeCurrency, rates])

  const filtered = useMemo(() => {
    const now = new Date()
    const monthPrefix = getMonthPrefix(now)
    const thisWeekStart = startOfWeekISO(now)
    const lastWeekDate = new Date(now)
    lastWeekDate.setDate(lastWeekDate.getDate() - 7)
    const lastWeekStart = startOfWeekISO(lastWeekDate)

    return wages
      .filter((w) => {
        if (employmentFilter !== 'all' && (w.employment_type || 'part_time') !== employmentFilter) return false
        if (typeFilter !== 'all' && w.payment_type !== typeFilter) return false
        if (statusFilter !== 'all' && w.status !== statusFilter) return false
        if (periodFilter === 'this_week' && w.work_date < thisWeekStart) return false
        if (periodFilter === 'last_week' && (w.work_date < lastWeekStart || w.work_date >= thisWeekStart)) return false
        if (periodFilter === 'this_month' && !w.work_date.startsWith(monthPrefix)) return false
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
  }, [wages, employmentFilter, periodFilter, typeFilter, statusFilter, search, sortBy])

  const chartData = useMemo(() => {
    const byJob: Record<string, number> = {}
    for (const w of wages) {
      if (w.status === 'pending') continue
      const key = w.employer_name ? `${w.employer_name} (${w.job_name})` : w.job_name
      byJob[key] = (byJob[key] || 0) + Math.round(convertMinor(w.amount_minor, w.currency, activeCurrency, w.work_date) / 100)
    }
    return Object.entries(byJob).map(([name, amount]) => ({ name, amount }))
  }, [wages, activeCurrency, rates])

  const renderAmount = (minor: number) => (
    <div>
      <span>{formatMoney(minor, activeCurrency)}</span>
      {activeCurrency === 'TWD' && (
        <span className="block text-[11px] text-muted-foreground font-normal">
          ≈ {formatMoney(convertMinor(minor, 'TWD', 'INR'), 'INR')}
        </span>
      )}
    </div>
  )

  return (
    <div className="p-4 lg:p-6 space-y-6 pb-24 md:pb-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground flex items-center gap-2">
            <Briefcase className="h-6 w-6 text-emerald-500" />
            Work &amp; Part-Time Income
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Track part-time &amp; full-time shifts, work time frames, companies, and salary updates.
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
            Add Work / Salary
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'This Month', val: stats.monthTotal, sub: `${stats.monthHours} hrs worked` },
          { label: "Today's Earnings", val: stats.todayTotal },
          { label: 'This Week', val: stats.thisWeekTotal, sub: `${stats.thisWeekHours} hrs worked` },
          { label: 'Last Week', val: stats.lastWeekTotal },
          { label: 'This Year', val: stats.yearTotal },
          { label: 'Received Salary', val: stats.receivedTotal },
          { label: 'Pending Salary', val: stats.pendingTotal, warn: true },
          { label: 'Avg Daily / Weekly', val: stats.avgDaily, sub: `Weekly: ${formatMoney(stats.avgWeekly, activeCurrency)}` },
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
          <h2 className="text-base font-semibold text-foreground mb-4">Earnings by Company / Work</h2>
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
        {/* Week & Month Quick Filter Pills */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'All Time' },
                { id: 'this_week', label: 'This Week' },
                { id: 'last_week', label: 'Last Week' },
                { id: 'this_month', label: 'This Month' },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriodFilter(p.id)}
                className={cn(
                  'px-3 py-1 rounded-full text-xs font-medium border transition-colors',
                  periodFilter === p.id
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-background text-muted-foreground border-border hover:text-foreground'
                )}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {(['all', 'part_time', 'full_time'] as const).map((et) => (
              <button
                key={et}
                type="button"
                onClick={() => setEmploymentFilter(et)}
                className={cn(
                  'px-2.5 py-1 rounded-full text-xs font-medium border transition-colors',
                  employmentFilter === et
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-background text-muted-foreground border-border hover:text-foreground'
                )}
              >
                {et === 'all' ? 'All Types' : et === 'part_time' ? 'Part-Time' : 'Full-Time'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-3" />
            <Input
              placeholder="Search company, work role, or notes..."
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
            <option value="hourly">Hourly</option>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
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
            No work entries found. Click <strong>Add Work / Salary</strong> to log your shift, company, and salary.
          </div>
        ) : (
          <div className="divide-y divide-border/60">
            {filtered.map((w) => {
              const displayMinor = convertMinor(w.amount_minor, w.currency, activeCurrency, w.work_date)
              const hrs = w.hours_worked ?? calculateHoursBetween(w.start_time, w.end_time)
              const isFullTime = w.employment_type === 'full_time'
              return (
                <div key={w.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-semibold text-foreground">{w.job_name}</p>
                      <span
                        className={cn(
                          'text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full',
                          isFullTime
                            ? 'bg-indigo-500/15 text-indigo-400'
                            : 'bg-sky-500/15 text-sky-400'
                        )}
                      >
                        {isFullTime ? 'Full-Time' : 'Part-Time'}
                      </span>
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
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
                      {w.employer_name && (
                        <span className="inline-flex items-center gap-1 text-foreground/90 font-medium">
                          <Building2 className="h-3 w-3 text-muted-foreground" />
                          {w.employer_name}
                        </span>
                      )}
                      <span>{w.work_date}</span>
                      {(w.start_time || w.end_time) && (
                        <span className="inline-flex items-center gap-1 bg-accent/60 px-1.5 py-0.5 rounded text-[11px] font-medium text-foreground">
                          <Clock className="h-3 w-3 text-emerald-500" />
                          {w.start_time || '--:--'} – {w.end_time || '--:--'}
                          {hrs > 0 ? ` (${hrs}h)` : ''}
                        </span>
                      )}
                      <span>· {w.payment_type.replace('_', ' ')}</span>
                      {w.currency !== activeCurrency && (
                        <span className="text-[11px] text-primary">
                          (Original: {formatMoney(w.amount_minor, w.currency)})
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center">
                    <div className="text-right font-semibold text-sm text-foreground mr-1">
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
                    {w.status === 'received' && !w.synced_tx_id && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs"
                        title="Post this received salary as an income transaction"
                        onClick={() => handlePostToLedger(w)}
                      >
                        <ArrowUpRight className="h-3.5 w-3.5 mr-1 text-emerald-500" />
                        Post
                      </Button>
                    )}
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => openEdit(w)} title="Edit / Update Salary">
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
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? 'Update Work & Salary' : 'Add Work & Salary Entry'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-3">
            {/* Full-time / Part-time Toggle */}
            <div className="grid grid-cols-2 gap-2">
              {(['part_time', 'full_time'] as const).map((et) => (
                <button
                  key={et}
                  type="button"
                  onClick={() => setEmploymentType(et)}
                  className={cn(
                    'py-2 rounded-lg text-xs font-semibold border transition-colors',
                    employmentType === et
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-background text-muted-foreground border-border hover:text-foreground'
                  )}
                >
                  {et === 'part_time' ? 'Part-Time Work' : 'Full-Time Work'}
                </button>
              ))}
            </div>

            <Input
              placeholder="What Work / Role (e.g. Barista, Tutor, Software Dev) *"
              value={jobName}
              onChange={(e) => setJobName(e.target.value)}
              required
            />
            <Input
              placeholder="Company / Workplace Name (e.g. Starbucks, TSMC)"
              value={employerName}
              onChange={(e) => setEmployerName(e.target.value)}
            />

            {/* Date & Time Frame */}
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-[11px] text-muted-foreground">Work Date</label>
                <Input type="date" value={workDate} onChange={(e) => setWorkDate(e.target.value)} required />
              </div>
              <div>
                <label className="text-[11px] text-muted-foreground">Start Time</label>
                <Input
                  type="time"
                  value={startTime}
                  onChange={(e) => handleTimeOrRateChange(e.target.value, endTime, hourlyRate)}
                />
              </div>
              <div>
                <label className="text-[11px] text-muted-foreground">End Time</label>
                <Input
                  type="time"
                  value={endTime}
                  onChange={(e) => handleTimeOrRateChange(startTime, e.target.value, hourlyRate)}
                />
              </div>
            </div>
            {computedHours > 0 && (
              <p className="text-[11px] text-emerald-500 font-medium">
                Calculated Shift Duration: {computedHours} hours
              </p>
            )}

            {/* Pay Type + Hourly Rate + Salary Amount */}
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={paymentType}
                onChange={(e) => {
                  const nextType = e.target.value as WagePaymentType
                  setPaymentType(nextType)
                  handleTimeOrRateChange(startTime, endTime, hourlyRate, nextType)
                }}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="hourly">Hourly</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="one_time">One-time</option>
              </select>
              <Input
                type="number"
                step="0.01"
                placeholder="Hourly Rate (optional)"
                value={hourlyRate}
                onChange={(e) => handleTimeOrRateChange(startTime, endTime, e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <Input
                type="number"
                step="0.01"
                placeholder="Total Salary / Wage *"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="TWD">TWD (NT$)</option>
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as WageStatus)}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="received">Received</option>
                <option value="pending">Pending</option>
                <option value="partially_paid">Partially Paid</option>
              </select>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as WagePaymentMethod)}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="bank_transfer">Bank Transfer</option>
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div>
              <label className="text-[11px] text-muted-foreground">Received Date (optional)</label>
              <Input type="date" value={receivedDate} onChange={(e) => setReceivedDate(e.target.value)} />
            </div>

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
                {editing ? 'Update Salary' : 'Add Entry'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
