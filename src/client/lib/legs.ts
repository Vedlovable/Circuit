import type { LegId } from '../../shared/types'

export interface LegMeta {
  id: LegId
  number: 1 | 2 | 3 | 4 | 5
  name: string
  shortLabel: string
  accentVar: string
  defaultBudgetMs: number
  oneLineRule: string
  howItWorks: string
}

export const LEG_ORDER: readonly LegId[] = ['halve', 'machine', 'fewer', 'unan']

export const LEGS: Record<LegId, LegMeta> = {
  blink: {
    id: 'blink',
    number: 1,
    name: 'BLINK',
    shortLabel: 'BLK',
    accentVar: 'var(--c-blink)',
    defaultBudgetMs: 45000,
    oneLineRule: 'Tap the one impossible detail in the scene.',
    howItWorks:
      'BLINK shows an everyday scene with one deliberately broken detail—an impossible count, pairing, or proportion. Spot and tap the anomaly quickly for full points.'
  },
  halve: {
    id: 'halve',
    number: 1,
    name: 'HALVE',
    shortLabel: 'HLV',
    accentVar: 'var(--c-halve)',
    defaultBudgetMs: 150000,
    oneLineRule: 'Slice the shape into equal-area pieces without crossing forbidden zones.',
    howItWorks:
      'HALVE tests geometric calm. Draw straight cuts across the polygon to split it into K equal-area regions while steering clear of hatched forbidden zones.'
  },
  machine: {
    id: 'machine',
    number: 2,
    name: 'THE MACHINE',
    shortLabel: 'MCH',
    accentVar: 'var(--c-machine)',
    defaultBudgetMs: 120000,
    oneLineRule: 'Probe the machine to deduce its hidden acceptance rule.',
    howItWorks:
      'THE MACHINE accepts some inputs and rejects others according to a secret rule. Test candidate inputs, then identify the rule with probes to spare.'
  },
  fewer: {
    id: 'fewer',
    number: 3,
    name: 'FEWER QUESTIONS',
    shortLabel: 'FWQ',
    accentVar: 'var(--c-fewer)',
    defaultBudgetMs: 90000,
    oneLineRule: 'Identify the secret target in as few yes/no questions as possible.',
    howItWorks:
      'FEWER QUESTIONS narrows a grid of items using binary splits. Ask the sharpest questions first to isolate the hidden target with minimal queries.'
  },
  unan: {
    id: 'unan',
    number: 4,
    name: 'UNANIMOUS',
    shortLabel: 'UNA',
    accentVar: 'var(--c-unan)',
    defaultBudgetMs: 20000,
    oneLineRule: 'Sketch the prompt in up to six strokes so players recognize it.',
    howItWorks:
      'UNANIMOUS is a rapid six-stroke visual prompt. Draw an unmistakable silhouette under tight time pressure so the crowd matches it.'
  }
}
