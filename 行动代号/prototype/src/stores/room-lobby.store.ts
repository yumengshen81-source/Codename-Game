import { create } from 'zustand'
import {
  dealLocalGame,
  makeLeader,
  movePlayer,
  openLocalGame,
  renamePlayer,
  toSnapshot,
  writeLocal,
  type LocalState,
} from '../services/local-game'
import type { RoomSnapshot, Team } from '../services/room-service'

interface RoomLobbyState {
  roomCode: string
  snapshot: RoomSnapshot | null
  loading: boolean
  actionLoading: boolean
  error: string
  initData: () => void
  dispose: () => void
  rename: (playerId: string, nickname: string) => void
  setTeam: (playerId: string, team: Team) => void
  setLeader: (playerId: string) => void
  start: () => void
}

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : '操作失败，请重试。'

const showLobby = (state: LocalState): Pick<RoomLobbyState, 'snapshot' | 'roomCode' | 'error'> => ({
  snapshot: toSnapshot(state),
  roomCode: state.room.code,
  error: '',
})

export const useRoomLobbyStore = create<RoomLobbyState>((set) => ({
  roomCode: '',
  snapshot: null,
  loading: false,
  actionLoading: false,
  error: '',
  initData: () => {
    try {
      set({ loading: false, ...showLobby(openLocalGame()) })
    } catch (error) {
      set({ loading: false, error: errorMessage(error) })
    }
  },
  dispose: () => undefined,
  rename: (playerId, nickname) => {
    try {
      const next = renamePlayer(openLocalGame(), playerId, nickname)
      writeLocal(next)
      set(showLobby(next))
    } catch (error) {
      set({ error: errorMessage(error) })
    }
  },
  setTeam: (playerId, team) => {
    try {
      const next = movePlayer(openLocalGame(), playerId, team)
      writeLocal(next)
      set(showLobby(next))
    } catch (error) {
      set({ error: errorMessage(error) })
    }
  },
  setLeader: (playerId) => {
    try {
      const next = makeLeader(openLocalGame(), playerId)
      writeLocal(next)
      set(showLobby(next))
    } catch (error) {
      set({ error: errorMessage(error) })
    }
  },
  start: () => {
    set({ actionLoading: true, error: '' })
    try {
      set({ ...showLobby(dealLocalGame()), actionLoading: false })
    } catch (error) {
      set({ actionLoading: false, error: errorMessage(error) })
    }
  },
}))
