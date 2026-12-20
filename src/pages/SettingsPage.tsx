import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@/lib/zodResolver'
import { motion } from 'framer-motion'
import { User, Palette, Shield, Download, Trash2, ChevronRight, Sparkles, Key } from 'lucide-react'
import { useAuthStore } from '@/stores/authStore'
import { useUIStore } from '@/stores/uiStore'
import { useOpeningBalanceStore } from '@/stores/openingBalanceStore'
import { useLocalization } from '@/stores/countryStore'
import { COUNTRY_CONFIGS, CountryCode } from '@/lib/localization'
import { convertMinor, formatMoney } from '@/lib/smartMoneyEngine'
import { profileFormSchema, ProfileFormValues } from '@/lib/schemas'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { fromMinorUnits } from '@/lib/calculations'
import { getGroqApiKey, setCustomGroqApiKey } from '@/lib/groq'
import {
  AutoTrackStatus,
  configureNativeAutoTrack,
  flushNativePendingQueue,
  getDefaultWebhookUrl,
  getNativeAutoTrackStatus,
  getSavedWebhookSecret,
  isNativeAndroid,
  openNativeNotificationSettings,
  requestNativeSmsPermissions,
} from '@/lib/nativeAutoTrack'

export default function SettingsPage() {
  const { profile, updateProfile, signOut } = useAuthStore()
  const { theme, setTheme, addToast, showConfirm } = useUIStore()
  const { countryCode, language, config, isTaiwan, setCountry, setLanguage } = useLocalization()
  const [saveLoading, setSaveLoading] = useState(false)
  const [groqKey, setGroqKey] = useState(getGroqApiKey())

  const { register, handleSubmit, setValue, formState: { errors } } = useForm<ProfileFormValues>({
    resolver: zodResolver<ProfileFormValues>(profileFormSchema),
    defaultValues: {
      display_name: profile?.display_name || '',
      currency: config.currencyCode,
      locale: config.getLocale(language),
      opening_balance: String(fromMinorUnits(profile?.opening_balance_minor || 0)),
      theme: profile?.theme || 'dark',
      ai_consent: profile?.ai_consent || false,
    },
  })

  const onSubmit = async (values: ProfileFormValues) => {
    setSaveLoading(true)
    try {
      if (groqKey) {
        setCustomGroqApiKey(groqKey)
      }

      const openingBalanceParts = values.opening_balance.replace(/,/g, '').split('.')
      const openingBalanceMinor = parseInt(openingBalanceParts[0]) * 100 +
        parseInt((openingBalanceParts[1] || '').padEnd(2, '0').slice(0, 2))

      await updateProfile({
        display_name: values.display_name,
        currency: values.currency,
        locale: values.locale,
        opening_balance_minor: openingBalanceMinor,
        theme: values.theme,
        ai_consent: values.ai_consent,
      })

      setTheme(values.theme)
      addToast({ title: 'Settings saved', variant: 'success' })
    } catch (err) {
      addToast({ title: 'Failed to save settings', variant: 'destructive' })
    } finally {
      setSaveLoading(false)
    }
  }

  const handleDeleteAccount = () => {
    showConfirm({
      title: 'Delete account',
      description:
        'This will permanently delete your account and all your financial data. This action cannot be undone.',
      confirmLabel: 'Delete account',
      destructive: true,
      onConfirm: async () => {
        addToast({
          title: 'Account deletion requested',
          description: 'Please contact support to complete account deletion.',
          variant: 'warning',
        })
      },
    })
  }

  return (
    <div className="w-full p-4 sm:p-5 lg:p-6 space-y-6 pb-24 md:pb-8 max-w-3xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Manage your account and preferences
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* Profile */}
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <User className="h-4 w-4 text-primary" />
                <CardTitle className="text-base">Profile</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="display_name" className="mb-1.5 block">Display Name</Label>
                <Input id="display_name" {...register('display_name')} />
                {errors.display_name && (
                  <p className="text-xs text-destructive mt-1">{errors.display_name.message}</p>
                )}
              </div>

              <div>
                <Label htmlFor="opening_balance" className="mb-1.5 block">Opening Balance</Label>
                <Input
                  id="opening_balance"
                  type="text"
                  inputMode="decimal"
                  startIcon={<span className="text-sm">{config.currencySymbol}</span>}
                  {...register('opening_balance')}
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Your balance before any recorded transactions
                </p>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Preferences */}
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Palette className="h-4 w-4 text-primary" />
                <CardTitle className="text-base">Preferences</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label className="mb-2 block">Country &amp; Region</Label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(['IN', 'TW'] as CountryCode[]).map((code) => {
                    const cfg = COUNTRY_CONFIGS[code]
                    const selected = countryCode === code
                    return (
                      <button
                        key={code}
                        type="button"
                        onClick={async () => {
                          await setCountry(code)
                          setValue('currency', cfg.currencyCode)
                          setValue('locale', cfg.getLocale(code === 'IN' ? 'en' : language))
                          addToast({
                            title: `${cfg.flag} ${cfg.countryName} · ${cfg.currencyCode}`,
                            description: 'Region preference saved.',
                            variant: 'success',
                          })
                        }}
                        className={`text-left rounded-xl border p-3 transition-all ${
                          selected
                            ? 'bg-white/[0.08] border-white/25 text-foreground'
                            : 'bg-white/[0.02] border-white/10 text-muted-foreground hover:bg-white/[0.05]'
                        }`}
                      >
                        <div className="flex items-center gap-2 font-semibold text-sm text-foreground">
                          <span>{cfg.flag}</span>
                          <span>{cfg.countryName}</span>
                        </div>
                        <p className="text-[11px] text-muted-foreground mt-1">
                          {cfg.currencyCode} {cfg.currencySymbol} · {code === 'IN' ? 'English' : '繁體中文 / English'}
                        </p>
                      </button>
                    )
                  })}
                </div>
              </div>

              {isTaiwan && (
                <div>
                  <Label className="mb-2 block">Display Language (Taiwan)</Label>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant={language === 'en' ? 'default' : 'outline'}
                      onClick={() => setLanguage('en')}
                    >
                      English
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={language === 'zh-TW' ? 'default' : 'outline'}
                      onClick={() => setLanguage('zh-TW')}
                    >
                      繁體中文
                    </Button>
                  </div>
                </div>
              )}

              <div>
                <Label htmlFor="currency" className="mb-1.5 block">Currency</Label>
                <Select
                  value={config.currencyCode}
                  onValueChange={val => setValue('currency', val)}
                >
                  <SelectTrigger id="currency">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {isTaiwan ? (
                      <SelectItem value="TWD">🇹🇼 NT$ New Taiwan Dollar (TWD)</SelectItem>
                    ) : (
                      <SelectItem value="INR">🇮🇳 ₹ Indian Rupee (INR)</SelectItem>
                    )}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="theme-select" className="mb-1.5 block">Theme</Label>
                <Select
                  onValueChange={val => setValue('theme', val as 'dark' | 'light' | 'system')}
                  defaultValue={profile?.theme || 'dark'}
                >
                  <SelectTrigger id="theme-select">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="dark">Dark (Black Label)</SelectItem>
                    <SelectItem value="light">Light</SelectItem>
                    <SelectItem value="system">System default</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Privacy */}
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-primary" />
                <CardTitle className="text-base">Privacy & AI</CardTitle>
                <CardDescription className="mt-1 text-xs">
                  Control what data is shared with the AI provider
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 rounded border-border accent-primary"
                  {...register('ai_consent')}
                />
                <div>
                  <p className="text-sm font-medium">
                    {isTaiwan
                      ? 'Enable AI Financial Coach & Taiwan Savings Strategist'
                      : 'Enable AI Financial Coach'}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {isTaiwan
                      ? 'Empowers SpendWise AI to analyze your TWD spending and provide personalized saving insights for Taiwan.'
                      : 'Empowers SpendWise AI to analyze your INR spending, budgets, and savings goals with personalized financial insights.'}
                  </p>
                </div>
              </label>

              <div className="pt-2 border-t border-border space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="groq-key" className="text-xs font-medium flex items-center gap-1.5">
                    <Key className="h-3.5 w-3.5 text-primary" /> Groq API Key
                  </Label>
                  <span className="text-[11px] font-medium text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full flex items-center gap-1">
                    <Sparkles className="h-3 w-3" /> Connected (Ultra-Fast 120B AI)
                  </span>
                </div>
                <Input
                  id="groq-key"
                  type="password"
                  placeholder="gsk_..."
                  value={groqKey}
                  onChange={e => setGroqKey(e.target.value)}
                  className="font-mono text-xs"
                />
                <p className="text-[11px] text-muted-foreground">
                  {isTaiwan
                    ? 'Using your Groq API key for instant financial advice and TWD spending summaries.'
                    : 'Using your Groq API key for instant financial advice, budgeting tips, and INR spending summaries.'}
                </p>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Save button */}
        <Button type="submit" loading={saveLoading} className="w-full sm:w-auto">
          Save Settings
        </Button>
      </form>

      {/* Opening Balance Configuration */}
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12 }}>
        <OpeningBalanceCard />
      </motion.div>

      {/* Auto SMS / UPI Tracking (Android MacroDroid Webhook) */}
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.14 }}>
        <AutoSmsWebhookCard />
      </motion.div>

      {/* Danger zone */}
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
        <Card className="border-destructive/30">
          <CardHeader>
            <CardTitle className="text-base text-destructive">Danger Zone</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Sign out</p>
                <p className="text-xs text-muted-foreground">Sign out of your account on this device</p>
              </div>
              <Button variant="outline" size="sm" onClick={() => signOut()}>
                Sign out
              </Button>
            </div>
            <div className="border-t border-border pt-3 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-destructive">Delete account</p>
                <p className="text-xs text-muted-foreground">Permanently delete all your data</p>
              </div>
              <Button variant="destructive" size="sm" onClick={handleDeleteAccount} className="gap-1.5">
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </Button>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  )
}

