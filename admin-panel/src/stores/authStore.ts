import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type UserRole =
  | 'OWNER'
  | 'ADMIN'
  | 'MODERATOR'
  | 'EDITOR'
  | 'VIEWER'
  | 'MEMBER'
  | 'GUEST'

interface User {
  id: string
  username: string
  discriminator?: string | null
  avatar?: string | null
  email?: string | null
  role: UserRole
  twoFactorEnabled?: boolean
}

interface AuthState {
  isAuthenticated: boolean
  user: User | null
  token: string | null
  guildId: string | null
  setAuth: (user: User, token: string, guildId: string) => void
  logout: () => void
  updateUser: (user: Partial<User>) => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      isAuthenticated: false,
      user: null,
      token: null,
      guildId: null,
      setAuth: (user, token, guildId) =>
        set({ isAuthenticated: true, user, token, guildId }),
      logout: () =>
        set({ isAuthenticated: false, user: null, token: null, guildId: null }),
      updateUser: (userData) =>
        set((state) => ({
          user: state.user ? { ...state.user, ...userData } : null,
        })),
    }),
    { name: 'auth-storage' }
  )
)
