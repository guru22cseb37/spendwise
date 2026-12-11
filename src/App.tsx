import { useEffect, lazy, Suspense } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuthStore } from '@/stores/authStore'
import { useUIStore } from '@/stores/uiStore'
import { useCurrencyStore } from '@/stores/currencyStore'
import {
  clearSessionSecurity,
  isSessionExpired,
  recordSessionStart,
  touchSessionActivity,
} from '@/lib/security'
import { supabase } from '@/lib/supabase'
import { AppShell } from '@/components/layout/AppShell'
import { LoadingScreen } from '@/components/layout/LoadingScreen'
import { Toaster } from '@/components/ui/Toaster'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'

// Lazy-loaded pages for performance
const AuthPage = lazy(() => import('@/pages/AuthPage'))
const DashboardPage = lazy(() => import('@/pages/DashboardPage'))
const TransactionsPage = lazy(() => import('@/pages/TransactionsPage'))
const BudgetsPage = lazy(() => import('@/pages/BudgetsPage'))
const GoalsPage = lazy(() => import('@/pages/GoalsPage'))
const SaveModePage = lazy(() => import('@/pages/SaveModePage'))
const CalendarPage = lazy(() => import('@/pages/CalendarPage'))
const SubscriptionsPage = lazy(() => import('@/pages/SubscriptionsPage'))
const PartTimeIncomePage = lazy(() => import('@/pages/PartTimeIncomePage'))
const ReportsPage = lazy(() => import('@/pages/ReportsPage'))
const AIAssistantPage = lazy(() => import('@/pages/AIAssistantPage'))
const RecurringPage = lazy(() => import('@/pages/RecurringPage'))
const TaiwanLotteryPage = lazy(() => import('@/pages/TaiwanLotteryPage'))
const SettingsPage = lazy(() => import('@/pages/SettingsPage'))

function App() {
  const { setSession, fetchProfile, loading, initialized } = useAuthStore()
  const { theme, setTheme } = useUIStore()

  // Initialize theme
  useEffect(() => {
    setTheme(theme)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Initialize Supabase auth session, enforce strict session timings & refresh live daily rates
  useEffect(() => {
    useCurrencyStore.getState().refreshRates(false)

    const enforceExpiryIfNeeded = async () => {
      const { user, signOut } = useAuthStore.getState()
      if (!user) return false
      const { expired, reason } = isSessionExpired()
      if (expired) {
        await signOut()
        useUIStore.getState().addToast({
          title: 'Session Expired',
          description:
            reason === 'max_age'
              ? 'Your 12-hour session limit was reached. Please sign in again.'
              : 'You were signed out due to inactivity for your security.',
          variant: 'warning',
          duration: 6000,
        })
        return true
      }
      return false
    }

    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session?.user?.id) {
        const { expired } = isSessionExpired()
        if (expired) {
          clearSessionSecurity()
          await supabase.auth.signOut()
          setSession(null)
        } else {
          recordSessionStart(session.user.id)
          setSession(session as any)
          fetchProfile(session.user.id)
        }
      } else {
        setSession(null)
      }
      useAuthStore.setState({ loading: false, initialized: true })
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' && session?.user?.id) {
        recordSessionStart(session.user.id)
      } else if (event === 'SIGNED_OUT') {
        clearSessionSecurity()
      }
      setSession(session as any)
      if (session?.user?.id) {
        fetchProfile(session.user.id)
        useCurrencyStore.getState().refreshRates(true)
      }
      useAuthStore.setState({ loading: false, initialized: true })
    })

    const onActivity = () => touchSessionActivity()
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        enforceExpiryIfNeeded()
      }
    }

    window.addEventListener('pointerdown', onActivity, { passive: true })
    window.addEventListener('keydown', onActivity, { passive: true })
    window.addEventListener('touchstart', onActivity, { passive: true })
    document.addEventListener('visibilitychange', onVisibility)
    const intervalId = window.setInterval(enforceExpiryIfNeeded, 30000)

    return () => {
      subscription.unsubscribe()
      window.removeEventListener('pointerdown', onActivity)
      window.removeEventListener('keydown', onActivity)
      window.removeEventListener('touchstart', onActivity)
      document.removeEventListener('visibilitychange', onVisibility)
      window.clearInterval(intervalId)
    }
  }, [setSession, fetchProfile])

  if (loading || !initialized) {
    return <LoadingScreen />
  }

  return (
    <>
      <Suspense fallback={<LoadingScreen />}>
        <Routes>
          <Route path="/auth/*" element={<AuthPage />} />
          <Route
            path="/*"
            element={
              <ProtectedRoute>
                <AppShell>
                  <Routes>
                    <Route path="/" element={<Navigate to="/dashboard" replace />} />
                    <Route path="/dashboard" element={<DashboardPage />} />
                    <Route path="/transactions" element={<TransactionsPage />} />
                    <Route path="/budgets" element={<BudgetsPage />} />
                    <Route path="/goals" element={<GoalsPage />} />
                    <Route path="/save-mode" element={<SaveModePage />} />
                    <Route path="/calendar" element={<CalendarPage />} />
                    <Route path="/subscriptions" element={<SubscriptionsPage />} />
                    <Route path="/part-time" element={<PartTimeIncomePage />} />
                    <Route path="/lottery" element={<TaiwanLotteryPage />} />
                    <Route path="/reports" element={<ReportsPage />} />
                    <Route path="/ai" element={<AIAssistantPage />} />
                    <Route path="/recurring" element={<RecurringPage />} />
                    <Route path="/settings" element={<SettingsPage />} />
                    <Route path="*" element={<Navigate to="/dashboard" replace />} />
                  </Routes>
                </AppShell>
              </ProtectedRoute>
            }
          />
        </Routes>
      </Suspense>
      <Toaster />
      <ConfirmDialog />
    </>
  )
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user } = useAuthStore()
  if (!user) {
    return <Navigate to="/auth/login" replace />
  }
  return <>{children}</>
}

export default App
