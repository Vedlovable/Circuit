import type { LegScores } from './types'

// SINGLE SOURCE OF TRUTH — weights live here and nowhere else
// BLINK removed from play; its weight redistributed across active legs
export const WEIGHTS = {
  B: 0,     // BLINK (removed — weight zeroed out)
  H: 0.25,  // HALVE
  M: 0.30,  // MACHINE
  F: 0.25,  // FEWER QUESTIONS
  U: 0.20,  // UNANIMOUS
} as const

export function computeTotal(legs: LegScores): number {
  return Math.round(
    (WEIGHTS.B * legs.blink +
     WEIGHTS.H * legs.halve +
     WEIGHTS.M * legs.machine +
     WEIGHTS.F * legs.fewer +
     WEIGHTS.U * legs.unan) * 10
  )
}
