import { Hono } from 'hono'
import { authMiddleware, type AuthVariables } from '../../middleware/auth'
import K from '../../redis/keys'
import { getRedis } from '../../redis/client'

const app = new Hono<{ Variables: AuthVariables }>({ strict: false })
app.use('*', authMiddleware)

app.get('/', async (c) => {
  const redis = getRedis()
  const userId = c.get('userId')
  const todayUTC = new Date().toISOString().slice(0, 10)

  const indexData = await redis.hgetall(K.dailyIndex(todayUTC))
  const lockExists = await redis.exists(K.runlock(todayUTC, userId))

  const postDataDate = c.req.header('x-post-date')
  const isStaleDate = Boolean(postDataDate && postDataDate !== todayUTC)

  return c.json({
    date: todayUTC,
    seed: indexData.seed ? parseInt(indexData.seed, 10) : 0,
    dayNumber: indexData.dayNumber ? parseInt(indexData.dayNumber, 10) : 1,
    budgets: {
      blink: 0,
      halve: 150000,
      machine: 120000,
      fewer: 90000,
      unan: 20000,
    },
    publicPayloads: indexData.publicPayloads ? JSON.parse(indexData.publicPayloads) : {},
    alreadyPlayed: lockExists === 1,
    runState: lockExists === 1 ? 'done' : 'idle',
    isStaleDate,
    currentDate: todayUTC,
  })
})

export const dailyRouter = app
