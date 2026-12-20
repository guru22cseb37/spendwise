/**
 * SpendWise AI — Native Android Auto-Track Bridge (Capacitor)
 * Safe no-op on web/PWA/Vercel builds.
 * On the native Android APK, connects React to AutoTrackPlugin.kt
 * (SMS BroadcastReceiver + GPay/PhonePe/Paytm NotificationListenerService).
 */

import { Capacitor, registerPlugin } from '@capacitor/core'

export interface AutoTrackStatus {
  isNative: boolean
  smsPermission: boolean
  notificationPermission: boolean
  enabled: boolean
  pendingCount: number
  webhookUrl: string
}

interface AutoTrackPluginInterface {
  configure(options: {
    userId: string
    webhookUrl: string
    webhookSecret: string
    enabled: boolean
  }): Promise<{ ok: boolean }>
  getStatus(): Promise<Omit<AutoTrackStatus, 'isNative'>>
  requestPermissions(): Promise<{ smsPermission: boolean }>
  openNotificationSettings(): Promise<void>
  flushPendingQueue(): Promise<{ flushed: number; remaining: number }>
}

const AutoTrack = registerPlugin<AutoTrackPluginInterface>('AutoTrack')

export const AUTO_TRACK_SECRET_STORAGE_KEY = 'spendwise_sms_webhook_secret_v1'

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android'
}

export function getDefaultWebhookUrl(): string {
  const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '')
  return supabaseUrl
    ? `${supabaseUrl}/functions/v1/sms-webhook`
    : ''
}

export function getSavedWebhookSecret(): string {
  try {
    return localStorage.getItem(AUTO_TRACK_SECRET_STORAGE_KEY) || ''
  } catch {
    return ''
  }
}

export function saveWebhookSecret(secret: string): void {
  try {
    localStorage.setItem(AUTO_TRACK_SECRET_STORAGE_KEY, secret.trim())
  } catch {}
}

export async function configureNativeAutoTrack(options: {
  userId: string
  webhookUrl?: string
  webhookSecret?: string
  enabled?: boolean
}): Promise<boolean> {
  if (!isNativeAndroid()) return false
  const webhookUrl = options.webhookUrl || getDefaultWebhookUrl()
  const webhookSecret = options.webhookSecret ?? getSavedWebhookSecret()
  if (options.webhookSecret !== undefined) {
    saveWebhookSecret(options.webhookSecret)
  }
  try {
    const res = await AutoTrack.configure({
      userId: options.userId,
      webhookUrl,
      webhookSecret,
      enabled: options.enabled ?? true,
    })
    return Boolean(res?.ok)
  } catch {
    return false
  }
}

export async function getNativeAutoTrackStatus(): Promise<AutoTrackStatus> {
  if (!isNativeAndroid()) {
    return {
      isNative: false,
      smsPermission: false,
      notificationPermission: false,
      enabled: false,
      pendingCount: 0,
      webhookUrl: getDefaultWebhookUrl(),
    }
  }
  try {
    const status = await AutoTrack.getStatus()
    return { isNative: true, ...status }
  } catch {
    return {
      isNative: true,
      smsPermission: false,
      notificationPermission: false,
      enabled: false,
      pendingCount: 0,
      webhookUrl: getDefaultWebhookUrl(),
    }
  }
}

export async function requestNativeSmsPermissions(): Promise<boolean> {
  if (!isNativeAndroid()) return false
  try {
    const res = await AutoTrack.requestPermissions()
    return Boolean(res?.smsPermission)
  } catch {
    return false
  }
}

export async function openNativeNotificationSettings(): Promise<void> {
  if (!isNativeAndroid()) return
  try {
    await AutoTrack.openNotificationSettings()
  } catch {}
}

export async function flushNativePendingQueue(): Promise<{ flushed: number; remaining: number }> {
  if (!isNativeAndroid()) return { flushed: 0, remaining: 0 }
  try {
    return await AutoTrack.flushPendingQueue()
  } catch {
    return { flushed: 0, remaining: 0 }
  }
}
