import { mulberry32 } from '../../../shared/seed'
import { RANKED_LISTS } from '../../../shared/content/rankedLists'

export interface FewerPublicPayload {
  topic: string
  items: string[]
  comparisonTemplate: string
}

export interface FewerServerKey {
  correctOrder: string[]
  ordinalValues: Record<string, number>
  comparisonTemplate: string
}

function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

export function generate(
  seed: number,
  _date: string,
): { publicPayload: FewerPublicPayload; serverKey: FewerServerKey } {
  const rng = mulberry32(seed)
  const list = RANKED_LISTS[Math.floor(rng() * RANKED_LISTS.length)]

  const correctOrder = [...list.items].sort((a, b) => a.rank - b.rank).map((i) => i.label)
  const shuffled = shuffleWithRng(list.items, rng).map((i) => i.label)

  // Guarantee display order is never trivially identical to correctOrder
  if (shuffled.length > 1 && shuffled.every((label, idx) => label === correctOrder[idx])) {
    ;[shuffled[0], shuffled[1]] = [shuffled[1], shuffled[0]]
  }

  return {
    publicPayload: {
      topic: list.topic,
      items: shuffled,
      comparisonTemplate: list.comparisonTemplate,
    },
    serverKey: {
      correctOrder,
      ordinalValues: Object.fromEntries(list.items.map((i) => [i.label, i.value])),
      comparisonTemplate: list.comparisonTemplate,
    },
  }
}
