import { expect, it } from 'vitest'
import { createGame, startHand, playerCheck, playerBet, npcOpensBet } from './fiveCardDraw'
import { buildDataContext } from './liveData'
import { createFrequencyData } from './frequencyData'
import { getNode, getChain, resumeChain } from '../dialog/engine'
import { resumeTable, restoreHand } from './storage'

it('separates classified hands from outcomes, including old unclassified wins', () => {
  const ctx = buildDataContext({ ...createFrequencyData(), total: 20, folds: 8, wins: 7, highCard: 6, onePair: 5 })
  expect(ctx.classifiedHands).toBe(11)
  expect(ctx.highCardPercent).toBe(55)
  expect(ctx.winPercent).toBe(35)
})

it('limits bets to what both sides can match', () => {
  const game = { ...startHand(createGame()), npcSeeds: 3 }
  expect(playerBet(game, 20).npcSeeds).toBe(0)
  expect(playerCheck(game).callAmount).toBe(3)
  expect(npcOpensBet({ ...game, playerSeeds: 2 }, 20).callAmount).toBe(2)
  expect(npcOpensBet({ ...game, npcSeeds: 0 }, 20).npcPendingBet).toBe(false)
  expect(startHand(createGame(3)).phase).toBe('idle')
})

it('resumes the same cards, pot and pending call without charging another ante', () => {
  const hand = npcOpensBet(startHand({ ...createGame(100, 10, 10), noDraw: true }), 20)
  expect(restoreHand(hand, hand, 0)).toEqual(hand)
})

it('rotates relative to 2A and refills a busted NPC', () => {
  const game = { ...createGame(100, 10, 10), handNumber: 41, noDraw: true, npcSeeds: 3 }
  expect(restoreHand(game, undefined, 0)).toMatchObject({ npcActsFirst: true, npcSeeds: 190 })
  expect(restoreHand(game, undefined, 1).npcActsFirst).toBe(false)
})

it('recognizes legacy transitions and preserves genuine 2A saves', () => {
  expect(resumeTable('Lucky', 0, true, true)).toBe('enter2a')
  expect(resumeTable('Vivian', 0, true, true)).toBe('table2a')
  expect(resumeTable('Vivian', 3, true, true)).toBe('table2a')
})

it.each([
  ['t1a-fallacy-001', 't1a-assess-gamblers-001', 't1a-assess-transfer-001'],
  ['t1b-assess-intro', 't1b-assess-proc', 't1b-assess-conceptual'],
  ['t2a-assess-intro', 't2a-assess-proc', 't2a-assess-conceptual'],
  ['t2a-assess-intro', 't2a-assess-conceptual', 't2a-assess-transfer'],
])('continues %s after %s, even after a reveal', (root, last, next) => {
  for (const correct of [true, false]) {
    expect(resumeChain(root, [{ nodeId: last, correct }]).at(-1)?.id).toBe(next)
  }
})

it('teaches likelihood before asking for a classification', () => {
  const nodes = getChain('t1a-assess-hank-numeric-correct')
  expect(nodes.at(-1)?.id).toBe('t1a-likelihood')
  expect(nodes.map(n => n.text).join(' ')).toMatch(/impossible.*certain/i)
})

it.each(['t1b', 't2a'])('does not use aggregate counts as proof of independence at %s', prefix => {
  const node = getNode(prefix + '-assess-conceptual')
  expect(node?.options?.some(o => o.correct && /order/.test(o.text))).toBe(true)
  expect(getNode(prefix + '-assess-conceptual-correct')?.text).not.toMatch(/proves it/)
})

it('does not repeat a finished gate after a reload', () => {
  expect(resumeChain('t2a-assess-intro', [{ nodeId: 't2a-assess-transfer', correct: true }])).toEqual([])
})

it('restores the next incomplete Hank prompt and does not repeat the likelihood item', () => {
  expect(resumeChain('t1a-pattern-001', [{ nodeId: 't1a-assess-hank-001', correct: false }]).at(-1)?.id)
    .toBe('t1a-assess-hank-numeric')
  expect(resumeChain('t1a-pattern-001', [{ nodeId: 't1a-likelihood', correct: true }])).toEqual([])
})

it('preserves a completed hand at the boundary instead of dealing twice', () => {
  const game = startHand({ ...createGame(), noDraw: true })
  const done = playerBet(game, 5)
  expect(restoreHand(game, done, 1)).toEqual(done)
})

it('checks through a short stack without creating a zero-seed call', () => {
  const game = startHand({ ...createGame(10, 5, 10), noDraw: true })
  expect(playerCheck(game)).toMatchObject({ phase: 'done', npcPendingBet: false })
})

it('prefers a saved table over the opponent name when deciding whether to advance', () => {
  expect(resumeTable('Substitute', 0, true, false, 'table')).toBe('enter1b')
  expect(resumeTable('Substitute', 0, true, false, 'table1b')).toBe('table1b')
  expect(resumeTable('Substitute', 0, true, true, 'table2a')).toBe('table2a')
})
