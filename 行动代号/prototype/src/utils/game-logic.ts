import { wordbank } from '../data/wordbank'

export type ThemeId = keyof typeof wordbank | 'luanru'
export type Team = 'red' | 'blue'
export type CardIdentity = Team | 'neutral' | 'forbidden' | 'unknown'

export interface Card {
  id: string
  word: string
  belong: CardIdentity
  revealed: boolean
  sourceTheme?: ThemeId
}

const BOARD_SIZE = 25

function shuffle<T>(values: T[]): T[] {
  const next = [...values]
  for (let index = next.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    const current = next[index]
    next[index] = next[swapIndex]
    next[swapIndex] = current
  }
  return next
}

function otherTeam(team: Team): Team {
  return team === 'red' ? 'blue' : 'red'
}

export function maxGuesses(clueNumber: number): number {
  return clueNumber + 1
}

export function validateClueWord(word: string, boardWords: string[] = []): string | null {
  const clue = word.trim()
  if (!clue) return '请输入一个线索词。'
  if (/[\s,，、。.!！?？:：;；/\\+]/.test(clue) || /\d/.test(clue)) {
    return '线索只能是一个词，不能使用复合词、定语或把数字写进词里。'
  }
  const normalized = clue.toLowerCase()
  if (boardWords.some(boardWord => boardWord.trim().toLowerCase() === normalized)) {
    return '线索不能与场上任何一个词相同。'
  }
  return null
}

export function generateBoard(themeId: ThemeId): Card[] {
  const isMixed = themeId === 'luanru'
  const themes = isMixed
    ? (Object.keys(wordbank) as Array<keyof typeof wordbank>)
    : [themeId as keyof typeof wordbank]
  const seen = new Set<string>()
  const candidates = shuffle(themes.flatMap(theme => (
    wordbank[theme].map(word => ({ word, theme }))
  ))).filter(({ word }) => {
    const key = word.trim().toLowerCase()
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })

  if (candidates.length < BOARD_SIZE) {
    throw new Error('这个主题没有足够的不重复词汇。')
  }

  const startingTeam: Team = Math.random() < 0.5 ? 'red' : 'blue'
  const identities = shuffle<CardIdentity>([
    ...Array<CardIdentity>(9).fill(startingTeam),
    ...Array<CardIdentity>(8).fill(otherTeam(startingTeam)),
    ...Array<CardIdentity>(7).fill('neutral'),
    'forbidden',
  ])

  return candidates.slice(0, BOARD_SIZE).map((candidate, index) => ({
    id: `c-${index}`,
    word: candidate.word,
    belong: identities[index],
    revealed: false,
    sourceTheme: isMixed ? candidate.theme : undefined,
  }))
}
