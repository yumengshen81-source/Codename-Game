import { create } from 'zustand'
import { getSavedNickname, saveNickname } from '../services/local-game'
import { goTo } from '../services/navigate'

interface HomeState {
  isLoaded: boolean
  nickname: string
  error: string
  setNickname: (value: string) => void
  createFlow: () => void
}

export const useHomeStore = create<HomeState>((set, get) => ({
  isLoaded: true,
  nickname: getSavedNickname(),
  error: '',
  setNickname: (nickname) => set({ nickname, error: '' }),
  createFlow: () => {
    const nickname = get().nickname.trim()
    saveNickname(nickname)
    goTo('theme-select')
  },
}))
