import { mulberry32 } from '../../../shared/seed'
import { ALL_PREDICATES, Predicate } from '../../../shared/content/ruleGrammar'
import { MACHINE_ITEMS, MachineItem } from '../../../shared/content/itemBank'

// Probe budgets by weekday (0=Sunday)
const PROBE_BUDGETS = [3, 6, 6, 5, 5, 4, 3] // Sun=3, Mon=6, Tue=6, Wed=5, Thu=5, Fri=4, Sat=3

export interface MachinePublicPayload {
  items: Array<{ id: string; display: string; family: string }>
  probeCount: number
  ruleCardFamilies: string[]
}

export interface MachineServerKey {
  predicateNames: string[]
  classify: Record<string, boolean>
  probeCount: number
}

function buildClassify(items: MachineItem[], predicateName: string): Record<string, boolean> {
  return Object.fromEntries(items.map((item) => [item.id, item.tags[predicateName] ?? false]))
}

function isValidUniquePredicate(
  pred: Predicate,
  classify: Record<string, boolean>,
  familyItems: MachineItem[],
  familyPredicates: Predicate[],
): boolean {
  const values = Object.values(classify)
  if (!values.includes(true) || !values.includes(false)) {
    return false
  }

  const splitKey = familyItems.map((item) => (classify[item.id] ? '1' : '0')).join('')
  return familyPredicates
    .filter((p) => p.name !== pred.name)
    .every((otherPred) => {
      const otherSplit = familyItems
        .map((item) => (item.tags[otherPred.name] ? '1' : '0'))
        .join('')
      return otherSplit !== splitKey
    })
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
  date: string,
): { publicPayload: MachinePublicPayload; serverKey: MachineServerKey } {
  const rng = mulberry32(seed)
  const dow = new Date(date + 'T00:00:00Z').getUTCDay()
  const probeCount = PROBE_BUDGETS[dow]

  const families = ['NUMBER', 'WORD', 'EMOJI'] as const
  const family = families[Math.floor(rng() * families.length)]
  const familyItems = MACHINE_ITEMS.filter((i) => i.family === family)
  const familyPredicates = ALL_PREDICATES.filter((p) => p.family === family)

  let primaryPred: Predicate | null = null
  let classify: Record<string, boolean> = {}

  for (let attempt = 0; attempt < 20; attempt++) {
    const candidate = familyPredicates[Math.floor(rng() * familyPredicates.length)]
    const candidateClassify = buildClassify(familyItems, candidate.name)
    if (isValidUniquePredicate(candidate, candidateClassify, familyItems, familyPredicates)) {
      primaryPred = candidate
      classify = candidateClassify
      break
    }
  }

  if (!primaryPred) {
    for (const candidate of familyPredicates) {
      const candidateClassify = buildClassify(familyItems, candidate.name)
      if (isValidUniquePredicate(candidate, candidateClassify, familyItems, familyPredicates)) {
        primaryPred = candidate
        classify = candidateClassify
        break
      }
    }
  }

  if (!primaryPred) {
    throw new Error(`No unique non-trivial predicate found for family ${family}`)
  }

  const shuffledItems = shuffleWithRng(familyItems, rng)

  return {
    publicPayload: {
      items: shuffledItems.map(({ id, display, family: itemFamily }) => ({
        id,
        display,
        family: itemFamily,
      })),
      probeCount,
      ruleCardFamilies: [family],
    },
    serverKey: {
      predicateNames: [primaryPred.name],
      classify,
      probeCount,
    },
  }
}
