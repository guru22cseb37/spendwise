import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Check, ChevronDown, Globe } from 'lucide-react'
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

  return (
    <>
      <div className="flex items-center gap-2">
        {/* Global Country & Currency Pill — strictly market-isolated */}
        <button
          type="button"
          onClick={() => setOpenModal(true)}
          aria-label="Select country and currency"
          className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg bg-card hover:bg-white/[0.06] border border-white/10 transition-all active:scale-[0.98] text-foreground"
        >
          <span className="text-sm leading-none">{config.flag}</span>
          <span className="tracking-wide uppercase text-[11px] font-semibold">
            {config.countryName} · {config.currencyCode} {config.currencySymbol}
          </span>
          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
        </button>

        {/* Taiwan-only language toggle (never rendered in India mode) */}
        {isTaiwan && (
          <div className="hidden sm:flex items-center rounded-lg border border-white/10 bg-card p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => handleSelectLanguage('en')}
              className={cn(
                'px-2 py-0.5 rounded-md transition-colors font-medium',
                language === 'en'
                  ? 'bg-white/15 text-foreground'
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
                  ? 'bg-white/15 text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              繁中
            </button>
          </div>
        )}
      </div>

      {/* Black Label Country Selector Modal */}
      <AnimatePresence>
        {openModal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
            onClick={() => setOpenModal(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.18 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-card border border-white/10 w-full max-w-md rounded-2xl p-6 shadow-2xl space-y-5"
            >
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.06] border border-white/10 text-foreground">
                    <Globe className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-sm text-foreground">Region &amp; Currency</h3>
                    <p className="text-xs text-muted-foreground">
                      Historical transaction amounts are never altered.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOpenModal(false)}
                  className="text-muted-foreground hover:text-foreground text-sm p-1 rounded-md"
                >
                  ✕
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
                        'w-full text-left p-4 rounded-xl border transition-all flex items-center justify-between',
                        selected
                          ? 'bg-white/[0.08] border-white/25 text-foreground'
                          : 'bg-white/[0.02] border-white/10 text-muted-foreground hover:bg-white/[0.05] hover:text-foreground'
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-2xl leading-none">{cfg.flag}</span>
                        <div>
                          <p className="text-sm font-semibold text-foreground tracking-wide">
                            {cfg.countryName.toUpperCase()}
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {cfg.currencyCode} {cfg.currencySymbol} ·{' '}
                            {code === 'IN' ? 'English (en-IN)' : 'Traditional Chinese / English'}
                          </p>
                        </div>
                      </div>
                      {selected && (
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-black">
                          <Check className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>

              {isTaiwan && (
                <div className="pt-3 border-t border-white/10 flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">Display Language</span>
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm"
                      variant={language === 'en' ? 'default' : 'outline'}
                      className="h-7 text-xs"
                      onClick={() => handleSelectLanguage('en')}
                    >
                      English
                    </Button>
                    <Button
                      size="sm"
                      variant={language === 'zh-TW' ? 'default' : 'outline'}
                      className="h-7 text-xs"
                      onClick={() => handleSelectLanguage('zh-TW')}
                    >
                      繁體中文
                    </Button>
                  </div>
                </div>
              )}

              <div className="flex justify-end pt-1">
                <Button size="sm" variant="outline" onClick={() => setOpenModal(false)} className="text-xs">
                  Done
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  )
}
