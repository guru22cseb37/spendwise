import { NavLink, useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  LayoutDashboard,
  ArrowLeftRight,
  Target,
  PieChart,
  Wallet,
  Bot,
  RepeatIcon,
  Settings,
  X,
  Sun,
  Moon,
  Ticket,
  LogOut,
  ShieldCheck,
  Calendar,
  CreditCard,
  Briefcase,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { useUIStore } from '@/stores/uiStore'
import { useAuthStore } from '@/stores/authStore'
import { useLocalization } from '@/stores/countryStore'

interface SidebarProps {
  onClose?: () => void
  mobile?: boolean
}

export function Sidebar({ onClose, mobile }: SidebarProps) {
  const { theme, setTheme } = useUIStore()
  const { profile, signOut } = useAuthStore()
  const { config, isTaiwan, t } = useLocalization()
  const location = useLocation()

  const navGroups = [
    {
      title: t.nav.groups.main,
      items: [
        { path: '/dashboard', icon: LayoutDashboard, label: t.nav.dashboard },
        { path: '/transactions', icon: ArrowLeftRight, label: t.nav.transactions },
        { path: '/budgets', icon: Wallet, label: t.nav.budgets },
        { path: '/goals', icon: Target, label: t.nav.goals },
      ],
    },
    {
      title: t.nav.groups.moneyManagement,
      items: [
        { path: '/save-mode', icon: ShieldCheck, label: t.nav.saveMode },
        { path: '/part-time', icon: Briefcase, label: t.nav.partTime },
        { path: '/recurring', icon: RepeatIcon, label: t.nav.recurring },
        { path: '/subscriptions', icon: CreditCard, label: t.nav.subscriptions },
        { path: '/calendar', icon: Calendar, label: t.nav.calendar },
      ],
    },
    {
      title: t.nav.groups.analytics,
      items: [
        { path: '/reports', icon: PieChart, label: t.nav.reports },
      ],
    },
    {
      title: t.nav.groups.tools,
      items: [
        { path: '/ai', icon: Bot, label: t.nav.coach },
        // Strictly shown ONLY in Taiwan mode
        ...(isTaiwan
          ? [{ path: '/lottery', icon: Ticket, label: t.nav.taiwanLottery }]
          : []),
      ],
    },
  ]

  return (
    <aside
      className={cn(
        'flex flex-col h-full bg-card border-r border-border',
        mobile ? 'w-72' : 'w-64'
      )}
      aria-label="Main navigation"
    >
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-white/[0.06]">
        <div className="flex items-center gap-2.5">
          <img
            src="/logo.jpg"
            alt="SpendWise AI"
            className="h-9 w-9 rounded-xl object-cover border border-white/10 shadow-sm"
          />
          <div>
            <p className="font-semibold text-sm tracking-tight leading-none text-foreground">
              SpendWise <span className="text-zinc-400 font-normal">AI</span>
            </p>
            <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground mt-1">
              {config.countryName} · {config.currencyCode}
            </p>
          </div>
        </div>
        {mobile && onClose && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
              onClose()
            }}
            onTouchEnd={(e) => {
              e.preventDefault()
              e.stopPropagation()
              onClose()
            }}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-foreground transition-all cursor-pointer border border-white/10 touch-manipulation"
            aria-label="Close menu"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto p-3 space-y-5">
        {navGroups.map((group) => (
          <div key={group.title} className="space-y-0.5">
            <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
              {group.title}
            </p>
            {group.items.map((item) => {
              const isActive =
                location.pathname === item.path ||
                (item.path !== '/dashboard' && location.pathname.startsWith(item.path))

              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={onClose}
                  className={cn(
                    'nav-item relative',
                    isActive && 'nav-item-active'
                  )}
                  aria-current={isActive ? 'page' : undefined}
                >
                  {isActive && (
                    <motion.div
                      layoutId="nav-indicator"
                      className="pointer-events-none absolute inset-0 rounded-lg bg-white/[0.06]"
                      transition={{ type: 'spring', stiffness: 500, damping: 32 }}
                    />
                  )}
                  <item.icon
                    className={cn(
                      'h-4 w-4 shrink-0',
                      isActive ? 'text-white' : 'text-zinc-400'
                    )}
                  />
                  <span className="truncate">{item.label}</span>
                  {item.path === '/ai' && (
                    <span className="ml-auto text-[9px] font-semibold uppercase tracking-widest px-1.5 py-0.5 rounded bg-white/[0.08] text-zinc-300 border border-white/10">
                      AI
                    </span>
                  )}
                </NavLink>
              )
            })}
          </div>
        ))}
      </nav>

      {/* Bottom section */}
      <div className="border-t border-white/[0.06] p-3 space-y-1">
        <button
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          className="nav-item w-full"
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
        >
          {theme === 'dark' ? (
            <Sun className="h-4 w-4 text-zinc-400" />
          ) : (
            <Moon className="h-4 w-4 text-zinc-400" />
          )}
          <span>{theme === 'dark' ? t.nav.lightMode : t.nav.darkMode}</span>
        </button>

        <NavLink to="/settings" onClick={onClose} className="nav-item">
          <Settings className="h-4 w-4 text-zinc-400" />
          <span>{t.nav.settings}</span>
        </NavLink>

        {/* User info */}
        <div className="flex items-center gap-2.5 rounded-xl p-2.5 mt-2 border border-white/[0.08] bg-white/[0.02]">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-xs font-semibold text-foreground shrink-0 border border-white/10">
            {profile?.display_name?.[0]?.toUpperCase() || 'U'}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{profile?.display_name || 'User'}</p>
            <p className="text-[11px] text-muted-foreground truncate">
              {config.flag} {config.currencyCode} {config.currencySymbol}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => signOut()}
            aria-label={t.nav.signOut}
            className="shrink-0"
          >
            <LogOut className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </aside>
  )
}
