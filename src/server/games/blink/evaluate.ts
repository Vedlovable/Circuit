import type { TapTier } from '../../../shared/types'
import type { BlinkServerKey } from './generate'

export type { TapTier }

export interface TapResult {
  tier: TapTier
  score: number
  correct: boolean
  explanation?: string
  targetPartId?: string
  isFinished: boolean
}

export function evaluateTap(
  serverKey: BlinkServerKey,
  partId: string | null,
  currentTaps: number,
  elapsedMs: number,
): TapResult {
  if (elapsedMs < 2000) {
    throw new Error('ELAPSED_TOO_FAST')
  }

  const tapNumber = currentTaps + 1
  const isCorrect = partId !== null && partId === serverKey.targetPartId

  if (isCorrect) {
    if (tapNumber === 1) {
      return {
        tier: 1,
        score: serverKey.scores.tap1,
        correct: true,
        explanation: serverKey.explanation,
        targetPartId: serverKey.targetPartId,
        isFinished: true,
      }
    }
    if (tapNumber === 2) {
      return {
        tier: 2,
        score: serverKey.scores.tap2,
        correct: true,
        explanation: serverKey.explanation,
        targetPartId: serverKey.targetPartId,
        isFinished: true,
      }
    }
    return {
      tier: 3,
      score: serverKey.scores.tap3,
      correct: true,
      explanation: serverKey.explanation,
      targetPartId: serverKey.targetPartId,
      isFinished: true,
    }
  }

  if (tapNumber >= 3 || partId === null) {
    return {
      tier: 'miss',
      score: serverKey.scores.miss,
      correct: false,
      explanation: serverKey.explanation,
      targetPartId: serverKey.targetPartId,
      isFinished: true,
    }
  }

  return {
    tier: tapNumber as 1 | 2,
    score: 0,
    correct: false,
    isFinished: false,
  }
}
