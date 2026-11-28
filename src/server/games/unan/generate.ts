import { mulberry32 } from '../../../shared/seed'
import { DRAW_PROMPTS } from '../../../shared/content/prompts'
import { ANCHOR_GHOSTS } from '../../../shared/content/anchorGhosts'

export interface UnanPublicPayload {
  word: string
  maxStrokes: 6
}

export interface UnanServerKey {
  word: string
  anchorGrid: number[]
  percentileTable: number[]
}

export function generate(
  seed: number,
  _date: string,
): { publicPayload: UnanPublicPayload; serverKey: UnanServerKey } {
  const rng = mulberry32(seed)
  const prompt = DRAW_PROMPTS[Math.floor(rng() * DRAW_PROMPTS.length)]
  const ghost = ANCHOR_GHOSTS[prompt.word]

  return {
    publicPayload: { word: prompt.word, maxStrokes: 6 },
    serverKey: {
      word: prompt.word,
      anchorGrid: ghost?.grid ?? new Array(1024).fill(0),
      percentileTable: ghost?.percentileTable ?? Array.from({ length: 101 }, (_, i) => i),
    },
  }
}
