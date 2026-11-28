import { Hono } from 'hono'
import { authMiddleware, type AuthVariables } from '../../middleware/auth'
import { getRedis } from '../../redis/client'
import K from '../../redis/keys'

export interface LegHistoryEntry {
  date: string
  totalScore: number
  scores?: Record<string, number>
}

export const statsRouter = new Hono<{ Variables: AuthVariables }>({ strict: false })
statsRouter.use('*', authMiddleware)

statsRouter.get('/', async (c) => {
  const redis = getRedis()
  const userId = c.get('userId')
  const now = new Date()
  const todayUTC = now.toISOString().slice(0, 10)

  // 1. Compute today's percentile from ZSET
  const totalPlayers = await redis.zcard(K.score(todayUTC))
  let todayPercentile = 50 // default
  if (totalPlayers > 0) {
    const rank = await redis.zrank(K.score(todayUTC), userId)
    if (rank !== null) {
      todayPercentile = Math.max(1, Math.min(100, Math.round(((rank + 1) / totalPlayers) * 100)))
    }
  }

  // 2. Compute streak & history: check backwards from today / yesterday
  let streak = 0
  let bestTotal = 0
  const perLegHistory: LegHistoryEntry[] = []

  const todayMidnightUtc = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  )

  let streakActive = true
  for (let i = 0; i < 365; i++) {
    const checkDate = new Date(todayMidnightUtc - i * 86400000)
    const dStr = checkDate.toISOString().slice(0, 10)
    const run = await redis.hgetall(K.run(dStr, userId))

    const isCompleted = Boolean(run && run.completed === 'true')
    if (isCompleted) {
      const score = run.totalScore ? parseInt(run.totalScore, 10) : 0
      if (score > bestTotal) {
        bestTotal = score
      }
      if (streakActive) {
        streak++
      }
      let parsedScores: Record<string, number> | undefined
      if (run.scores) {
        try {
          parsedScores = JSON.parse(run.scores)
        } catch {
          // ignore parsing error
        }
      }
      perLegHistory.push({
        date: dStr,
        totalScore: score,
        scores: parsedScores,
      })
    } else {
      if (i === 0) {
        // Not completed today yet: streak from yesterday can still continue
      } else {
        streakActive = false
      }
    }

    if (i >= 30 && !streakActive) {
      break
    }
  }

  return c.json({
    streak,
    bestTotal,
    todayPercentile,
    perLegHistory,
  })
})
