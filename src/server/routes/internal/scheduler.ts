import { Hono } from 'hono'
import { getRedis } from '../../redis/client'
import { generateDay } from '../../jobs/dailyPost'

export const schedulerRouter = new Hono({ strict: false })

schedulerRouter.post('/daily-circuit', async (c) => {
  const redis = getRedis()
  const todayUTC = new Date().toISOString().slice(0, 10)

  await generateDay(todayUTC, redis)
  return c.json({ ok: true, date: todayUTC })
})
