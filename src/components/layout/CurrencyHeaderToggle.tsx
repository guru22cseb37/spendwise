import { useState } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Check, ChevronDown, Globe, X } from 'lucide-react'
import { useUIStore } from '@/stores/uiStore'
import { useLocalization } from '@/stores/countryStore'
import { CountryCode, LanguageCode, COUNTRY_CONFIGS } from '@/lib/localization'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export function CurrencyHeaderToggle() {
  const { addToast } = useUIStore()
  const {
    countryCode,
    language,
    config,
    isTaiwan,
    setCountry,
    setLanguage,
  } = useLocalization()
  const [openModal, setOpenModal] = useState(false)

  const handleSelectCountry = async (next: CountryCode) => {
    if (next === countryCode) {
      setOpenModal(false)
      return
    }
    await setCountry(next)
    const cfg = COUNTRY_CONFIGS[next]
    addToast({
      title: next === 'IN' ? 'India · INR ₹' : 'Taiwan · TWD NT$',
      description:
        next === 'IN'
          ? 'Region switched to India. Displaying INR and English only.'
          : `Region switched to Taiwan. Displaying ${cfg.currencyCode} (${cfg.currencySymbol}).`,
      variant: 'success',
      duration: 2800,
    })
    setOpenModal(false)
  }

  const handleSelectLanguage = async (nextLang: LanguageCode) => {
    await setLanguage(nextLang)
    addToast({
      title: nextLang === 'zh-TW' ? '已切換為繁體中文' : 'Language set to English',
      variant: 'default',
      duration: 2200,
    })
  }

  const modal = (
    <AnimatePresence>
      {openModal && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
          onClick={() => setOpenModal(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Region and Currency"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-white/15 bg-[#0d1017] p-6 shadow-2xl space-y-5"
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.06] border border-white/10 text-zinc-100">
                  <Globe className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-semibold text-sm text-zinc-100">Region &amp; Currency</h3>
                  <p className="text-xs text-zinc-400">
                    Historical transaction amounts are never altered.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpenModal(false)}
                aria-label="Close"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.08] transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              {(['IN', 'TW'] as CountryCode[]).map((code) => {
                const cfg = COUNTRY_CONFIGS[code]
                const selected = countryCode === code
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => handleSelectCountry(code)}
                    className={cn(
                      'w-full text-left p-4 rounded-xl border transition-all flex items-center justify-between gap-3',
                      selected
                        ? 'bg-white/[0.09] border-white/30 text-zinc-100'
                        : 'bg-white/[0.02] border-white/10 text-zinc-400 hover:bg-white/[0.06] hover:border-white/20 hover:text-zinc-100'
                    )}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span
                        className={cn(
                          'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border text-xs font-bold tracking-wider',
                          selected
                            ? 'bg-white text-black border-white'
                            : 'bg-white/[0.05] text-zinc-200 border-white/15'
                        )}
                      >
                        {code}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-zinc-100 tracking-wide">
                          {cfg.countryName.toUpperCase()}
                        </p>
                        <p className="text-xs text-zinc-400 mt-0.5 truncate">
                          {cfg.currencyCode} {cfg.currencySymbol} ·{' '}
                          {code === 'IN' ? 'English (en-IN)' : 'Traditional Chinese / English'}
                        </p>
                      </div>
                    </div>
                    {selected ? (
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-black">
                        <Check className="h-3.5 w-3.5" />
                      </span>
                    ) : (
                      <span className="h-6 w-6 shrink-0 rounded-full border border-white/20" />
                    )}
                  </button>
                )
              })}
            </div>

            {isTaiwan && (
              <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-3">
                <span className="text-xs text-zinc-400">Display Language</span>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant={language === 'en' ? 'default' : 'outline'}
                    className="h-8 text-xs"
                    onClick={() => handleSelectLanguage('en')}
                  >
                    English
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={language === 'zh-TW' ? 'default' : 'outline'}
                    className="h-8 text-xs"
                    onClick={() => handleSelectLanguage('zh-TW')}
                  >
                    繁體中文
                  </Button>
                </div>
              </div>
            )}

            <div className="flex justify-end pt-1">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setOpenModal(false)}
                className="text-xs px-4"
              >
                Done
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )

  return (
    <>
      <div className="flex items-center gap-2">
        {/* Global Country & Currency Pill — strictly market-isolated */}
        <button
          type="button"
          onClick={() => setOpenModal(true)}
          aria-label="Select country and currency"
          className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/15 transition-all active:scale-[0.98] text-foreground"
        >
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/10 text-zinc-100 leading-none tracking-wider">
            {countryCode}
          </span>
          <span className="tracking-wide uppercase text-[11px] font-semibold">
            {config.countryName} · {config.currencyCode} {config.currencySymbol}
          </span>
          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
        </button>

        {/* Taiwan-only language toggle (never rendered in India mode) */}
        {isTaiwan && (
          <div className="hidden sm:flex items-center rounded-lg border border-white/15 bg-white/[0.04] p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => handleSelectLanguage('en')}
              className={cn(
                'px-2 py-0.5 rounded-md transition-colors font-medium',
                language === 'en'
                  ? 'bg-white text-black'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => handleSelectLanguage('zh-TW')}
              className={cn(
                'px-2 py-0.5 rounded-md transition-colors font-medium',
                language === 'zh-TW'
                  ? 'bg-white text-black'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              繁中
            </button>
          </div>
        )}
      </div>

      {/* Render modal via portal so it centers cleanly over the entire viewport */}
      {typeof document !== 'undefined' ? createPortal(modal, document.body) : null}
    </>
  )
}
