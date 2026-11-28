import type { FewerServerKey } from './generate'

export interface CompareResult {
  winner: string
  loser: string
  sentence: string
}

export interface ScoreOrderResult {
  score: number
  correctAdjacentPairs: number
  totalPairs: 7
  correctOrder: string[]
  pairMatches: boolean[] // length 7, whether pair i->i+1 matches true adjacency
}

export function compareItems(
  serverKey: FewerServerKey,
  itemA: string,
  itemB: string,
): CompareResult {
  const idxA = serverKey.correctOrder.indexOf(itemA)
  const idxB = serverKey.correctOrder.indexOf(itemB)

  if (idxA === -1 || idxB === -1) {
    throw new Error('UNKNOWN_ITEM')
  }
  if (idxA === idxB) {
    throw new Error('IDENTICAL_ITEMS')
  }

  // Smaller index = higher rank (Rank 1 is first in correctOrder)
  const winner = idxA < idxB ? itemA : itemB
  const loser = idxA < idxB ? itemB : itemA

  const sentence = serverKey.comparisonTemplate
    .replace('{a}', winner)
    .replace('{b}', loser)

  return { winner, loser, sentence }
}

export function scoreOrder(
  serverKey: FewerServerKey,
  playerOrder: string[],
): ScoreOrderResult {
  if (playerOrder.length !== 8) {
    throw new Error('INVALID_ORDER_LENGTH')
  }

  // True adjacencies as set of "A->B" strings
  const trueAdjacencies = new Set<string>()
  for (let i = 0; i < serverKey.correctOrder.length - 1; i++) {
    trueAdjacencies.add(`${serverKey.correctOrder[i]}->${serverKey.correctOrder[i + 1]}`)
  }

  let correctPairs = 0
  const pairMatches: boolean[] = []

  for (let i = 0; i < playerOrder.length - 1; i++) {
    const pair = `${playerOrder[i]}->${playerOrder[i + 1]}`
    const match = trueAdjacencies.has(pair)
    pairMatches.push(match)
    if (match) {
      correctPairs++
    }
  }

  const score = Math.round((100 * correctPairs) / 7)

  return {
    score,
    correctAdjacentPairs: correctPairs,
    totalPairs: 7,
    correctOrder: serverKey.correctOrder,
    pairMatches,
  }
}
