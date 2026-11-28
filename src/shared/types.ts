export type LegId = 'blink' | 'halve' | 'machine' | 'fewer' | 'unan'

export type LegScores = Record<LegId, number>  // each 0–100

export type RunState = 'idle' | 'running' | 'done' | 'practice'

export type TapTier = 1 | 2 | 3 | 'miss'

export type ProbeResult = 'IN' | 'OUT'

export interface DailyPayload {
  date: string            // "YYYY-MM-DD" UTC
  seed: number
  dayNumber: number
  budgets: Record<LegId, number>  // milliseconds
  publicPayloads: Record<LegId, unknown>
}

export interface RunMeta {
  alreadyPlayed: boolean
  runState: RunState
  scores?: LegScores
}

export type Stroke = { points: Array<{ x: number; y: number }> }
