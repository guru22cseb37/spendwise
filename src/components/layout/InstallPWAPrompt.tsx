import { useState } from 'react'
import { Download, Share, X, Smartphone } from 'lucide-react'
import { usePWAInstall } from '@/hooks/usePWAInstall'
import { Button } from '@/components/ui/button'

const DISMISS_KEY = 'spendwise_pwa_banner_dismissed_v1'

export function InstallPWAPrompt() {
  const { canInstall, isIOS, isStandalone, promptInstall } = usePWAInstall()
  const [dismissed, setDismissed] = useState(() => {
    try {
      const raw = localStorage.getItem(DISMISS_KEY)
      if (!raw) return false
      return Date.now() - Number(raw) < 7 * 24 * 60 * 60 * 1000
    } catch {
      return false
    }
  })

  if (isStandalone || dismissed) return null
  if (!canInstall && !isIOS) return null

  const handleDismiss = () => {
    setDismissed(true)
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()))
    } catch {}
  }

  return (
    <div className="mx-4 mt-3 md:mx-6 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
          <Smartphone className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-semibold text-foreground truncate">
            Install SpendWise on your phone
          </p>
          {isIOS && !canInstall ? (
            <p className="text-[11px] text-muted-foreground flex items-center gap-1 flex-wrap">
              Tap <Share className="h-3 w-3 inline text-primary" /> Share then{' '}
              <strong className="text-foreground">Add to Home Screen</strong>
            </p>
          ) : (
            <p className="text-[11px] text-muted-foreground truncate">
              Fast offline-ready app icon, full-screen mobile view
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {canInstall && (
          <Button
            size="sm"
            onClick={promptInstall}
            className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white rounded-full gap-1.5"
          >
            <Download className="h-3.5 w-3.5" />
            Install
          </Button>
        )}
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss install prompt"
          className="p-1.5 text-muted-foreground hover:text-foreground rounded-lg"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}
