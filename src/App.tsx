import { useEffect, lazy, Suspense } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuthStore } from '@/stores/authStore'
import { useUIStore } from '@/stores/uiStore'
import { useCountryStore } from '@/stores/countryStore'
import { fetchLiveExchangeRates } from '@/lib/currency'
import { configureNativeAutoTrack, flushNativePendingQueue, isNativeAndroid } from '@/lib/nativeAutoTrack'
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
  const countryCode = useCountryStore((s) => s.countryCode)
  const syncFromProfile = useCountryStore((s) => s.syncFromProfile)

  // Initialize theme and fetch live exchange rates
  useEffect(() => {
    setTheme(theme)
    fetchLiveExchangeRates()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Initialize Supabase auth session
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session as any)
      if (session?.user?.id) {
        if (isNativeAndroid()) {
          configureNativeAutoTrack({ userId: session.user.id }).then(() => {
            flushNativePendingQueue()
          })
        }
        fetchProfile(session.user.id).then(() => {
          const p = useAuthStore.getState().profile
          syncFromProfile(p?.currency, p?.locale)
        })
      }
      useAuthStore.setState({ loading: false, initialized: true })
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session as any)
      if (session?.user?.id) {
        if (isNativeAndroid()) {
          configureNativeAutoTrack({ userId: session.user.id }).then(() => {
            flushNativePendingQueue()
          })
        }
        fetchProfile(session.user.id).then(() => {
          const p = useAuthStore.getState().profile
          syncFromProfile(p?.currency, p?.locale)
        })
      }
      useAuthStore.setState({ loading: false, initialized: true })
    })

    return () => subscription.unsubscribe()
  }, [setSession, fetchProfile, syncFromProfile])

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
                    <Route
                      path="/lottery"
                      element={
                        countryCode === 'TW' ? (
                          <TaiwanLotteryPage />
                        ) : (
                          <Navigate to="/dashboard" replace />
                        )
                      }
                    />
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
