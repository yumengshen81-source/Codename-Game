import { create } from 'zustand'
import { createLocalRoom, getSavedNickname } from '../services/local-game'
import { goTo } from '../services/navigate'
import { ThemeId } from '../utils/game-logic'

interface ThemeSelectState {
  selectedThemeId: ThemeId | null
  themes: { id: string; name: string; label: string; tags: string[] }[]
  loading: boolean
  error: string
  setSelectedThemeId: (id: ThemeId | null) => void
  confirmTheme: (id: ThemeId) => void
}

export const useThemeSelectStore = create<ThemeSelectState>((set) => ({
  selectedThemeId: (window as any).App?.store?.selectedThemeId ?? null,
  themes: (window as any).App?.store?.themes ?? [],
  loading: false,
  error: '',
  setSelectedThemeId: (id) => set({ selectedThemeId: id, error: '' }),
  confirmTheme: (id) => {
    try {
      createLocalRoom(id, getSavedNickname())
      goTo('room-lobby')
    } catch (error) {
      set({ error: error instanceof Error ? error.message : '创建本地对局失败。' })
    }
  },
}))
