import { Hono } from 'hono'
import {
  compareItems,
  scoreOrder,
  type CompareResult,
  type ScoreOrderResult,
} from '../../../games/fewer/evaluate'
import type { FewerServerKey } from '../../../games/fewer/generate'
import { authMiddleware, type AuthVariables } from '../../../middleware/auth'
import { dedupeNonce } from '../../../redis/atomic'
import { getRedis } from '../../../redis/client'
import K from '../../../redis/keys'

interface FewerCompareBody {
  itemA?: string
  itemB?: string
  nonce?: string
}

interface FewerAnswerBody {
  order?: string[]
  nonce?: string
  elapsedMs?: number
}

const fewerRouter = new Hono<{ Variables: AuthVariables }>({ strict: false })
fewerRouter.use('*', authMiddleware)

fewerRouter.post('/compare', async (c) => {
  const redis = getRedis()
  const userId = c.get('userId')
  const todayUTC = new Date().toISOString().slice(0, 10)

  const body = await c.req.json<FewerCompareBody>().catch(() => null)
  if (
    !body ||
    typeof body.itemA !== 'string' ||
    body.itemA.length === 0 ||
    typeof body.itemB !== 'string' ||
    body.itemB.length === 0
  ) {
    return c.json({ error: 'Invalid compare payload' }, 400)
  }

  if (body.itemA === body.itemB) {
    return c.json({ error: 'Items must be distinct' }, 400)
  }

  const nonce = body.nonce || c.req.header('x-idempotency-nonce')
  const cacheField = nonce ? `fewerCompareResponse:${nonce}` : null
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
  if (!runData.currentLeg || runData.currentLeg !== 'fewer' || runData.fewerScore !== undefined) {
    return c.json({ error: 'FEWER leg is not active' }, 409)
  }

  const serverKeyRaw = await redis.get(K.dailyLegKey(todayUTC, 'fewer'))
  if (!serverKeyRaw) {
    return c.json({ error: 'Daily FEWER key missing' }, 500)
  }

  const serverKey = JSON.parse(serverKeyRaw) as FewerServerKey
  if (
    !serverKey.correctOrder.includes(body.itemA) ||
    !serverKey.correctOrder.includes(body.itemB)
  ) {
    return c.json({ error: 'Unknown item in comparison' }, 400)
  }

  const parsedUsed = runData.fewerComparisonsUsed ? parseInt(runData.fewerComparisonsUsed, 10) : 0
  const comparisonsUsed = Number.isNaN(parsedUsed) ? 0 : parsedUsed

  if (comparisonsUsed >= 4) {
    return c.json({ error: 'Comparison budget exceeded' }, 403)
  }

  let priorComparisons: Array<{ itemA: string; itemB: string }> = []
  if (runData.fewerComparisons) {
    try {
      const parsed = JSON.parse(runData.fewerComparisons) as unknown
      if (Array.isArray(parsed)) {
        priorComparisons = parsed as Array<{ itemA: string; itemB: string }>
      }
    } catch {
      priorComparisons = []
    }
  }

  const compResult = compareItems(serverKey, body.itemA, body.itemB)
  const nextComparisonsUsed = comparisonsUsed + 1
  const nextComparisons = [...priorComparisons, { itemA: body.itemA, itemB: body.itemB }]
  const comparisonsRemaining = Math.max(0, 4 - nextComparisonsUsed)

  await redis.hset(runKey, {
    fewerComparisonsUsed: nextComparisonsUsed.toString(),
    fewerComparisons: JSON.stringify(nextComparisons),
  })

  // Canonical pair representation for crowd stats
  const pairKey = body.itemA < body.itemB ? `${body.itemA} vs ${body.itemB}` : `${body.itemB} vs ${body.itemA}`
  await redis.hincrby(K.crowdFewerPairs(todayUTC), pairKey, 1)

  const response = {
    winner: compResult.winner,
    loser: compResult.loser,
    sentence: compResult.sentence,
    comparisonsRemaining,
  }

  if (cacheField) {
    await redis.hset(runKey, cacheField, JSON.stringify(response))
  }

  return c.json(response)
})

fewerRouter.post('/answer', async (c) => {
  const redis = getRedis()
  const userId = c.get('userId')
  const todayUTC = new Date().toISOString().slice(0, 10)

  const body = await c.req.json<FewerAnswerBody>().catch(() => null)
  if (
    !body ||
    !Array.isArray(body.order) ||
    body.order.length !== 8 ||
    !body.order.every((item) => typeof item === 'string' && item.length > 0) ||
    typeof body.elapsedMs !== 'number' ||
    !Number.isFinite(body.elapsedMs)
  ) {
    return c.json({ error: 'Invalid answer payload' }, 400)
  }

  if (body.elapsedMs < 2000) {
    return c.json({ error: 'ELAPSED_TOO_FAST' }, 400)
  }

  const nonce = body.nonce || c.req.header('x-idempotency-nonce')
  const cacheField = nonce ? `fewerAnswerResponse:${nonce}` : null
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
  if (!runData.currentLeg || runData.currentLeg !== 'fewer' || runData.fewerScore !== undefined) {
    return c.json({ error: 'FEWER leg is not active' }, 409)
  }

  const serverKeyRaw = await redis.get(K.dailyLegKey(todayUTC, 'fewer'))
  if (!serverKeyRaw) {
    return c.json({ error: 'Daily FEWER key missing' }, 500)
  }

  const serverKey = JSON.parse(serverKeyRaw) as FewerServerKey
  const orderSet = new Set(body.order)
  if (
    orderSet.size !== 8 ||
    !serverKey.correctOrder.every((item) => orderSet.has(item))
  ) {
    return c.json({ error: 'Invalid order items' }, 400)
  }

  const result = scoreOrder(serverKey, body.order)

  await redis.hset(runKey, {
    fewerScore: result.score.toString(),
    currentLeg: 'unan',
    fewerOrder: JSON.stringify(body.order),
  })

  const response: ScoreOrderResult = {
    score: result.score,
    correctAdjacentPairs: result.correctAdjacentPairs,
    totalPairs: result.totalPairs,
    correctOrder: result.correctOrder,
    pairMatches: result.pairMatches,
  }

  if (cacheField) {
    await redis.hset(runKey, cacheField, JSON.stringify(response))
  }

  return c.json(response)
})

const crowdFewerRouter = new Hono<{ Variables: AuthVariables }>({ strict: false })
crowdFewerRouter.use('*', authMiddleware)

crowdFewerRouter.get('/', async (c) => {
  const redis = getRedis()
  const todayUTC = new Date().toISOString().slice(0, 10)
  const raw = await redis.hgetall(K.crowdFewerPairs(todayUTC))

  const entries = Object.entries(raw).map(([pair, countStr]) => ({
    pair,
    count: parseInt(countStr, 10) || 0,
  }))

  entries.sort((a, b) => b.count - a.count)
  const mostAskedPairs = entries.slice(0, 5)

  return c.json({ mostAskedPairs })
})

export { fewerRouter, crowdFewerRouter }
