import { generateBoard, maxGuesses, type Card, type Team, type ThemeId, validateClueWord } from '../utils/game-logic'
import type { Clue, GameCard, Room, RoomPlayer, RoomSnapshot } from './room-service'

const STORAGE_KEY = 'code-party:local-room'
const NICKNAME_KEY = 'code-party:nickname'

export interface LocalState {
  room: Room
  players: RoomPlayer[]
  cards: GameCard[]
  clues: Clue[]
}

export interface Handoff {
  playerId: string
  name: string
  teamLabel: string
  roleLabel: string
  hint: string
}

const now = () => new Date().toISOString()

const otherTeam = (team: Team): Team => (team === 'red' ? 'blue' : 'red')

const teamLabel = (team: Team) => (team === 'red' ? '红队' : '蓝队')

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

export function saveNickname(nickname: string) {
  localStorage.setItem(NICKNAME_KEY, nickname.trim())
}

export function getSavedNickname() {
  return localStorage.getItem(NICKNAME_KEY) || ''
}

export function readLocal(): LocalState | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) as LocalState : null
  } catch {
    return null
  }
}

export function writeLocal(state: LocalState) {
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

export function buildLocalRoom(theme: ThemeId, nickname: string): LocalState {
  const createdAt = now()
  const roomId = `local-${createdAt}`
  const hostName = nickname.trim() || '红队间谍领袖'
  const players: RoomPlayer[] = [
    { id: 'red-leader', room_id: roomId, user_id: 'red-leader', nickname: hostName, team: 'red', is_leader: true, created_at: createdAt },
    { id: 'red-operative', room_id: roomId, user_id: 'red-operative', nickname: '红队接线员', team: 'red', is_leader: false, created_at: createdAt },
    { id: 'blue-leader', room_id: roomId, user_id: 'blue-leader', nickname: '蓝队间谍领袖', team: 'blue', is_leader: true, created_at: createdAt },
    { id: 'blue-operative', room_id: roomId, user_id: 'blue-operative', nickname: '蓝队接线员', team: 'blue', is_leader: false, created_at: createdAt },
  ]
  const state: LocalState = {
    room: {
      id: roomId,
      code: 'LOCAL',
      theme,
      host_user_id: players[0].user_id,
      status: 'lobby',
      turn_team: 'red',
      starting_team: null,
      winner: null,
      triggered_by: null,
      started_at: null,
      finished_at: null,
      flip_count: 0,
      created_at: createdAt,
      updated_at: createdAt,
    },
    players,
    cards: [],
    clues: [],
  }
  return state
}

export function createLocalRoom(theme: ThemeId, nickname: string): LocalState {
  const state = buildLocalRoom(theme, nickname)
  writeLocal(state)
  return state
}

export function renamePlayer(state: LocalState, playerId: string, nickname: string): LocalState {
  const next = clone(state)
  const player = next.players.find(item => item.user_id === playerId)
  if (!player) throw new Error('找不到这个玩家。')
  player.nickname = nickname.slice(0, 16)
  next.room.updated_at = now()
  return next
}

export function movePlayer(state: LocalState, playerId: string, team: Team): LocalState {
  if (state.room.status !== 'lobby') throw new Error('对局开始后不能换队。')
  const next = clone(state)
  const player = next.players.find(item => item.user_id === playerId)
  if (!player) throw new Error('找不到这个玩家。')
  player.team = team
  player.is_leader = false
  next.room.updated_at = now()
  return next
}

export function makeLeader(state: LocalState, playerId: string): LocalState {
  if (state.room.status !== 'lobby') throw new Error('对局开始后不能更换间谍领袖。')
  const next = clone(state)
  const player = next.players.find(item => item.user_id === playerId)
  if (!player?.team) throw new Error('先选择队伍。')
  next.players.forEach(item => {
    if (item.team === player.team) item.is_leader = item.user_id === playerId
  })
  next.room.updated_at = now()
  return next
}

function assertRoster(state: LocalState) {
  for (const team of ['red', 'blue'] as Team[]) {
    const members = state.players.filter(player => player.team === team)
    if (members.filter(player => player.is_leader).length !== 1 || !members.some(player => !player.is_leader)) {
      throw new Error('两队都需要一名间谍领袖和至少一名接线员。')
    }
  }
}

export function startLocalGame(state: LocalState, cards: Card[]): LocalState {
  if (state.room.status !== 'lobby') throw new Error('这一局已经开始了。')
  assertRoster(state)
  if (cards.length !== 25) throw new Error('词盘必须有 25 张牌。')
  const red = cards.filter(card => card.belong === 'red').length
  const blue = cards.filter(card => card.belong === 'blue').length
  const neutral = cards.filter(card => card.belong === 'neutral').length
  const assassin = cards.filter(card => card.belong === 'forbidden').length
  if (!((red === 9 && blue === 8) || (red === 8 && blue === 9)) || neutral !== 7 || assassin !== 1) {
    throw new Error('词盘需要先手 9 词、后手 8 词、7 张中立牌和 1 张杀手牌。')
  }
  const started = now()
  const startingTeam: Team = red === 9 ? 'red' : 'blue'
  const next = clone(state)
  next.room = {
    ...next.room,
    status: 'playing',
    turn_team: startingTeam,
    starting_team: startingTeam,
    winner: null,
    triggered_by: null,
    started_at: started,
    finished_at: null,
    flip_count: 0,
    updated_at: started,
  }
  next.cards = cards.map((card, position) => ({
    ...card,
    room_id: state.room.id,
    position,
    revealed: false,
    revealed_by: null,
    revealed_at: null,
  }))
  next.clues = []
  return next
}

export function submitLocalClue(state: LocalState, playerId: string, word: string, number: number): LocalState {
  if (state.room.status !== 'playing') throw new Error('对局还没有开始。')
  const player = state.players.find(item => item.user_id === playerId)
  if (!player?.is_leader || player.team !== state.room.turn_team) throw new Error('现在由当前队伍的间谍领袖给出线索。')
  if (state.clues.some(clue => !clue.ended_at)) throw new Error('当前线索还没有猜完。')
  const clueError = validateClueWord(word, state.cards.map(card => card.word))
  if (clueError || number < 1 || number > 9) throw new Error(clueError ?? '线索数字需要在 1 到 9 之间。')
  const created = now()
  const next = clone(state)
  next.clues.push({
    id: `clue-${created}`,
    room_id: state.room.id,
    team: player.team,
    word: word.trim(),
    number,
    created_by: player.id,
    created_at: created,
    guesses_made: 0,
    ended_at: null,
  })
  next.room.updated_at = created
  return next
}

export function revealLocalCard(state: LocalState, playerId: string, position: number): LocalState {
  if (state.room.status !== 'playing') throw new Error('对局还没有开始。')
  const player = state.players.find(item => item.user_id === playerId)
  if (!player?.team || player.team !== state.room.turn_team || player.is_leader) {
    throw new Error('现在由当前队伍的接线员猜词。')
  }
  const clue = state.clues.find(item => !item.ended_at)
  if (!clue || clue.team !== player.team) throw new Error('请先等待间谍领袖给出线索。')
  if (clue.guesses_made >= maxGuesses(clue.number)) throw new Error('本回合的猜测次数已用完。')
  const card = state.cards.find(item => item.position === position)
  if (!card) throw new Error('找不到这张牌。')
  if (card.revealed) throw new Error('这张牌已经翻开。')

  const stamped = now()
  const next = clone(state)
  const target = next.cards.find(item => item.position === position)!
  const active = next.clues.find(item => item.id === clue.id)!
  target.revealed = true
  target.revealed_by = player.id
  target.revealed_at = stamped
  active.guesses_made += 1
  next.room.flip_count += 1
  next.room.updated_at = stamped

  const finish = (winner: Team, triggeredBy: string | null = null) => {
    active.ended_at = stamped
    next.room.status = 'finished'
    next.room.winner = winner
    next.room.triggered_by = triggeredBy
    next.room.finished_at = stamped
  }
  const passTurn = () => {
    active.ended_at = stamped
    next.room.turn_team = otherTeam(player.team!)
  }

  if (target.belong === 'forbidden') {
    finish(otherTeam(player.team), player.id)
  } else if (target.belong === 'red' || target.belong === 'blue') {
    const remaining = next.cards.filter(item => item.belong === target.belong && !item.revealed).length
    if (remaining === 0) finish(target.belong)
    else if (target.belong !== player.team) passTurn()
    else if (active.guesses_made >= maxGuesses(active.number)) passTurn()
  } else {
    passTurn()
  }
  return next
}

export function endLocalTurn(state: LocalState, playerId: string): LocalState {
  if (state.room.status !== 'playing') throw new Error('对局还没有开始。')
  const player = state.players.find(item => item.user_id === playerId)
  if (!player?.team || player.team !== state.room.turn_team || player.is_leader) {
    throw new Error('现在由当前队伍的接线员结束回合。')
  }
  const clue = state.clues.find(item => !item.ended_at && item.team === player.team)
  if (!clue) throw new Error('还没有可以停止的线索。')
  const stamped = now()
  const next = clone(state)
  const active = next.clues.find(item => item.id === clue.id)!
  active.ended_at = stamped
  next.room.turn_team = otherTeam(player.team)
  next.room.updated_at = stamped
  return next
}

export function rematchLocal(state: LocalState): LocalState {
  if (state.room.status !== 'finished') throw new Error('本局还没有结束。')
  const stamped = now()
  const next = clone(state)
  next.room = {
    ...next.room,
    status: 'lobby',
    turn_team: 'red',
    starting_team: null,
    winner: null,
    triggered_by: null,
    started_at: null,
    finished_at: null,
    flip_count: 0,
    updated_at: stamped,
  }
  next.cards = []
  next.clues = []
  return next
}

export function currentActor(state: LocalState): RoomPlayer | null {
  if (state.room.status !== 'playing') return null
  const activeClue = state.clues.some(clue => !clue.ended_at)
  return state.players.find(player => (
    player.team === state.room.turn_team && player.is_leader === !activeClue
  )) ?? null
}

export function describeHandoff(state: LocalState): Handoff | null {
  const actor = currentActor(state)
  if (!actor?.team) return null
  const leader = actor.is_leader
  return {
    playerId: actor.user_id,
    name: actor.nickname,
    teamLabel: teamLabel(actor.team),
    roleLabel: leader ? '间谍领袖' : '接线员',
    hint: leader
      ? '接过屏幕后才能看到全部身份。请给一个词和一个数字。'
      : '接过屏幕后只能看到词汇，看不到身份。猜中己方才能继续。',
  }
}

export function toSnapshot(state: LocalState, viewerId = state.room.host_user_id): RoomSnapshot {
  const viewer = state.players.find(player => player.user_id === viewerId)
  const canSeeKey = state.room.status === 'finished' || viewer?.is_leader === true
  return {
    room: state.room,
    players: state.players,
    cards: state.cards.map(card => ({
      ...card,
      belong: canSeeKey || card.revealed ? card.belong : 'unknown',
    })),
    clues: state.clues,
    myUserId: viewerId,
  }
}

export function beginLocalRound(theme: ThemeId, nickname: string) {
  return createLocalRoom(theme, nickname)
}

export function openLocalGame() {
  const state = readLocal()
  if (!state) throw new Error('还没有本地对局，请从首页开始。')
  return state
}

export function dealLocalGame() {
  const state = openLocalGame()
  const next = startLocalGame(state, generateBoard(state.room.theme))
  writeLocal(next)
  return next
}
