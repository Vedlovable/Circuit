import { Hono } from 'hono'
import {
  evaluateAnswer,
  evaluateProbe,
  type AnswerMode,
} from '../../../games/machine/evaluate'
import type { MachineServerKey } from '../../../games/machine/generate'
import { authMiddleware, type AuthVariables } from '../../../middleware/auth'
import { dedupeNonce } from '../../../redis/atomic'
import { getRedis } from '../../../redis/client'
import K from '../../../redis/keys'

interface MachineProbeBody {
  itemId?: string
  nonce?: string
}

interface MachineAnswerBody {
  mode?: AnswerMode
  rule?: { family: string; predicateNames: string[] }
  classification?: boolean
  testItemId?: string
  nonce?: string
  elapsedMs?: number
}

const machineRouter = new Hono<{ Variables: AuthVariables }>({ strict: false })
machineRouter.use('*', authMiddleware)

machineRouter.post('/probe', async (c) => {
  const redis = getRedis()
  const userId = c.get('userId')
  const todayUTC = new Date().toISOString().slice(0, 10)

  const body = await c.req.json<MachineProbeBody>().catch(() => null)
  if (!body || typeof body.itemId !== 'string' || body.itemId.length === 0) {
    return c.json({ error: 'Invalid probe payload' }, 400)
  }

  const nonce = body.nonce || c.req.header('x-idempotency-nonce')
  const cacheField = nonce ? `machineProbeResponse:${nonce}` : null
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
  if (!runData.currentLeg || runData.currentLeg !== 'machine' || runData.machineScore !== undefined) {
    return c.json({ error: 'MACHINE leg is not active' }, 409)
  }

  const serverKeyRaw = await redis.get(K.dailyLegKey(todayUTC, 'machine'))
  if (!serverKeyRaw) {
    return c.json({ error: 'Daily MACHINE key missing' }, 500)
  }

  const serverKey = JSON.parse(serverKeyRaw) as MachineServerKey
  if (!Object.prototype.hasOwnProperty.call(serverKey.classify, body.itemId)) {
    return c.json({ error: 'Unknown probe itemId' }, 400)
  }

  const parsedUsed = runData.machineProbesUsed ? parseInt(runData.machineProbesUsed, 10) : 0
  const probesUsed = Number.isNaN(parsedUsed) ? 0 : parsedUsed

  if (probesUsed >= serverKey.probeCount) {
    return c.json({ error: 'Probe budget exceeded' }, 403)
  }

  let priorProbes: string[] = []
  if (runData.machineProbes) {
    try {
      const parsed = JSON.parse(runData.machineProbes) as unknown
      if (Array.isArray(parsed)) {
        priorProbes = parsed as string[]
      }
    } catch {
      priorProbes = []
    }
  }

  const result = evaluateProbe(serverKey, body.itemId)
  const nextProbesUsed = probesUsed + 1
  const nextProbes = [...priorProbes, body.itemId]
  const probesRemaining = Math.max(0, serverKey.probeCount - nextProbesUsed)

  await redis.hset(runKey, {
    machineProbesUsed: nextProbesUsed.toString(),
    machineProbes: JSON.stringify(nextProbes),
  })

  const response = {
    result,
    probesRemaining,
    probesUsed: nextProbesUsed,
  }

  if (cacheField) {
    await redis.hset(runKey, cacheField, JSON.stringify(response))
  }

  return c.json(response)
})

machineRouter.post('/answer', async (c) => {
  const redis = getRedis()
  const userId = c.get('userId')
  const todayUTC = new Date().toISOString().slice(0, 10)

  const body = await c.req.json<MachineAnswerBody>().catch(() => null)
  if (
    !body ||
    (body.mode !== 'rule' && body.mode !== 'classify') ||
    typeof body.elapsedMs !== 'number' ||
    !Number.isFinite(body.elapsedMs)
  ) {
    return c.json({ error: 'Invalid answer payload' }, 400)
  }

  if (body.elapsedMs < 2000) {
    return c.json({ error: 'ELAPSED_TOO_FAST' }, 400)
  }

  if (body.mode === 'rule') {
    const predicateNames = body.rule?.predicateNames
    if (
      !Array.isArray(predicateNames) ||
      !predicateNames.every((p) => typeof p === 'string' && p.length > 0)
    ) {
      return c.json({ error: 'Invalid rule payload' }, 400)
    }
  }

  const nonce = body.nonce || c.req.header('x-idempotency-nonce')
  const cacheField = nonce ? `machineAnswerResponse:${nonce}` : null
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
  if (!runData.currentLeg || runData.currentLeg !== 'machine' || runData.machineScore !== undefined) {
    return c.json({ error: 'MACHINE leg is not active' }, 409)
  }

  const serverKeyRaw = await redis.get(K.dailyLegKey(todayUTC, 'machine'))
  if (!serverKeyRaw) {
    return c.json({ error: 'Daily MACHINE key missing' }, 500)
  }

  const serverKey = JSON.parse(serverKeyRaw) as MachineServerKey
  const parsedUsed = runData.machineProbesUsed ? parseInt(runData.machineProbesUsed, 10) : 0
  const probesUsed = Number.isNaN(parsedUsed) ? 0 : parsedUsed

  let priorProbes: string[] = []
  if (runData.machineProbes) {
    try {
      const parsed = JSON.parse(runData.machineProbes) as unknown
      if (Array.isArray(parsed)) {
        priorProbes = parsed as string[]
      }
    } catch {
      priorProbes = []
    }
  }

  if (body.mode === 'classify' && body.testItemId) {
    const hasUnprobedItems = Object.keys(serverKey.classify).some(
      (id) => !priorProbes.includes(id),
    )
    if (hasUnprobedItems && priorProbes.includes(body.testItemId)) {
      return c.json({ error: 'Cannot classify an already probed item' }, 400)
    }
  }

  const result = evaluateAnswer(
    serverKey,
    {
      mode: body.mode,
      rule: body.rule,
      classification: body.classification,
      testItemId: body.testItemId,
    },
    probesUsed,
    body.elapsedMs,
  )

  await redis.hset(runKey, {
    machineScore: result.score.toString(),
    currentLeg: 'fewer',
  })

  await redis.hincrby(K.crowdMachine(todayUTC), 'totalProbes', probesUsed)
  await redis.hincrby(K.crowdMachine(todayUTC), 'playerCount', 1)

  const response = {
    ...result,
    classify: serverKey.classify,
    probesUsed,
    probeCount: serverKey.probeCount,
  }

  if (cacheField) {
    await redis.hset(runKey, cacheField, JSON.stringify(response))
  }

  return c.json(response)
})

const crowdMachineRouter = new Hono<{ Variables: AuthVariables }>({ strict: false })
crowdMachineRouter.use('*', authMiddleware)

crowdMachineRouter.get('/', async (c) => {
  const redis = getRedis()
  const todayUTC = new Date().toISOString().slice(0, 10)
  const raw = await redis.hgetall(K.crowdMachine(todayUTC))

  const totalProbes = parseInt(raw.totalProbes ?? '0', 10) || 0
  const playerCount = parseInt(raw.playerCount ?? '0', 10) || 0
  const avgProbesUsed =
    playerCount > 0 ? Math.round((totalProbes / playerCount) * 10) / 10 : 0

  return c.json({ avgProbesUsed, playerCount })
})

export { machineRouter, crowdMachineRouter }
