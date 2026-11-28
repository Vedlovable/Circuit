import { Hono, type Context } from 'hono'
import { rasterizeStrokes, scoreUnan } from '../../../games/unan/evaluate'
import type { UnanServerKey } from '../../../games/unan/generate'
import { authMiddleware, type AuthVariables } from '../../../middleware/auth'
import { dedupeNonce } from '../../../redis/atomic'
import { getRedis } from '../../../redis/client'
import K from '../../../redis/keys'
import { computeTotal } from '../../../../shared/scoring'
import type { LegScores, Stroke } from '../../../../shared/types'

interface UnanSubmitBody {
  strokes?: Stroke[]
  nonce?: string
  elapsedMs?: number
}

const unanRouter = new Hono<{ Variables: AuthVariables }>({ strict: false })
unanRouter.use('*', authMiddleware)

const handleUnanSubmit = async (c: Context<{ Variables: AuthVariables }>) => {
  const redis = getRedis()
  const userId = c.get('userId')
  const todayUTC = new Date().toISOString().slice(0, 10)

  const body = await c.req.json<UnanSubmitBody>().catch(() => null)
  if (
    !body ||
    !Array.isArray(body.strokes) ||
    typeof body.elapsedMs !== 'number' ||
    !Number.isFinite(body.elapsedMs)
  ) {
    return c.json({ error: 'Invalid submit payload' }, 400)
  }

  if (body.elapsedMs < 2000) {
    return c.json({ error: 'ELAPSED_TOO_FAST' }, 400)
  }

  if (body.strokes.length > 6) {
    return c.json({ error: 'MAX_STROKES_EXCEEDED' }, 400)
  }

  for (const stroke of body.strokes) {
    if (!stroke || !Array.isArray(stroke.points)) {
      return c.json({ error: 'Invalid stroke points' }, 400)
    }
  }

  const nonce = body.nonce || c.req.header('x-idempotency-nonce')
  const cacheField = nonce ? `unanSubmitResponse:${nonce}` : null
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
  if (!runData.currentLeg || runData.currentLeg !== 'unan' || runData.unanScore !== undefined) {
    return c.json({ error: 'UNAN leg is not active' }, 409)
  }

  const serverKeyRaw = await redis.get(K.dailyLegKey(todayUTC, 'unan'))
  if (!serverKeyRaw) {
    return c.json({ error: 'Daily UNAN key missing' }, 500)
  }

  const serverKey = JSON.parse(serverKeyRaw) as UnanServerKey
  const result = scoreUnan(serverKey, body.strokes, body.elapsedMs)

  const legScores: LegScores = {
    blink: parseInt(runData.blinkScore ?? '0', 10) || 0,
    halve: parseInt(runData.halveScore ?? '0', 10) || 0,
    machine: parseInt(runData.machineScore ?? '0', 10) || 0,
    fewer: parseInt(runData.fewerScore ?? '0', 10) || 0,
    unan: result.score,
  }
  const totalScore = computeTotal(legScores)

  await redis.hset(runKey, {
    unanScore: result.score.toString(),
    unanStrokes: JSON.stringify(body.strokes),
    completed: 'true',
    completedAt: Date.now().toString(),
    totalScore: totalScore.toString(),
  })

  // Store in crowd strokes list and invalidate crowd aggregate cache
  await redis.rpush(K.crowdUnanStrokes(todayUTC), JSON.stringify(body.strokes))
  await redis.del(K.crowdUnanAgg(todayUTC))

  // Add user total score to daily sorted set
  await redis.zadd(K.score(todayUTC), totalScore, userId)

  const response = {
    score: result.score,
    iou: result.iou,
    playerGrid: result.playerGrid,
    anchorGrid: serverKey.anchorGrid,
    totalScore,
  }

  if (cacheField) {
    await redis.hset(runKey, cacheField, JSON.stringify(response))
  }

  return c.json(response)
}

unanRouter.post('/submit', handleUnanSubmit)
unanRouter.post('/answer', handleUnanSubmit)

const crowdUnanRouter = new Hono<{ Variables: AuthVariables }>({ strict: false })
crowdUnanRouter.use('*', authMiddleware)

crowdUnanRouter.get('/', async (c) => {
  const redis = getRedis()
  const todayUTC = new Date().toISOString().slice(0, 10)

  const cached = await redis.get(K.crowdUnanAgg(todayUTC))
  if (cached) {
    try {
      return c.json({ aggregateGhost: JSON.parse(cached) })
    } catch {
      // fall through
    }
  }

  const serverKeyRaw = await redis.get(K.dailyLegKey(todayUTC, 'unan'))
  let anchorGrid: number[] = new Array(1024).fill(0)
  if (serverKeyRaw) {
    try {
      const serverKey = JSON.parse(serverKeyRaw) as UnanServerKey
      if (Array.isArray(serverKey.anchorGrid)) {
        anchorGrid = serverKey.anchorGrid
      }
    } catch {
      // ignore
    }
  }

  const rawStrokesList = await redis.lrange(K.crowdUnanStrokes(todayUTC), 0, -1)
  if (!rawStrokesList || rawStrokesList.length === 0) {
    return c.json({ aggregateGhost: anchorGrid })
  }

  const density = new Array(1024).fill(0)
  for (let i = 0; i < 1024; i++) {
    density[i] = anchorGrid[i] ? 1 : 0
  }

  let totalDrawings = 1
  for (const raw of rawStrokesList) {
    try {
      const strokes = JSON.parse(raw) as Stroke[]
      if (Array.isArray(strokes)) {
        const grid = rasterizeStrokes(strokes)
        for (let i = 0; i < 1024; i++) {
          if (grid[i]) density[i] += 1
        }
        totalDrawings++
      }
    } catch {
      // skip corrupted stroke entries
    }
  }

  const aggregateGhost = density.map((count) => Math.round((count / totalDrawings) * 100) / 100)
  await redis.set(K.crowdUnanAgg(todayUTC), JSON.stringify(aggregateGhost))
  await redis.expire(K.crowdUnanAgg(todayUTC), 60)

  return c.json({ aggregateGhost })
})

export { unanRouter, crowdUnanRouter }