function OpeningBalanceCard() {
  const { addToast } = useUIStore()
  const { config: marketConfig, currencyCode } = useLocalization()
  const { config, saveOpeningBalance, resetOpeningBalance } = useOpeningBalanceStore()
  const activeCurrency = currencyCode

  const [amount, setAmount] = useState(() => String(config.amount_minor / 100))
  const [date, setDate] = useState(config.date)
  const [accountName, setAccountName] = useState(config.account_name)
  const [notes, setNotes] = useState(config.notes)

  const handleSave = () => {
    const num = Number(amount)
    if (Number.isNaN(num) || num < 0) return
    saveOpeningBalance({
      amount_minor: Math.round(num * 100),
      currency: activeCurrency,
      date,
      account_name: accountName.trim(),
      notes: notes.trim(),
    })
    addToast({
      title: 'Opening Balance Saved',
      description: `Set to ${formatMoney(Math.round(num * 100), activeCurrency)} as of ${date}.`,
      variant: 'success',
    })
  }

  const handleReset = () => {
    if (!window.confirm('Reset opening balance to 0?')) return
    resetOpeningBalance()
    setAmount('0')
    setAccountName('')
    setNotes('')
    addToast({ title: 'Opening Balance Reset', variant: 'default' })
  }

  const displayMinor = convertMinor(config.amount_minor, config.currency, activeCurrency)

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Opening Balance</CardTitle>
        <CardDescription>
          Initial account balance before tracking in SpendWise AI (not counted as monthly income).
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <Label className="text-xs">Opening Balance Amount ({activeCurrency})</Label>
            <Input
              type="number"
              step="0.01"
              className="mt-1"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
          <div>
            <Label className="text-xs">Opening Balance Date</Label>
            <Input
              type="date"
              className="mt-1"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <Label className="text-xs">Account Name (optional)</Label>
            <Input
              placeholder="e.g. HDFC Savings"
              className="mt-1"
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
            />
          </div>
          <div>
            <Label className="text-xs">Notes (optional)</Label>
            <Input
              placeholder="Initial balance note"
              className="mt-1"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>
        {config.amount_minor > 0 && (
          <p className="text-xs text-muted-foreground">
            Saved in {config.currency}: {formatMoney(config.amount_minor, config.currency)}
            {config.currency !== marketConfig.currencyCode && (
              <> · Displayed in {marketConfig.currencyCode}: {formatMoney(displayMinor, marketConfig.currencyCode)}</>
            )}
          </p>
        )}
        <div className="flex items-center gap-2 pt-1">
          <Button type="button" onClick={handleSave} className="bg-emerald-600 hover:bg-emerald-700 text-white">
            Save Opening Balance
          </Button>
          <Button type="button" variant="outline" onClick={handleReset}>
            Reset
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

function AutoSmsWebhookCard() {
  const { user } = useAuthStore()
  const { addToast } = useUIStore()
  const nativeAndroid = isNativeAndroid()
  const defaultUrl = getDefaultWebhookUrl()
  const webhookUrl = defaultUrl || 'https://<your-project>.supabase.co/functions/v1/sms-webhook'

  const [secret, setSecret] = useState(() => getSavedWebhookSecret())
  const [status, setStatus] = useState<AutoTrackStatus | null>(null)
  const [saving, setSaving] = useState(false)

  const refreshStatus = async () => {
    const s = await getNativeAutoTrackStatus()
    setStatus(s)
  }

  useState(() => {
    if (nativeAndroid) {
      refreshStatus()
    }
  })

  const copy = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value)
      addToast({ title: `${label} copied`, variant: 'success', duration: 2000 })
    } catch {
      addToast({ title: 'Copy failed', variant: 'warning' })
    }
  }

  const handleSaveNativeConfig = async () => {
    if (!user?.id) {
      addToast({ title: 'Sign in first', variant: 'warning' })
      return
    }
    setSaving(true)
    const ok = await configureNativeAutoTrack({
      userId: user.id,
      webhookUrl,
      webhookSecret: secret,
      enabled: true,
    })
    setSaving(false)
    await refreshStatus()
    addToast({
      title: ok ? 'Auto-Tracking Activated' : 'Saved Locally',
      description: ok
        ? 'Bank SMS & UPI notifications will now sync automatically in the background.'
        : 'Open inside the SpendWise Android APK to enable background SMS & notification tracking.',
      variant: ok ? 'success' : 'default',
    })
  }

  const handleRequestSms = async () => {
    const granted = await requestNativeSmsPermissions()
    await refreshStatus()
    addToast({
      title: granted ? 'SMS Permission Granted' : 'Permission Denied',
      description: granted
        ? 'Bank SMS messages will be tracked automatically.'
        : 'Enable SMS permission in Android Settings to auto-track bank alerts.',
      variant: granted ? 'success' : 'warning',
    })
  }

  const handleFlush = async () => {
    const res = await flushNativePendingQueue()
    await refreshStatus()
    addToast({
      title: `Synced ${res.flushed} queued transaction${res.flushed === 1 ? '' : 's'}`,
      description: res.remaining > 0 ? `${res.remaining} still pending retry.` : 'Queue is clear.',
      variant: 'success',
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          {nativeAndroid
            ? 'Native SMS & UPI Auto-Tracking'
            : 'Automatic UPI / Bank SMS Sync (Android APK)'}
        </CardTitle>
        <CardDescription>
          {nativeAndroid
            ? 'SpendWise reads bank SMS & GPay / PhonePe / Paytm notifications directly in the background and logs them to Supabase.'
            : 'Install the SpendWise Android APK (Capacitor) for built-in background SMS & UPI notification tracking — no extra app needed.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        {nativeAndroid && status && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Bank SMS</p>
              <p className="font-semibold mt-0.5 text-foreground">
                {status.smsPermission ? 'Active' : 'Not Allowed'}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">UPI Alerts</p>
              <p className="font-semibold mt-0.5 text-foreground">
                {status.notificationPermission ? 'Active' : 'Not Allowed'}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Offline Queue</p>
              <p className="font-semibold mt-0.5 text-foreground">
                {status.pendingCount} pending
              </p>
            </div>
          </div>
        )}

        <div>
          <Label className="text-xs">Webhook URL</Label>
          <div className="flex gap-2 mt-1">
            <Input readOnly value={webhookUrl} className="font-mono text-[11px]" />
            <Button type="button" variant="outline" size="sm" onClick={() => copy('Webhook URL', webhookUrl)}>
              Copy
            </Button>
          </div>
        </div>

        <div>
          <Label className="text-xs">Webhook Secret (SMS_WEBHOOK_SECRET)</Label>
          <div className="flex gap-2 mt-1">
            <Input
              type="password"
              placeholder="Enter your Supabase SMS_WEBHOOK_SECRET"
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
              className="font-mono text-[11px]"
            />
            <Button type="button" size="sm" disabled={saving} onClick={handleSaveNativeConfig}>
              {saving ? 'Saving...' : 'Activate'}
            </Button>
          </div>
        </div>

        <div>
          <Label className="text-xs">Your User ID</Label>
          <div className="flex gap-2 mt-1">
            <Input readOnly value={user?.id || 'Sign in to view ID'} className="font-mono text-[11px]" />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!user?.id}
              onClick={() => user?.id && copy('User ID', user.id)}
            >
              Copy
            </Button>
          </div>
        </div>

        {nativeAndroid && (
          <div className="flex flex-wrap gap-2 pt-1">
            <Button type="button" variant="outline" size="sm" onClick={handleRequestSms}>
              Grant SMS Permission
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => openNativeNotificationSettings()}>
              Open Notification Access
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={handleFlush}>
              Sync Offline Queue
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={refreshStatus}>
              Refresh Status
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
