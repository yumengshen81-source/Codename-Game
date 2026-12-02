import assert from 'node:assert/strict'
import test from 'node:test'
import { generateBoard, maxGuesses, validateClueWord } from '../src/utils/game-logic'

test('generateBoard uses the Codenames layout', () => {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const cards = generateBoard('classic')
    const red = cards.filter(card => card.belong === 'red').length
    const blue = cards.filter(card => card.belong === 'blue').length
    assert.equal(cards.length, 25)
    assert.equal(new Set(cards.map(card => card.word.trim().toLowerCase())).size, 25)
    assert.equal(cards.filter(card => card.belong === 'neutral').length, 7)
    assert.equal(cards.filter(card => card.belong === 'forbidden').length, 1)
    assert.ok((red === 9 && blue === 8) || (red === 8 && blue === 9))
    assert.ok(cards.every(card => card.revealed === false))
  }
})

test('mixed theme cards retain their source theme', () => {
  const cards = generateBoard('luanru')
  assert.equal(cards.length, 25)
  assert.ok(cards.every(card => Boolean(card.sourceTheme)))
})

test('a clue allows one extra guess and must stay a single word', () => {
  assert.equal(maxGuesses(2), 3)
  assert.equal(validateClueWord('透明', ['兔子', '烧杯']), null)
  assert.match(validateClueWord('动物医学 2', ['兔子']) ?? '', /一个词/)
  assert.match(validateClueWord('兔子', ['兔子', '烧杯']) ?? '', /不能与场上/)
})
