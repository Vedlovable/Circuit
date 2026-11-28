import { describe, expect, it } from 'vitest'
import { compareItems, scoreOrder } from '../evaluate'
import type { FewerServerKey } from '../generate'

describe('Fewer Questions - evaluate', () => {
  const dummyKey: FewerServerKey = {
    correctOrder: ['cheetah', 'pronghorn', 'springbok', 'lion', 'greyhound', 'horse', 'rabbit', 'human'],
    ordinalValues: {
      cheetah: 112,
      pronghorn: 98,
      springbok: 88,
      lion: 80,
      greyhound: 72,
      horse: 70,
      rabbit: 56,
      human: 45,
    },
    comparisonTemplate: '{a} is faster than {b}',
  }

  describe('compareItems', () => {
    it('correctly replaces {a} with winner and {b} with loser when a < b', () => {
      const res = compareItems(dummyKey, 'cheetah', 'lion')
      expect(res.winner).toBe('cheetah')
      expect(res.loser).toBe('lion')
      expect(res.sentence).toBe('cheetah is faster than lion')
    })

    it('correctly replaces {a} with winner and {b} with loser when b < a', () => {
      const res = compareItems(dummyKey, 'human', 'pronghorn')
      expect(res.winner).toBe('pronghorn')
      expect(res.loser).toBe('human')
      expect(res.sentence).toBe('pronghorn is faster than human')
    })

    it('throws when an item is unknown', () => {
      expect(() => compareItems(dummyKey, 'cheetah', 'unknown_animal')).toThrow('UNKNOWN_ITEM')
      expect(() => compareItems(dummyKey, 'unknown_animal', 'human')).toThrow('UNKNOWN_ITEM')
    })

    it('throws when items are identical', () => {
      expect(() => compareItems(dummyKey, 'cheetah', 'cheetah')).toThrow('IDENTICAL_ITEMS')
    })
  })

  describe('scoreOrder', () => {
    it('scores 100 for perfect order (all 7 correct adjacencies)', () => {
      const playerOrder = [...dummyKey.correctOrder]
      const result = scoreOrder(dummyKey, playerOrder)

      expect(result.score).toBe(100)
      expect(result.correctAdjacentPairs).toBe(7)
      expect(result.totalPairs).toBe(7)
      expect(result.pairMatches).toEqual([true, true, true, true, true, true, true])
      expect(result.correctOrder).toEqual(dummyKey.correctOrder)
    })

    it('scores 86 for 6 of 7 correct adjacencies (e.g. moving last element to first)', () => {
      // By putting 'human' (the last element) at the very front, the remaining 7 elements stay in order:
      // human->cheetah (F), cheetah->pronghorn (T), pronghorn->springbok (T), springbok->lion (T),
      // lion->greyhound (T), greyhound->horse (T), horse->rabbit (T).
      // Exactly 6 of 7 adjacencies match!
      const playerOrder = ['human', 'cheetah', 'pronghorn', 'springbok', 'lion', 'greyhound', 'horse', 'rabbit']
      const result = scoreOrder(dummyKey, playerOrder)
      expect(result.correctAdjacentPairs).toBe(6)
      expect(result.score).toBe(86) // Math.round(100 * 6 / 7)
    })

    it('scores Math.round(100 * correctPairs / 7) correctly', () => {
      // playerOrder with 4 correct pairs:
      const playerOrder = ['cheetah', 'pronghorn', 'springbok', 'lion', 'greyhound', 'rabbit', 'horse', 'human']
      const result = scoreOrder(dummyKey, playerOrder)
      expect(result.correctAdjacentPairs).toBe(4)
      expect(result.score).toBe(57)
      expect(result.pairMatches).toEqual([true, true, true, true, false, false, false])
    })

    it('scores 0 when 0 adjacencies match (reversed order)', () => {
      const reversed = [...dummyKey.correctOrder].reverse()
      const result = scoreOrder(dummyKey, reversed)
      expect(result.correctAdjacentPairs).toBe(0)
      expect(result.score).toBe(0)
      expect(result.pairMatches).toEqual([false, false, false, false, false, false, false])
    })

    it('throws when order length is not 8', () => {
      expect(() => scoreOrder(dummyKey, ['cheetah', 'pronghorn'])).toThrow('INVALID_ORDER_LENGTH')
      expect(() => scoreOrder(dummyKey, [...dummyKey.correctOrder, 'extra'])).toThrow('INVALID_ORDER_LENGTH')
    })
  })
})
