import { Hono } from 'hono'
import { authMiddleware, type AuthVariables } from '../../middleware/auth'
import { getRedis } from '../../redis/client'
import { dedupeNonce } from '../../redis/atomic'
import K from '../../redis/keys'

export const shareRouter = new Hono<{ Variables: AuthVariables }>({ strict: false })
shareRouter.use('*', authMiddleware)

shareRouter.post('/', async (c) => {
  const redis = getRedis()
  const userId = c.get('userId')
  const todayUTC = new Date().toISOString().slice(0, 10)

  const body = await c.req
    .json<{ shareString?: string; nonce?: string }>()
    .catch(() => ({} as { shareString?: string; nonce?: string }))
  const nonce = body.nonce || c.req.header('x-idempotency-nonce')

  if (nonce) {
    const isNew = await dedupeNonce(redis, todayUTC, userId, nonce)
    if (!isNew) {
      return c.json({ ok: true, shared: true, duplicate: true })
    }
  }

  if (body.shareString) {
    await redis.hset(K.run(todayUTC, userId), {
      shared: 'true',
      shareText: body.shareString,
      sharedAt: Date.now().toString(),
    })
  }

  return c.json({ ok: true, shared: true })
})
