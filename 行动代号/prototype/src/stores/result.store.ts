import { create } from 'zustand'
import html2canvas from 'html2canvas'
import { createRef } from 'react'
import { openLocalGame, rematchLocal, toSnapshot, writeLocal } from '../services/local-game'
import { goTo } from '../services/navigate'
import type { RoomSnapshot } from '../services/room-service'

interface ResultState {
  roomCode: string
  snapshot: RoomSnapshot | null
  winner: string
  bgImage: string
  stats: {
    time: string
    flips: number
    bombs: number
  }
  isGenerating: boolean
  showPreview: boolean
  previewUrl: string
  loading: boolean
  actionLoading: boolean
  error: string
  unsubscribe: (() => void) | null
  cardRef: React.RefObject<HTMLDivElement>
  initData: (params: Record<string, unknown>) => Promise<void>
  refresh: () => Promise<void>
  dispose: () => void
  playAgain: () => Promise<void>
  generateShareCard: () => Promise<void>
  downloadCard: () => void
  set: (state: Partial<ResultState>) => void
}

export const useResultStore = create<ResultState>((set, get) => ({
  roomCode: '',
  snapshot: null,
  winner: 'red',
  bgImage: 'https://images.unsplash.com/photo-1511512578047-dfb367046420?w=800&q=80',
  stats: {
    time: '12:34',
    flips: 18,
    bombs: 2
  },
  isGenerating: false,
  showPreview: false,
  previewUrl: '',
  loading: false,
  actionLoading: false,
  error: '',
  unsubscribe: null,
  cardRef: createRef<HTMLDivElement>(),
  
  initData: async () => {
    set({ loading: true, error: '' })
    try {
      const state = openLocalGame()
      const snapshot = toSnapshot(state)
      const started = state.room.started_at ? new Date(state.room.started_at).getTime() : Date.now()
      const finished = state.room.finished_at ? new Date(state.room.finished_at).getTime() : Date.now()
      const seconds = Math.max(0, Math.floor((finished - started) / 1000))
      set({
        roomCode: state.room.code,
        snapshot,
        winner: state.room.triggered_by ? 'forbidden' : (state.room.winner ?? 'red'),
        stats: {
          time: `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`,
          flips: state.room.flip_count,
          bombs: state.room.triggered_by ? 1 : 0,
        },
      })
    } catch (error) {
      set({ error: error instanceof Error ? error.message : '读取结算失败。' })
    } finally {
      set({ loading: false })
    }
  },
  refresh: async () => undefined,
  dispose: () => undefined,
  playAgain: async () => {
    set({ actionLoading: true, error: '' })
    try {
      writeLocal(rematchLocal(openLocalGame()))
      goTo('room-lobby')
    } catch (error) {
      set({ error: error instanceof Error ? error.message : '重新开局失败。' })
    } finally {
      set({ actionLoading: false })
    }
  },

  generateShareCard: async () => {
    const { cardRef } = get()
    if (!cardRef.current) return

    set({ isGenerating: true })
    
    try {
      const canvas = await html2canvas(cardRef.current, {
        useCORS: true,
        scale: 2, // High resolution
        backgroundColor: null
      })
      
      const previewUrl = canvas.toDataURL('image/png')
      set({ previewUrl, showPreview: true })
    } catch (error) {
      console.error('Failed to generate card:', error)
    } finally {
      set({ isGenerating: false })
    }
  },

  downloadCard: () => {
    const { previewUrl } = get()
    if (!previewUrl) return
    
    const a = document.createElement('a')
    a.href = previewUrl
    a.download = `party-result-${Date.now()}.png`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
  },
  
  set: (state) => set(state)
}))