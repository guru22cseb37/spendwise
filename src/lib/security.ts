/**
 * Client-side security utilities:
 * 1. Strict session inactivity & max-age enforcement
 * 2. Sliding-window rate limiting for Auth, AI, and mutations
 */

const SESSION_META_KEY = 'spendwise_session_security_v1'
const IDLE_PREF_KEY = 'spendwise_idle_timeout_mins_v1'
const RATE_LIMIT_KEY = 'spendwise_rate_limits_v1'

export const DEFAULT_IDLE_TIMEOUT_MINS = 30
export const MAX_SESSION_AGE_MS = 12 * 60 * 60 * 1000 // 12 hours

interface SessionSecurityMeta {
  startedAt: number
  lastActivityAt: number
  userId?: string
}

export function getIdleTimeoutMinutes(): number {
  try {
    const raw = localStorage.getItem(IDLE_PREF_KEY)
    const parsed = raw ? parseInt(raw, 10) : NaN
    if (!Number.isNaN(parsed) && parsed >= 5 && parsed <= 240) return parsed
  } catch {}
  return DEFAULT_IDLE_TIMEOUT_MINS
}

export function setIdleTimeoutMinutes(mins: number): void {
  try {
    localStorage.setItem(IDLE_PREF_KEY, String(mins))
  } catch {}
}

export function recordSessionStart(userId?: string): void {
  const now = Date.now()
  try {
    const existingRaw = localStorage.getItem(SESSION_META_KEY)
    if (existingRaw) {
      const existing = JSON.parse(existingRaw) as SessionSecurityMeta
      if (existing.userId === userId && now - existing.startedAt < MAX_SESSION_AGE_MS) {
        return
      }
    }
    const meta: SessionSecurityMeta = { startedAt: now, lastActivityAt: now, userId }
    localStorage.setItem(SESSION_META_KEY, JSON.stringify(meta))
  } catch {}
}

let lastTouchMemory = 0
export function touchSessionActivity(): void {
  const now = Date.now()
  if (now - lastTouchMemory < 15000) return // Throttle writes to every 15s
  lastTouchMemory = now
  try {
    const raw = localStorage.getItem(SESSION_META_KEY)
    if (!raw) return
    const meta = JSON.parse(raw) as SessionSecurityMeta
    meta.lastActivityAt = now
    localStorage.setItem(SESSION_META_KEY, JSON.stringify(meta))
  } catch {}
}

export function clearSessionSecurity(): void {
  lastTouchMemory = 0
  try {
    localStorage.removeItem(SESSION_META_KEY)
  } catch {}
}

export function isSessionExpired(): { expired: boolean; reason?: 'idle' | 'max_age' } {
  try {
    const raw = localStorage.getItem(SESSION_META_KEY)
    if (!raw) return { expired: false }
    const meta = JSON.parse(raw) as SessionSecurityMeta
    const now = Date.now()
    const idleMs = getIdleTimeoutMinutes() * 60 * 1000
    if (now - meta.lastActivityAt > idleMs) {
      return { expired: true, reason: 'idle' }
    }
    if (now - meta.startedAt > MAX_SESSION_AGE_MS) {
      return { expired: true, reason: 'max_age' }
    }
  } catch {}
  return { expired: false }
}

/**
 * Sliding-window rate limiter.
 * Returns { allowed: true } or { allowed: false, retryAfterSeconds }.
 */
export function checkRateLimit(
  bucket: 'auth' | 'ai_chat' | 'mutations',
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now()
  try {
    const raw = localStorage.getItem(RATE_LIMIT_KEY)
    const store: Record<string, number[]> = raw ? JSON.parse(raw) : {}
    const timestamps = (store[bucket] || []).filter((ts) => now - ts < windowMs)

    if (timestamps.length >= maxRequests) {
      const oldest = timestamps[0]
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000))
      store[bucket] = timestamps
      localStorage.setItem(RATE_LIMIT_KEY, JSON.stringify(store))
      return { allowed: false, retryAfterSeconds }
    }

    timestamps.push(now)
    store[bucket] = timestamps
    localStorage.setItem(RATE_LIMIT_KEY, JSON.stringify(store))
    return { allowed: true, retryAfterSeconds: 0 }
  } catch {
    return { allowed: true, retryAfterSeconds: 0 }
  }
}
