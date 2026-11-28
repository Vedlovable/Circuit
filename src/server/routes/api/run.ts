import { Hono } from 'hono'
import { authMiddleware, type AuthVariables } from '../../middleware/auth'
import K from '../../redis/keys'
import { acquireRunlock, dedupeNonce } from '../../redis/atomic'
import { getRedis } from '../../redis/client'

const app = new Hono<{ Variables: AuthVariables }>({ strict: false })
app.use('*', authMiddleware)

app.post('/start', async (c) => {
  const redis = getRedis()
  const userId = c.get('userId')
  const todayUTC = new Date().toISOString().slice(0, 10)
  const body = await c.req.json<{ nonce?: string }>().catch(() => ({} as { nonce?: string }))

  const cacheField = body.nonce ? `startResponse:${body.nonce}` : null

  if (body.nonce && cacheField) {
    const isNew = await dedupeNonce(redis, todayUTC, userId, body.nonce)
    if (!isNew) {
      const cached = await redis.hget(K.run(todayUTC, userId), cacheField)
      if (cached) return c.json(JSON.parse(cached))
    }
  }

  const acquired = await acquireRunlock(redis, todayUTC, userId)
  if (!acquired) {
    const lockedResponse = { alreadyPlayed: true }
    if (cacheField) {
      await redis.hset(K.run(todayUTC, userId), cacheField, JSON.stringify(lockedResponse))
    }
    return c.json(lockedResponse, 200)
  }

  await redis.hset(K.run(todayUTC, userId), {
    currentLeg: 'halve',
    startedAt: Date.now().toString(),
    completed: 'false',
  })

  const halvePayload = await redis.get(K.dailyLeg(todayUTC, 'halve'))

  const response = {
    ok: true,
    currentLeg: 'halve',
    legPayload: halvePayload ? JSON.parse(halvePayload) : {},
    alreadyPlayed: false,
  }

  if (cacheField) {
    await redis.hset(K.run(todayUTC, userId), cacheField, JSON.stringify(response))
  }

  return c.json(response)
})

export const runRouter = app
