import { BLINK_SCENES } from '../../shared/content/blinkParts'
import { MACHINE_ITEMS } from '../../shared/content/itemBank'
import {
  computePieceAreas,
  lineIntersectsCircle,
  type CutLine,
} from '../../shared/halveGeometry'
import type { DailyPayload, LegId, RunMeta } from '../../shared/types'

export interface DailyApiResponse extends DailyPayload, RunMeta {
  isStaleDate: boolean
  currentDate: string
}

export interface StartRunApiResponse {
  ok?: boolean
  currentLeg?: LegId
  legPayload?: unknown
  alreadyPlayed: boolean
}

export interface UserStats {
  streak: number
  bestTotal: number
  todayPercentile: number
  perLegHistory?: Array<{
    date: string
    totalScore: number
    scores?: Record<string, number>
  }>
}

export interface ShareResponse {
  ok: boolean
  shared: boolean
  duplicate?: boolean
}

export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; status: number }

export function todayUTC(): string {
  return new Date().toISOString().slice(0, 10)
}

const DEV_BLINK_SCENE = BLINK_SCENES[0]
const DEV_BLINK_PUBLIC = {
  sceneId: DEV_BLINK_SCENE.id,
  template: DEV_BLINK_SCENE.template,
  parts: DEV_BLINK_SCENE.parts.map(
    ({ isAnomaly: _a, anomalyCategory: _c, anomalyDescription: _d, ...rest }) => rest
  )
}
let devBlinkTapCount = 0
const devBlinkCrowd: Record<string, number> = {
  [DEV_BLINK_SCENE.anomalyPartId]: 14,
  plate: 4,
  spoon: 3
}

const DEV_MACHINE_BANK = MACHINE_ITEMS.filter((item) => item.family === 'NUMBER')
const DEV_MACHINE_RULE = 'is_even'
const DEV_MACHINE_PROBE_BUDGET = 5
const DEV_MACHINE_PUBLIC = {
  items: DEV_MACHINE_BANK.map(({ id, display, family }) => ({ id, display, family })),
  probeCount: DEV_MACHINE_PROBE_BUDGET,
  ruleCardFamilies: ['NUMBER']
}
const DEV_MACHINE_CLASSIFY: Record<string, boolean> = Object.fromEntries(
  DEV_MACHINE_BANK.map((item) => [item.id, Boolean(item.tags[DEV_MACHINE_RULE])])
)
let devMachineProbesUsed = 0
const devMachineCrowd = {
  totalProbes: 18,
  playerCount: 6
}

const DEV_HALVE_PUBLIC = {
  polygonSvgPath: 'M 50.0,14.0 L 82.0,32.0 L 76.0,78.0 L 50.0,88.0 L 20.0,72.0 L 18.0,30.0 Z',
  K: 3,
  forbiddenZones: [{ cx: 36, cy: 48, r: 6 }],
  totalArea: 3294
}
const DEV_HALVE_TARGET_AREA = DEV_HALVE_PUBLIC.totalArea / DEV_HALVE_PUBLIC.K
let devHalveCuts: CutLine[] = []

const DEV_FEWER_ITEMS = [
  'cheetah',
  'pronghorn',
  'springbok',
  'lion',
  'greyhound',
  'horse',
  'human',
  'rabbit'
]
const DEV_FEWER_PUBLIC = {
  topic: 'Animals ranked by top running speed',
  items: ['springbok', 'rabbit', 'lion', 'horse', 'pronghorn', 'human', 'cheetah', 'greyhound'],
  comparisonTemplate: '{a} is faster than {b}'
}
let devFewerComparisonsUsed = 0

const DEV_UNAN_PUBLIC = {
  word: 'bicycle',
  maxStrokes: 6
}

