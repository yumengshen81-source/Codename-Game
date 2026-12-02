import { create } from 'zustand'
import {
  currentActor,
  describeHandoff,
  endLocalTurn,
  openLocalGame,
  revealLocalCard,
  submitLocalClue,
  toSnapshot,
  writeLocal,
  type Handoff,
  type LocalState,
} from '../services/local-game'
import type { RoomSnapshot } from '../services/room-service'
import { validateClueWord } from '../utils/game-logic'

interface GameBoardState {
  roomCode: string
  snapshot: RoomSnapshot | null
  handoff: Handoff | null
  locked: boolean
  clueWord: string
  clueNum: number
  loading: boolean
  actionLoading: boolean
  error: string
  initData: () => void
  dispose: () => void
  unlock: () => void
  setClueWord: (value: string) => void
  setClueNum: (value: number) => void
  reveal: (position: number) => void
  publishClue: () => void
  stopGuessing: () => void
}

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : '操作失败，请重试。'

const present = (state: LocalState, locked: boolean) => {
  const actor = currentActor(state)
  return {
    roomCode: state.room.code,
    snapshot: toSnapshot(state, locked || !actor ? '' : actor.user_id),
    handoff: describeHandoff(state),
    locked,
    error: '',
  }
}

export const useGameBoardStore = create<GameBoardState>((set, get) => ({
  roomCode: '',
  snapshot: null,
  handoff: null,
  locked: true,
  clueWord: '',
  clueNum: 1,
  loading: false,
  actionLoading: false,
  error: '',
  initData: () => {
    try {
      set({ loading: false, clueWord: '', clueNum: 1, ...present(openLocalGame(), true) })
    } catch (error) {
      set({ loading: false, error: errorMessage(error) })
    }
  },
  dispose: () => undefined,
  unlock: () => {
    const state = openLocalGame()
    if (!currentActor(state)) return
    set(present(state, false))
  },
  setClueWord: (clueWord) => set({ clueWord, error: '' }),
  setClueNum: (clueNum) => set({ clueNum, error: '' }),
  reveal: (position) => {
    const actor = get().handoff
    if (!actor) return
    set({ actionLoading: true, error: '' })
    try {
      const before = openLocalGame()
      const next = revealLocalCard(before, actor.playerId, position)
      writeLocal(next)
      const turnChanged = next.room.turn_team !== before.room.turn_team || next.room.status !== 'playing'
      set({ ...present(next, turnChanged), actionLoading: false })
    } catch (error) {
      set({ actionLoading: false, error: errorMessage(error) })
    }
  },
  publishClue: () => {
    const { clueWord, clueNum, handoff, snapshot } = get()
    if (!handoff) return
    const clueError = validateClueWord(clueWord, snapshot?.cards.map(card => card.word) ?? [])
    if (clueError || clueNum < 1 || clueNum > 9) {
      set({ error: clueError ?? '线索数字需要在 1 到 9 之间。' })
      return
    }
    set({ actionLoading: true, error: '' })
    try {
      const next = submitLocalClue(openLocalGame(), handoff.playerId, clueWord, clueNum)
      writeLocal(next)
      set({ ...present(next, true), clueWord: '', clueNum: 1, actionLoading: false })
    } catch (error) {
      set({ actionLoading: false, error: errorMessage(error) })
    }
  },
  stopGuessing: () => {
    const actor = get().handoff
    if (!actor) return
    set({ actionLoading: true, error: '' })
    try {
      const next = endLocalTurn(openLocalGame(), actor.playerId)
      writeLocal(next)
      set({ ...present(next, true), actionLoading: false })
    } catch (error) {
      set({ actionLoading: false, error: errorMessage(error) })
    }
  },
}))
