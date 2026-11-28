import { Hono } from 'hono'
import {
  evaluateHalve,
  lineIntersectsCircle,
  type CutLine,
} from '../../../games/halve/evaluate'
import type { HalvePublicPayload, HalveServerKey } from '../../../games/halve/generate'
import { authMiddleware, type AuthVariables } from '../../../middleware/auth'
import { dedupeNonce } from '../../../redis/atomic'
import { getRedis } from '../../../redis/client'
import K from '../../../redis/keys'

interface HalveCommitBody {
  cut?: CutLine
  nonce?: string
}

interface HalveAnswerBody {
  cuts?: CutLine[]
  nonce?: string
  elapsedMs?: number
}

function isValidCutLine(cut: unknown): cut is CutLine {
  if (!cut || typeof cut !== 'object') return false
  const c = cut as Record<string, unknown>
  return (
    typeof c.x1 === 'number' &&
    Number.isFinite(c.x1) &&
    typeof c.y1 === 'number' &&
    Number.isFinite(c.y1) &&
    typeof c.x2 === 'number' &&
    Number.isFinite(c.x2) &&
    typeof c.y2 === 'number' &&
    Number.isFinite(c.y2)
  )
}

async function loadHalvePublicPayload(
  redis: ReturnType<typeof getRedis>,
  todayUTC: string,
): Promise<HalvePublicPayload | null> {
  const raw = await redis.get(K.dailyLeg(todayUTC, 'halve'))
  if (raw) {
    try {
      return JSON.parse(raw) as HalvePublicPayload
    } catch {
      return null
    }
  }

  const indexRaw = await redis.hget(K.dailyIndex(todayUTC), 'publicPayloads')
  if (indexRaw) {
    try {
      const parsed = JSON.parse(indexRaw) as { halve?: HalvePublicPayload }
      return parsed.halve ?? null
    } catch {
      return null
    }
  }

  return null
}

const halveRouter = new Hono<{ Variables: AuthVariables }>({ strict: false })
halveRouter.use('*', authMiddleware)

halveRouter.post('/commit', async (c) => {
  const redis = getRedis()
  const userId = c.get('userId')
  const todayUTC = new Date().toISOString().slice(0, 10)

  const body = await c.req.json<HalveCommitBody>().catch(() => null)
  if (!body || !isValidCutLine(body.cut)) {
    return c.json({ error: 'Invalid cut payload' }, 400)
  }

  const cutLen = Math.hypot(body.cut.x2 - body.cut.x1, body.cut.y2 - body.cut.y1)
  if (cutLen < 1e-6) {
    return c.json({ error: 'Cut must have non-zero length' }, 400)
  }

  const nonce = body.nonce || c.req.header('x-idempotency-nonce')
  const cacheField = nonce ? `halveCommitResponse:${nonce}` : null
  const runKey = K.run(todayUTC, userId)

  if (nonce && cacheField) {
    const isNew = await dedupeNonce(redis, todayUTC, userId, nonce)
    if (!isNew) {
      const cached = await redis.hget(runKey, cacheField)
      if (cached) {
        return c.json(JSON.parse(cached))
      }
      return c.json({ error: 'Duplicate request in progress' }, 409)
    }
  }

  const runData = await redis.hgetall(runKey)
  if (!runData.currentLeg || runData.currentLeg !== 'halve' || runData.halveScore !== undefined) {
    return c.json({ error: 'HALVE leg is not active' }, 409)
  }

  const serverKeyRaw = await redis.get(K.dailyLegKey(todayUTC, 'halve'))
  if (!serverKeyRaw) {
    return c.json({ error: 'Daily HALVE key missing' }, 500)
  }
  const serverKey = JSON.parse(serverKeyRaw) as HalveServerKey

  const publicPayload = await loadHalvePublicPayload(redis, todayUTC)
  if (!publicPayload) {
    return c.json({ error: 'Daily HALVE payload missing' }, 500)
  }

  const maxCuts = Math.max(1, serverKey.K - 1)
  let priorCuts: CutLine[] = []
  if (runData.halveCuts) {
    try {
      const parsed = JSON.parse(runData.halveCuts) as unknown
      if (Array.isArray(parsed)) {
        priorCuts = parsed as CutLine[]
      }
    } catch {
      priorCuts = []
    }
  }

  if (priorCuts.length >= maxCuts) {
    return c.json({ error: 'Cut budget exceeded' }, 403)
  }

  const hitsForbidden = publicPayload.forbiddenZones.some((zone) =>
    lineIntersectsCircle(body.cut!, zone),
  )
  if (hitsForbidden) {
    return c.json({ error: 'Cut intersects forbidden zone' }, 400)
  }

  const nextCuts = [...priorCuts, body.cut]
  await redis.hset(runKey, {
    halveCuts: JSON.stringify(nextCuts),
    halveCutsUsed: nextCuts.length.toString(),
  })

  const response = {
    cutsUsed: nextCuts.length,
    cutsRemaining: Math.max(0, maxCuts - nextCuts.length),
  }

  if (cacheField) {
    await redis.hset(runKey, cacheField, JSON.stringify(response))
  }

  return c.json(response)
})