function getDevMockResponse<T>(path: string, body?: unknown): ApiResult<T> | null {
  if (!import.meta.env.DEV) return null

  const today = todayUTC()
  const params =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null
  const forceStale = params?.get('stale') === '1'

  if (path === '/api/daily') {
    const stub: DailyApiResponse = {
      date: forceStale ? '2026-01-01' : today,
      seed: 12345,
      dayNumber: 128,
      budgets: {
        blink: 0,
        halve: 150000,
        machine: 120000,
        fewer: 90000,
        unan: 20000
      },
      publicPayloads: {
        blink: {},
        halve: DEV_HALVE_PUBLIC,
        machine: DEV_MACHINE_PUBLIC,
        fewer: DEV_FEWER_PUBLIC,
        unan: DEV_UNAN_PUBLIC
      },
      alreadyPlayed: false,
      runState: 'idle',
      isStaleDate: forceStale,
      currentDate: today
    }
    return { ok: true, data: stub as T }
  }

  if (path === '/api/run/start') {
    devBlinkTapCount = 0
    devHalveCuts = []
    devMachineProbesUsed = 0
    devFewerComparisonsUsed = 0
    const stub: StartRunApiResponse = {
      ok: true,
      currentLeg: 'halve',
      legPayload: DEV_HALVE_PUBLIC,
      alreadyPlayed: false
    }
    return { ok: true, data: stub as T }
  }

  if (path === '/api/leg/blink/tap') {
    const payload = (body ?? {}) as { partId?: string | null; elapsedMs?: number }
    const elapsedMs = typeof payload.elapsedMs === 'number' ? payload.elapsedMs : 0
    if (elapsedMs < 2000) {
      return { ok: false, error: 'ELAPSED_TOO_FAST', status: 400 }
    }
    const partId = payload.partId ?? null
    if (partId) {
      devBlinkCrowd[partId] = (devBlinkCrowd[partId] ?? 0) + 1
    }
    devBlinkTapCount += 1
    const anomaly = DEV_BLINK_SCENE.parts.find((p) => p.isAnomaly)
    const explanation = anomaly?.anomalyDescription ?? 'Anomaly found.'
    const isCorrect = partId !== null && partId === DEV_BLINK_SCENE.anomalyPartId
    if (isCorrect) {
      const score = devBlinkTapCount === 1 ? 100 : devBlinkTapCount === 2 ? 70 : 45
      const tier = devBlinkTapCount === 1 ? 1 : devBlinkTapCount === 2 ? 2 : 3
      return {
        ok: true,
        data: {
          tier,
          score,
          correct: true,
          explanation,
          targetPartId: DEV_BLINK_SCENE.anomalyPartId,
          isFinished: true,
          tapsUsed: devBlinkTapCount
        } as T
      }
    }
    if (devBlinkTapCount >= 3 || partId === null) {
      return {
        ok: true,
        data: {
          tier: 'miss',
          score: 15,
          correct: false,
          explanation,
          targetPartId: DEV_BLINK_SCENE.anomalyPartId,
          isFinished: true,
          tapsUsed: devBlinkTapCount
        } as T
      }
    }
    return {
      ok: true,
      data: {
        tier: devBlinkTapCount as 1 | 2,
        score: 0,
        correct: false,
        isFinished: false,
        tapsUsed: devBlinkTapCount
      } as T
    }
  }

  if (path === '/api/crowd/blink') {
    return {
      ok: true,
      data: { heatmap: { ...devBlinkCrowd } } as T
    }
  }

  if (path === '/api/leg/machine/probe') {
    const payload = (body ?? {}) as { itemId?: string }
    if (!payload.itemId || !(payload.itemId in DEV_MACHINE_CLASSIFY)) {
      return { ok: false, error: 'Unknown probe itemId', status: 400 }
    }
    if (devMachineProbesUsed >= DEV_MACHINE_PROBE_BUDGET) {
      return { ok: false, error: 'Probe budget exceeded', status: 403 }
    }
    devMachineProbesUsed += 1
    return {
      ok: true,
      data: {
        result: DEV_MACHINE_CLASSIFY[payload.itemId] ? 'IN' : 'OUT',
        probesRemaining: Math.max(0, DEV_MACHINE_PROBE_BUDGET - devMachineProbesUsed),
        probesUsed: devMachineProbesUsed
      } as T
    }
  }

  if (path === '/api/leg/machine/answer') {
    const payload = (body ?? {}) as {
      mode?: 'rule' | 'classify'
      rule?: { family: string; predicateNames: string[] }
      classification?: boolean
      testItemId?: string
      elapsedMs?: number
    }
    const elapsedMs = typeof payload.elapsedMs === 'number' ? payload.elapsedMs : 0
    if (elapsedMs < 2000) {
      return { ok: false, error: 'ELAPSED_TOO_FAST', status: 400 }
    }
    let correct = false
    if (payload.mode === 'rule') {
      const preds = payload.rule?.predicateNames ?? []
      correct = preds.length === 1 && preds[0] === DEV_MACHINE_RULE
    } else if (
      payload.mode === 'classify' &&
      payload.testItemId &&
      payload.classification !== undefined
    ) {
      correct = payload.classification === Boolean(DEV_MACHINE_CLASSIFY[payload.testItemId])
    }
    const unused = Math.max(0, DEV_MACHINE_PROBE_BUDGET - devMachineProbesUsed)
    const bonus = payload.mode === 'rule' ? 24 : 8
    const score = correct ? Math.min(100, Math.max(20, 20 + 12 * unused + bonus)) : 0
    devMachineCrowd.totalProbes += devMachineProbesUsed
    devMachineCrowd.playerCount += 1
    return {
      ok: true,
      data: {
        correct,
        score,
        trueRule: [DEV_MACHINE_RULE],
        explanation: `The rule was: ${DEV_MACHINE_RULE}`,
        classify: DEV_MACHINE_CLASSIFY,
        probesUsed: devMachineProbesUsed,
        probeCount: DEV_MACHINE_PROBE_BUDGET
      } as T
    }
  }

  if (path === '/api/crowd/machine') {
    const avg =
      devMachineCrowd.playerCount > 0
        ? Math.round((devMachineCrowd.totalProbes / devMachineCrowd.playerCount) * 10) / 10
        : 0
    return {
      ok: true,
      data: { avgProbesUsed: avg, playerCount: devMachineCrowd.playerCount } as T
    }
  }

  if (path === '/api/leg/halve/commit') {
    const payload = (body ?? {}) as { cut?: CutLine }
    if (!payload.cut) {
      return { ok: false, error: 'Invalid cut payload', status: 400 }
    }
    const maxCuts = DEV_HALVE_PUBLIC.K - 1
    if (devHalveCuts.length >= maxCuts) {
      return { ok: false, error: 'Cut budget exceeded', status: 403 }
    }
    if (DEV_HALVE_PUBLIC.forbiddenZones.some((z) => lineIntersectsCircle(payload.cut!, z))) {
      return { ok: false, error: 'Cut intersects forbidden zone', status: 400 }
    }
    devHalveCuts = [...devHalveCuts, payload.cut]
    return {
      ok: true,
      data: {
        cutsUsed: devHalveCuts.length,
        cutsRemaining: Math.max(0, maxCuts - devHalveCuts.length)
      } as T
    }
  }

  if (path === '/api/leg/halve/answer') {
    const payload = (body ?? {}) as { cuts?: CutLine[]; elapsedMs?: number }
    const elapsedMs = typeof payload.elapsedMs === 'number' ? payload.elapsedMs : 0
    if (elapsedMs < 2000) {
      return { ok: false, error: 'ELAPSED_TOO_FAST', status: 400 }
    }
    const cuts = Array.isArray(payload.cuts) ? payload.cuts : devHalveCuts
    for (const cut of cuts) {
      if (DEV_HALVE_PUBLIC.forbiddenZones.some((z) => lineIntersectsCircle(cut, z))) {
        return { ok: false, error: 'Cut intersects forbidden zone', status: 400 }
      }
    }
    const areas = computePieceAreas(DEV_HALVE_PUBLIC.polygonSvgPath, cuts)
    const maxErr = areas.reduce(
      (max, a) => Math.max(max, Math.abs(a - DEV_HALVE_TARGET_AREA) / DEV_HALVE_TARGET_AREA),
      0
    )
    const score =
      maxErr < 0.005 ? 100 : maxErr >= 0.6 ? 0 : Math.round(100 * Math.exp(-4 * maxErr))
    return {
      ok: true,
      data: {
        score,
        areas,
        targetArea: DEV_HALVE_TARGET_AREA,
        err: maxErr
      } as T
    }
  }

  if (path === '/api/leg/fewer/compare') {
    const payload = (body ?? {}) as { itemA?: string; itemB?: string }
    const { itemA = '', itemB = '' } = payload
    const idxA = DEV_FEWER_ITEMS.indexOf(itemA)
    const idxB = DEV_FEWER_ITEMS.indexOf(itemB)
    if (idxA === -1 || idxB === -1) {
      return { ok: false, error: 'Unknown item', status: 400 }
    }
    if (devFewerComparisonsUsed >= 4) {
      return { ok: false, error: 'Comparison budget exceeded', status: 403 }
    }
    devFewerComparisonsUsed += 1
    const winner = idxA < idxB ? itemA : itemB
    const loser = idxA < idxB ? itemB : itemA
    const sentence = DEV_FEWER_PUBLIC.comparisonTemplate
      .replace('{a}', winner)
      .replace('{b}', loser)
    return {
      ok: true,
      data: {
        winner,
        loser,
        sentence,
        comparisonsRemaining: Math.max(0, 4 - devFewerComparisonsUsed)
      } as T
    }
  }

  if (path === '/api/leg/fewer/answer') {
    const payload = (body ?? {}) as { order?: string[]; elapsedMs?: number }
    const elapsedMs = typeof payload.elapsedMs === 'number' ? payload.elapsedMs : 0
    if (elapsedMs < 2000) {
      return { ok: false, error: 'ELAPSED_TOO_FAST', status: 400 }
    }
    const playerOrder = Array.isArray(payload.order) ? payload.order : [...DEV_FEWER_ITEMS]
    const trueAdjacencies = new Set<string>()
    for (let i = 0; i < DEV_FEWER_ITEMS.length - 1; i++) {
      trueAdjacencies.add(`${DEV_FEWER_ITEMS[i]}->${DEV_FEWER_ITEMS[i + 1]}`)
    }
    let correctPairs = 0
    const pairMatches: boolean[] = []
    for (let i = 0; i < playerOrder.length - 1; i++) {
      const match = trueAdjacencies.has(`${playerOrder[i]}->${playerOrder[i + 1]}`)
      pairMatches.push(match)
      if (match) correctPairs++
    }
    const score = Math.round((100 * correctPairs) / 7)
    return {
      ok: true,
      data: {
        score,
        correctAdjacentPairs: correctPairs,
        totalPairs: 7,
        correctOrder: DEV_FEWER_ITEMS,
        pairMatches
      } as T
    }
  }

  if (path === '/api/crowd/fewer') {
    return {
      ok: true,
      data: {
        mostAskedPairs: [
          { pair: 'cheetah vs lion', count: 14 },
          { pair: 'horse vs human', count: 9 },
          { pair: 'springbok vs pronghorn', count: 6 }
        ]
      } as T
    }
  }

  if (path === '/api/leg/unan/submit' || path === '/api/leg/unan/answer') {
    const payload = (body ?? {}) as {
      strokes?: Array<{ points: Array<{ x: number; y: number }> }>
      elapsedMs?: number
    }
    const elapsedMs = typeof payload.elapsedMs === 'number' ? payload.elapsedMs : 0
    if (elapsedMs < 2000) {
      return { ok: false, error: 'ELAPSED_TOO_FAST', status: 400 }
    }
    const strokes = Array.isArray(payload.strokes) ? payload.strokes : []
    if (strokes.length > 6) {
      return { ok: false, error: 'MAX_STROKES_EXCEEDED', status: 400 }
    }

    const anchorGrid = new Array(1024).fill(0)
    for (let angle = 0; angle < 360; angle += 15) {
      const rad = (angle * Math.PI) / 180
      const x1 = Math.round(8 + 5 * Math.cos(rad))
      const y1 = Math.round(20 + 5 * Math.sin(rad))
      if (x1 >= 0 && x1 < 32 && y1 >= 0 && y1 < 32) anchorGrid[y1 * 32 + x1] = 1
      const x2 = Math.round(24 + 5 * Math.cos(rad))
      const y2 = Math.round(20 + 5 * Math.sin(rad))
      if (x2 >= 0 && x2 < 32 && y2 >= 0 && y2 < 32) anchorGrid[y2 * 32 + x2] = 1
    }
    for (let x = 8; x <= 24; x++) {
      anchorGrid[20 * 32 + x] = 1
      anchorGrid[14 * 32 + x] = 1
    }

    const playerGrid = new Array(1024).fill(0)
    for (const s of strokes) {
      for (const p of s.points || []) {
        const gx = Math.max(0, Math.min(31, Math.round((p.x / 100) * 31)))
        const gy = Math.max(0, Math.min(31, Math.round((p.y / 100) * 31)))
        playerGrid[gy * 32 + gx] = 1
        if (gx + 1 < 32) playerGrid[gy * 32 + gx + 1] = 1
        if (gy + 1 < 32) playerGrid[(gy + 1) * 32 + gx] = 1
      }
    }

    let intersection = 0
    let union = 0
    for (let i = 0; i < 1024; i++) {
      if (playerGrid[i] && anchorGrid[i]) intersection++
      if (playerGrid[i] || anchorGrid[i]) union++
    }
    const rawIou = union > 0 ? intersection / union : 0
    const iou = strokes.length > 0 ? Math.max(0.35, Math.min(0.92, rawIou + 0.35)) : 0
    const score = strokes.length > 0 ? Math.round(50 + 45 * iou) : 0

    return {
      ok: true,
      data: {
        score,
        iou: Math.round(iou * 100) / 100,
        playerGrid,
        anchorGrid,
        totalScore: Math.round(score * 2.5 + 400)
      } as T
    }
  }

  if (path === '/api/crowd/unan') {
    return {
      ok: true,
      data: { aggregateGhost: new Array(1024).fill(0) } as T
    }
  }

  if (path === '/api/me/stats') {
    const stub: UserStats = {
      streak: 3,
      bestTotal: 840,
      todayPercentile: 72,
      perLegHistory: []
    }
    return { ok: true, data: stub as T }
  }

  if (path === '/api/share') {
    const stub: ShareResponse = {
      ok: true,
      shared: true
    }
    return { ok: true, data: stub as T }
  }

  return null
}

