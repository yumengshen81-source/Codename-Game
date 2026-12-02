import type { Card, ThemeId } from '../utils/game-logic'
import { ensureAnonymousSession, getSupabaseClient } from './supabase'

export type Team = 'red' | 'blue'
export type RoomStatus = 'lobby' | 'playing' | 'finished'

export interface Room {
  id: string
  code: string
  theme: ThemeId
  host_user_id: string
  status: RoomStatus
  turn_team: Team
  starting_team: Team | null
  winner: Team | null
  triggered_by: string | null
  started_at: string | null
  finished_at: string | null
  flip_count: number
  created_at: string
  updated_at: string
}

export interface RoomPlayer {
  id: string
  room_id: string
  user_id: string
  nickname: string
  team: Team | null
  is_leader: boolean
  created_at: string
}

export interface GameCard extends Card {
  room_id: string
  position: number
  revealed_by: string | null
  revealed_at: string | null
}

export interface Clue {
  id: string
  room_id: string
  team: Team
  word: string
  number: number
  created_by: string
  created_at: string
  guesses_made: number
  ended_at: string | null
}

export interface RoomSnapshot {
  room: Room
  players: RoomPlayer[]
  cards: GameCard[]
  clues: Clue[]
  myUserId: string
}

const normalizeCode = (code: string) => code.trim().toUpperCase()

function resultValue<T>(data: unknown, key: string): T {
  if (Array.isArray(data)) {
    const first = data[0] as Record<string, unknown> | undefined
    return (first?.[key] ?? first) as T
  }
  if (data && typeof data === 'object' && key in data) {
    return (data as Record<string, unknown>)[key] as T
  }
  return data as T
}

async function rpc<T>(name: string, params: Record<string, unknown>): Promise<T> {
  const supabase = getSupabaseClient()
  await ensureAnonymousSession()
  const { data, error } = await supabase.rpc(name, params)
  if (error) throw new Error(error.message)
  return data as T
}

export async function createRoom(themeId: ThemeId, nickname: string): Promise<string> {
  const data = await rpc<unknown>('create_room', {
    theme: themeId,
    nickname: nickname.trim(),
  })
  return normalizeCode(resultValue<string>(data, 'code'))
}

export async function joinRoom(roomCode: string, nickname: string): Promise<string> {
  const code = normalizeCode(roomCode)
  const data = await rpc<unknown>('join_room', {
    code,
    nickname: nickname.trim(),
  })
  return normalizeCode(resultValue<string>(data, 'code') || code)
}

export async function setMyTeam(roomCode: string, team: Team) {
  const snapshot = await loadRoom(roomCode)
  await rpc('set_team', { room_id: snapshot.room.id, team })
}

export async function claimLeader(roomCode: string) {
  const snapshot = await loadRoom(roomCode)
  await rpc('set_leader', { room_id: snapshot.room.id })
}

export async function startGame(roomCode: string, cards: Card[]) {
  const snapshot = await loadRoom(roomCode)
  await rpc('start_game', {
    room_id: snapshot.room.id,
    board: cards.map((card) => ({
      word: card.word,
      kind: card.belong === 'forbidden' ? 'assassin' : card.belong,
      source_theme: card.sourceTheme ?? null,
    })),
  })
}

export async function submitClue(roomCode: string, word: string, number: number) {
  const snapshot = await loadRoom(roomCode)
  await rpc('submit_clue', {
    room_id: snapshot.room.id,
    clue: word.trim(),
    guess_limit: number,
  })
}

export async function revealCard(roomCode: string, position: number) {
  const snapshot = await loadRoom(roomCode)
  await rpc('reveal_card', {
    room_id: snapshot.room.id,
    card_position: position,
  })
}

export async function endTurn(roomCode: string) {
  const snapshot = await loadRoom(roomCode)
  await rpc('end_turn', { room_id: snapshot.room.id })
}

export async function rematch(roomCode: string) {
  const snapshot = await loadRoom(roomCode)
  await rpc('rematch', { room_id: snapshot.room.id })
}

export async function loadRoom(roomCode: string): Promise<RoomSnapshot> {
  const user = await ensureAnonymousSession()
  const supabase = getSupabaseClient()
  const code = normalizeCode(roomCode)
  const { data: room, error: roomError } = await supabase
    .from('rooms')
    .select('*')
    .eq('code', code)
    .single()
  if (roomError) throw new Error(roomError.message)

  const [playersResult, cardsResult, cluesResult] = await Promise.all([
    supabase.from('room_players').select('*').eq('room_id', room.id).order('created_at'),
    supabase.rpc('get_game_cards', { room_id: room.id }),
    supabase.from('clues').select('*').eq('room_id', room.id).order('created_at'),
  ])
  if (playersResult.error) throw new Error(playersResult.error.message)
  if (cardsResult.error) throw new Error(cardsResult.error.message)
  if (cluesResult.error) throw new Error(cluesResult.error.message)

  return {
    room: room as Room,
    players: (playersResult.data ?? []) as RoomPlayer[],
    cards: ((cardsResult.data ?? []) as Array<Record<string, unknown>>).map((card) => {
      const kind = card.card_kind as 'red' | 'blue' | 'neutral' | 'assassin' | null
      return {
        id: card.id as string,
        room_id: room.id as string,
        position: card.position as number,
        word: card.word as string,
        belong: kind === 'assassin' ? 'forbidden' : (kind ?? 'unknown'),
        revealed: card.revealed as boolean,
        sourceTheme: (card.source_theme as ThemeId | null) ?? undefined,
        revealed_by: card.revealed_by as string | null,
        revealed_at: card.revealed_at as string | null,
      }
    }),
    clues: ((cluesResult.data ?? []) as Array<Record<string, unknown>>).map((clue) => ({
      id: clue.id as string,
      room_id: clue.room_id as string,
      team: clue.team as Team,
      word: clue.clue as string,
      number: clue.guess_limit as number,
      created_by: clue.player_id as string,
      created_at: clue.created_at as string,
      guesses_made: clue.guesses_made as number,
      ended_at: clue.ended_at as string | null,
    })),
    myUserId: user.id,
  }
}

export function subscribeToRoom(
  snapshot: RoomSnapshot,
  onChange: () => void,
  onError: (message: string) => void,
): () => void {
  const supabase = getSupabaseClient()
  let refreshTimer: ReturnType<typeof setTimeout> | null = null
  const refresh = () => {
    if (refreshTimer) clearTimeout(refreshTimer)
    refreshTimer = setTimeout(onChange, 40)
  }
  const filter = `room_id=eq.${snapshot.room.id}`

  const channel = supabase
    .channel(`room:${snapshot.room.id}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'rooms', filter: `id=eq.${snapshot.room.id}` }, refresh)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'room_players', filter }, refresh)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'game_cards', filter }, refresh)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'clues', filter }, refresh)
    .subscribe((status) => {
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        onError('实时连接中断，正在等待重连。')
      }
    })

  return () => {
    if (refreshTimer) clearTimeout(refreshTimer)
    void supabase.removeChannel(channel)
  }
}

export function saveNickname(nickname: string) {
  localStorage.setItem('code-party:nickname', nickname.trim())
}

export function getSavedNickname() {
  return localStorage.getItem('code-party:nickname') || ''
}
