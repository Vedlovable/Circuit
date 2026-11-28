import { Hono } from 'hono'
import { evaluateTap } from '../../../games/blink/evaluate'
import type { BlinkServerKey } from '../../../games/blink/generate'
import { authMiddleware, type AuthVariables } from '../../../middleware/auth'
import { dedupeNonce } from '../../../redis/atomic'
import { getRedis } from '../../../redis/client'
import K from '../../../redis/keys'

interface BlinkTapBody {
  partId?: string | null
  nonce?: string
  elapsedMs?: number
}

const blinkRouter = new Hono<{ Variables: AuthVariables }>({ strict: false })
blinkRouter.use('*', authMiddleware)

blinkRouter.post('/tap', async (c) => {
  const redis = getRedis()
  const userId = c.get('userId')
  const todayUTC = new Date().toISOString().slice(0, 10)

  const body = await c.req.json<BlinkTapBody>().catch(() => null)
  if (
    !body ||
    (body.partId !== null && (typeof body.partId !== 'string' || body.partId.length === 0)) ||
    typeof body.elapsedMs !== 'number' ||
    !Number.isFinite(body.elapsedMs)
  ) {
    return c.json({ error: 'Invalid tap payload' }, 400)
  }

  if (body.elapsedMs < 2000) {
    return c.json({ error: 'ELAPSED_TOO_FAST' }, 400)
  }

  const nonce = body.nonce || c.req.header('x-idempotency-nonce')
  const cacheField = nonce ? `blinkTapResponse:${nonce}` : null

  if (nonce && cacheField) {
    const isNew = await dedupeNonce(redis, todayUTC, userId, nonce)
    if (!isNew) {
      const cached = await redis.hget(K.run(todayUTC, userId), cacheField)
      if (cached) {
        return c.json(JSON.parse(cached))
      }
      return c.json({ error: 'Duplicate request in progress' }, 409)
    }
  }

  const runKey = K.run(todayUTC, userId)
  const runData = await redis.hgetall(runKey)

  if (!runData.currentLeg || runData.currentLeg !== 'blink' || runData.blinkScore !== undefined) {
    return c.json({ error: 'BLINK leg is not active' }, 409)
  }

  let priorTaps: Array<string | null> = []
  if (runData.blinkTaps) {
    try {
      const parsed = JSON.parse(runData.blinkTaps) as unknown
      if (Array.isArray(parsed)) {
        priorTaps = parsed as Array<string | null>
      }
    } catch {
      priorTaps = []
    }
  }

  if (priorTaps.length >= 3) {
    return c.json({ error: 'BLINK leg already finished' }, 409)
  }

  const serverKeyRaw = await redis.get(K.dailyLegKey(todayUTC, 'blink'))
  if (!serverKeyRaw) {
    return c.json({ error: 'Daily BLINK key missing' }, 500)
  }

  const serverKey = JSON.parse(serverKeyRaw) as BlinkServerKey
  const result = evaluateTap(serverKey, body.partId, priorTaps.length, body.elapsedMs)

  const nextTaps = [...priorTaps, body.partId]
  const updates: Record<string, string> = {
    blinkTaps: JSON.stringify(nextTaps),
  }

  if (result.isFinished) {
    updates.blinkScore = result.score.toString()
    updates.currentLeg = 'halve'
  }

  await redis.hset(runKey, updates)

  if (body.partId !== null) {
    await redis.hincrby(K.crowdBlink(todayUTC), body.partId, 1)
  }

  const response = {
    ...result,
    tapsUsed: nextTaps.length,
  }

  if (cacheField) {
    await redis.hset(runKey, cacheField, JSON.stringify(response))
  }

  return c.json(response)
})

const crowdBlinkRouter = new Hono<{ Variables: AuthVariables }>({ strict: false })
crowdBlinkRouter.use('*', authMiddleware)

crowdBlinkRouter.get('/', async (c) => {
  const redis = getRedis()
  const todayUTC = new Date().toISOString().slice(0, 10)
  const raw = await redis.hgetall(K.crowdBlink(todayUTC))

  const heatmap: Record<string, number> = {}
  for (const [partId, countStr] of Object.entries(raw)) {
    const count = parseInt(countStr, 10)
    if (!Number.isNaN(count)) {
      heatmap[partId] = count
    }
  }

  return c.json({ heatmap })
})

export { blinkRouter, crowdBlinkRouter }