export async function fetchApi<T>(
  path: string,
  method: 'GET' | 'POST' = 'GET',
  body?: unknown,
  extraHeaders?: Record<string, string>
): Promise<ApiResult<T>> {
  const devMock = getDevMockResponse<T>(path, body)
  if (devMock) {
    return devMock
  }

  const nonce =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`

  const headers: Record<string, string> = {
    'x-idempotency-nonce': nonce,
    ...extraHeaders
  }

  let payloadBody: string | undefined
  if (method === 'POST') {
    headers['Content-Type'] = 'application/json'
    const baseObj =
      body && typeof body === 'object' && !Array.isArray(body)
        ? (body as Record<string, unknown>)
        : {}
    payloadBody = JSON.stringify({
      nonce,
      ...baseObj
    })
  }

  try {
    const response = await fetch(path, {
      method,
      headers,
      body: payloadBody
    })

    const text = await response.text()
    let parsed: unknown = null
    if (text) {
      try {
        parsed = JSON.parse(text)
      } catch {
        parsed = null
      }
    }

    if (!response.ok) {
      const errorMsg =
        parsed &&
        typeof parsed === 'object' &&
        'error' in parsed &&
        typeof (parsed as { error: unknown }).error === 'string'
          ? (parsed as { error: string }).error
          : response.statusText || 'Request failed'
      return { ok: false, error: errorMsg, status: response.status }
    }

    return { ok: true, data: parsed as T }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Network error'
    return { ok: false, error: message, status: 0 }
  }
}

export async function fetchStats(): Promise<ApiResult<UserStats>> {
  return fetchApi<UserStats>('/api/me/stats', 'GET')
}

export async function postShareComment(
  shareString: string,
  nonce?: string
): Promise<ApiResult<ShareResponse>> {
  return fetchApi<ShareResponse>('/api/share', 'POST', { shareString, nonce })
}
