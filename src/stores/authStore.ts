/**
 * Auth store — manages JWT session and user profile via MongoDB API.
 * With robust LocalStorage persistence and Taiwan Dollar (TWD) as active default.
 */

import { create } from 'zustand'
import { subscribeWithSelector } from 'zustand/middleware'
import { supabase } from '@/lib/supabase'
import { clearSessionSecurity } from '@/lib/security'
import { isRahulTaiwanUser } from '@/lib/currency'
import { UserProfile } from '@/types'

export interface AuthUser {
  id: string
  email?: string
  user_metadata?: {
    display_name?: string
    full_name?: string
    name?: string
    avatar_url?: string
  }
}

export interface AuthSession {
  access_token: string
  user: AuthUser
}

const PROFILE_STORAGE_KEY = 'spendwise_user_profile_guest'

function getInitialProfile(userId?: string): UserProfile {
  const key = userId ? `spendwise_user_profile_${userId}` : PROFILE_STORAGE_KEY
  try {
    const raw = localStorage.getItem(key)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && typeof parsed === 'object') return parsed
    }
  } catch {}

  const defaultProf: UserProfile = {
    id: userId || 'local-user',
    display_name: 'User',
    avatar_url: null,
    currency: 'INR',
    locale: 'en-IN',
    show_conversion: false,
    opening_balance_minor: 0,
    theme: 'dark',
    onboarding_complete: true,
    ai_consent: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }

  try {
    localStorage.setItem(key, JSON.stringify(defaultProf))
  } catch {}

  return defaultProf
}

interface AuthState {
  user: AuthUser | null
  session: AuthSession | null
  profile: UserProfile | null
  loading: boolean
  initialized: boolean

  // Actions
  setSession: (session: AuthSession | null) => void
  setProfile: (profile: UserProfile | null) => void
  signOut: () => Promise<void>
  fetchProfile: (userId: string) => Promise<void>
  updateProfile: (updates: Partial<Omit<UserProfile, 'id' | 'created_at' | 'updated_at'>>) => Promise<void>
}

export const useAuthStore = create<AuthState>()(
  subscribeWithSelector((set, get) => ({
    user: null,
    session: null,
    profile: null,
    loading: false,
    initialized: true,

    setSession: (session) => {
      const user = session?.user ?? null
      if (user) {
        const isRahul = isRahulTaiwanUser(user.email)
        const userKey = `spendwise_user_profile_${user.id}`
        let prof: UserProfile | null = null
        try {
          const raw = localStorage.getItem(userKey)
          if (raw) prof = JSON.parse(raw)
        } catch {}

        if (!prof) {
          const detectedName =
            user.user_metadata?.display_name ||
            user.user_metadata?.full_name ||
            user.user_metadata?.name ||
            (user.email ? user.email.split('@')[0] : 'User')

          prof = {
            id: user.id,
            display_name: detectedName,
            avatar_url: user.user_metadata?.avatar_url || null,
            currency: isRahul ? 'TWD' : 'INR',
            locale: isRahul ? 'zh-TW' : 'en-IN',
            show_conversion: isRahul,
            opening_balance_minor: 0,
            theme: 'dark',
            onboarding_complete: true,
            ai_consent: true,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          }
          try {
            localStorage.setItem(userKey, JSON.stringify(prof))
          } catch {}
        } else if (!isRahul && prof.currency === 'TWD') {
          // Ensure non-Rahul accounts (e.g. cguru2005@gmail.com) are strictly INR-only
          prof = { ...prof, currency: 'INR', locale: 'en-IN', show_conversion: false }
          try {
            localStorage.setItem(userKey, JSON.stringify(prof))
          } catch {}
        }
        set({ session, user, profile: prof })
      } else {
        set({ session, user: null, profile: null })
      }
    },

    setProfile: (profile) => {
      if (profile) {
        const user = get().user
        const key = user ? `spendwise_user_profile_${user.id}` : PROFILE_STORAGE_KEY
        try {
          localStorage.setItem(key, JSON.stringify(profile))
        } catch {}
      }
      set({ profile })
    },

    signOut: async () => {
      clearSessionSecurity()
      await supabase.auth.signOut()
      try {
        const { useTransactionStore } = await import('@/stores/transactionStore')
        useTransactionStore.getState().clearMemory()
      } catch {}
      try {
        const { useBudgetStore } = await import('@/stores/budgetStore')
        useBudgetStore.getState().clearMemory()
      } catch {}
      set({ user: null, session: null, profile: null })
    },

    fetchProfile: async (userId) => {
      try {
        const { data } = await supabase
          .from('users_profile')
          .select('*')
          .eq('id', userId)
          .maybeSingle()
        if (data) {
          const email = get().user?.email
          const isRahul = isRahulTaiwanUser(email)
          const rawProfile = data as UserProfile
          const profileData: UserProfile = isRahul
            ? {
                ...rawProfile,
                currency: rawProfile.currency || 'TWD',
                locale: rawProfile.locale || 'zh-TW',
                show_conversion: rawProfile.show_conversion ?? true,
              }
            : {
                ...rawProfile,
                currency: 'INR',
                locale: 'en-IN',
                show_conversion: false,
              }
          const key = `spendwise_user_profile_${userId}`
          try {
            localStorage.setItem(key, JSON.stringify(profileData))
          } catch {}
          set({ profile: profileData })
        }
      } catch {
        // Fallback profile if any
      }
    },

    updateProfile: async (updates) => {
      const user = get().user
      const current = get().profile || getInitialProfile(user?.id)
      const updated: UserProfile = {
        ...current,
        ...updates,
        updated_at: new Date().toISOString(),
      }

      set({ profile: updated })
      const key = user ? `spendwise_user_profile_${user.id}` : PROFILE_STORAGE_KEY
      try {
        localStorage.setItem(key, JSON.stringify(updated))
      } catch {}

      if (user) {
        ;(async () => {
          try {
            const { show_conversion: _sc, ...dbUpdates } = updates
            await supabase.from('users_profile').upsert({ id: user.id, ...dbUpdates })
          } catch {}
        })()
      }
    },
  }))
)
