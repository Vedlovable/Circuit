import type { MachineServerKey } from './generate'

export type AnswerMode = 'rule' | 'classify'

export interface MachineAnswerInput {
  mode: AnswerMode
  rule?: { family: string; predicateNames: string[] }
  classification?: boolean
  testItemId?: string
}

export interface MachineAnswerResult {
  correct: boolean
  score: number
  trueRule: string[]
  explanation: string
}

export function evaluateProbe(serverKey: MachineServerKey, itemId: string): 'IN' | 'OUT' {
  return serverKey.classify[itemId] ? 'IN' : 'OUT'
}

export function evaluateAnswer(
  serverKey: MachineServerKey,
  input: MachineAnswerInput,
  probesUsed: number,
  elapsedMs: number,
): MachineAnswerResult {
  if (elapsedMs < 2000) {
    throw new Error('ELAPSED_TOO_FAST')
  }

  const unused = Math.max(0, serverKey.probeCount - probesUsed)
  let correct = false

  if (input.mode === 'rule') {
    const playerPreds = input.rule?.predicateNames ?? []
    const truePreds = serverKey.predicateNames
    const uniquePlayerPreds = new Set(playerPreds)
    correct =
      playerPreds.length === truePreds.length &&
      uniquePlayerPreds.size === truePreds.length &&
      truePreds.every((p) => uniquePlayerPreds.has(p))
  } else if (input.mode === 'classify') {
    if (
      input.testItemId &&
      Object.prototype.hasOwnProperty.call(serverKey.classify, input.testItemId) &&
      input.classification !== undefined
    ) {
      correct = input.classification === serverKey.classify[input.testItemId]
    }
  }

  let score = 0
  if (correct) {
    const bonus = input.mode === 'rule' ? 24 : 8
    score = Math.min(100, Math.max(20, 20 + 12 * unused + bonus))
  }

  return {
    correct,
    score,
    trueRule: serverKey.predicateNames,
    explanation: `The rule was: ${serverKey.predicateNames.join(' AND ')}`,
  }
}
