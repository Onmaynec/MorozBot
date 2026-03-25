import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface Guild {
  id: string
  name: string
  icon: string | null
  memberCount: number
  settings: {
    tableChannelId: string | null
    systemChannelId: string | null
    logChannelId: string | null
    language: string
    autoEnabled: boolean
    autoTime: string | null
  }
}

interface GuildState {
  selectedGuild: Guild | null
  guilds: Guild[]
  setSelectedGuild: (guild: Guild | null) => void
  setGuilds: (guilds: Guild[]) => void
  updateGuildSettings: (settings: Partial<Guild['settings']>) => void
}

export const useGuildStore = create<GuildState>()(
  persist(
    (set) => ({
      selectedGuild: null,
      guilds: [],
      
      setSelectedGuild: (guild) =>
        set({ selectedGuild: guild }),
      
      setGuilds: (guilds) =>
        set({ guilds }),
      
      updateGuildSettings: (settings) =>
        set((state) => ({
          selectedGuild: state.selectedGuild
            ? {
                ...state.selectedGuild,
                settings: { ...state.selectedGuild.settings, ...settings },
              }
            : null,
        })),
    }),
    {
      name: 'guild-storage',
    }
  )
)
