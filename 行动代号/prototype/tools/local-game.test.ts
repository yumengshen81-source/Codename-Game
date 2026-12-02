import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildLocalRoom,
  endLocalTurn,
  revealLocalCard,
  startLocalGame,
  submitLocalClue,
  toSnapshot,
} from '../src/services/local-game'
import type { Card } from '../src/utils/game-logic'

function board(): Card[] {
  return Array.from({ length: 25 }, (_, index) => ({
    id: `c-${index}`,
    word: `词${index}`,
    belong: index < 9 ? 'red' : index < 17 ? 'blue' : index === 24 ? 'forbidden' : 'neutral',
    revealed: false,
  }))
}

test('offline play hides the key and enforces turn rules', () => {
  const started = startLocalGame(buildLocalRoom('classic', '阿红'), board())
  assert.equal(started.room.starting_team, 'red')

  const clued = submitLocalClue(started, 'red-leader', '夜晚', 1)
  assert.equal(toSnapshot(clued, 'red-operative').cards[0].belong, 'unknown')
  assert.equal(toSnapshot(clued, 'red-leader').cards[0].belong, 'red')

  const firstGuess = revealLocalCard(clued, 'red-operative', 0)
  assert.equal(firstGuess.room.turn_team, 'red')
  const bonusGuess = revealLocalCard(firstGuess, 'red-operative', 1)
  assert.equal(bonusGuess.room.turn_team, 'blue')

  const blueClue = submitLocalClue(bonusGuess, 'blue-leader', '海洋', 2)
  const neutralGuess = revealLocalCard(blueClue, 'blue-operative', 17)
  assert.equal(neutralGuess.room.turn_team, 'red')

  const losingClue = submitLocalClue(neutralGuess, 'red-leader', '月光', 1)
  const lost = revealLocalCard(losingClue, 'red-operative', 24)
  assert.equal(lost.room.status, 'finished')
  assert.equal(lost.room.winner, 'blue')
  assert.equal(toSnapshot(lost, 'red-operative').cards[24].belong, 'forbidden')
  assert.throws(() => endLocalTurn(clued, 'red-leader'), /接线员/)
})