halveRouter.post('/answer', async (c) => {
  const redis = getRedis()
  const userId = c.get('userId')
  const todayUTC = new Date().toISOString().slice(0, 10)

  const body = await c.req.json<HalveAnswerBody>().catch(() => null)
  if (
    !body ||
    !Array.isArray(body.cuts) ||
    !body.cuts.every(isValidCutLine) ||
    typeof body.elapsedMs !== 'number' ||
    !Number.isFinite(body.elapsedMs)
  ) {
    return c.json({ error: 'Invalid answer payload' }, 400)
  }

  if (body.elapsedMs < 2000) {
    return c.json({ error: 'ELAPSED_TOO_FAST' }, 400)
  }

  const nonce = body.nonce || c.req.header('x-idempotency-nonce')
  const cacheField = nonce ? `halveAnswerResponse:${nonce}` : null
  const runKey = K.run(todayUTC, userId)

  if (nonce && cacheField) {
    const isNew = await dedupeNonce(redis, todayUTC, userId, nonce)
    if (!isNew) {
      const cached = await redis.hget(runKey, cacheField)
      if (cached) {
        return c.json(JSON.parse(cached))
      }
      return c.json({ error: 'Duplicate request in progress' }, 409)
    }
  }

  const runData = await redis.hgetall(runKey)
  if (!runData.currentLeg || runData.currentLeg !== 'halve' || runData.halveScore !== undefined) {
    return c.json({ error: 'HALVE leg is not active' }, 409)
  }

  const serverKeyRaw = await redis.get(K.dailyLegKey(todayUTC, 'halve'))
  if (!serverKeyRaw) {
    return c.json({ error: 'Daily HALVE key missing' }, 500)
  }
  const serverKey = JSON.parse(serverKeyRaw) as HalveServerKey

  const publicPayload = await loadHalvePublicPayload(redis, todayUTC)
  if (!publicPayload) {
    return c.json({ error: 'Daily HALVE payload missing' }, 500)
  }

  const maxCuts = Math.max(1, serverKey.K - 1)
  if (body.cuts.length > maxCuts) {
    return c.json({ error: 'Too many cuts' }, 400)
  }

  for (const cut of body.cuts) {
    if (publicPayload.forbiddenZones.some((zone) => lineIntersectsCircle(cut, zone))) {
      return c.json({ error: 'Cut intersects forbidden zone' }, 400)
    }
  }

  const result = evaluateHalve(
    publicPayload.polygonSvgPath,
    body.cuts,
    serverKey.targetArea,
    publicPayload.forbiddenZones,
  )

  await redis.hset(runKey, {
    halveScore: result.score.toString(),
    currentLeg: 'machine',
    halveCuts: JSON.stringify(body.cuts),
  })

  const response = {
    score: result.score,
    areas: result.areas,
    targetArea: result.targetArea,
    err: result.err,
  }

  if (cacheField) {
    await redis.hset(runKey, cacheField, JSON.stringify(response))
  }

  return c.json(response)
})

export { halveRouter }
