import { describe, it, expect, beforeEach } from 'vitest'
import RedisMock from 'ioredis-mock'
import { setRedis } from '../../redis/client'
import app from '../../index'
import K from '../../redis/keys'

describe('GET /api/me/stats', () => {
  let redis: InstanceType<typeof RedisMock>

  beforeEach(async () => {
    redis = new RedisMock()
    await redis.flushall()
    setRedis(redis as any)
  })

  it('returns default stats for a new user with no history', async () => {
    const res = await app.request('/api/me/stats', {
      headers: { 'x-devvit-user-id': 'newbie' },
    })

    expect(res.status).toBe(200)
    const body = (await res.json()) as {
      streak: number
      bestTotal: number
      todayPercentile: number
      perLegHistory: unknown[]
    }

    expect(body.streak).toBe(0)
    expect(body.bestTotal).toBe(0)
    expect(body.todayPercentile).toBe(50)
    expect(body.perLegHistory).toEqual([])
  })

  it('computes today percentile accurately from score ZSET', async () => {
    const now = new Date()
    const todayUTC = now.toISOString().slice(0, 10)

    // Add 4 players with scores: 200, 400, 600, 800
    await redis.zadd(K.score(todayUTC), 200, 'p1')
    await redis.zadd(K.score(todayUTC), 400, 'p2')
    await redis.zadd(K.score(todayUTC), 600, 'p3')
    await redis.zadd(K.score(todayUTC), 800, 'p4')

    // p3 rank is 2 (0-indexed) out of 4 -> ((2 + 1) / 4) * 100 = 75%
    const resP3 = await app.request('/api/me/stats', {
      headers: { 'x-devvit-user-id': 'p3' },
    })
    expect(resP3.status).toBe(200)
    const bodyP3 = (await resP3.json()) as { todayPercentile: number }
    expect(bodyP3.todayPercentile).toBe(75)

    // p1 rank is 0 out of 4 -> ((0 + 1) / 4) * 100 = 25%
    const resP1 = await app.request('/api/me/stats', {
      headers: { 'x-devvit-user-id': 'p1' },
    })
    const bodyP1 = (await resP1.json()) as { todayPercentile: number }
    expect(bodyP1.todayPercentile).toBe(25)
  })

  it('computes consecutive day streak and best total when today is completed', async () => {
    const now = new Date()
    const todayMidnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())

    const d0 = new Date(todayMidnight).toISOString().slice(0, 10)
    const d1 = new Date(todayMidnight - 86400000).toISOString().slice(0, 10)
    const d2 = new Date(todayMidnight - 2 * 86400000).toISOString().slice(0, 10)

    // 3 days completed
    await redis.hset(K.run(d0, 'streakUser'), {
      completed: 'true',
      totalScore: '750',
      scores: JSON.stringify({ blink: 75, halve: 75, machine: 75, fewer: 75, unan: 75 }),
    })
    await redis.hset(K.run(d1, 'streakUser'), {
      completed: 'true',
      totalScore: '890',
      scores: JSON.stringify({ blink: 90, halve: 85, machine: 90, fewer: 85, unan: 90 }),
    })
    await redis.hset(K.run(d2, 'streakUser'), {
      completed: 'true',
      totalScore: '600',
    })

    const res = await app.request('/api/me/stats', {
      headers: { 'x-devvit-user-id': 'streakUser' },
    })

    expect(res.status).toBe(200)
    const body = (await res.json()) as {
      streak: number
      bestTotal: number
      perLegHistory: Array<{ date: string; totalScore: number }>
    }

    expect(body.streak).toBe(3)
    expect(body.bestTotal).toBe(890) // Highest score across all runs
    expect(body.perLegHistory.length).toBe(3)
    expect(body.perLegHistory[0].date).toBe(d0)
    expect(body.perLegHistory[0].totalScore).toBe(750)
  })

  it('preserves streak from yesterday if user has not completed today yet', async () => {
    const now = new Date()
    const todayMidnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())

    const d1 = new Date(todayMidnight - 86400000).toISOString().slice(0, 10)
    const d2 = new Date(todayMidnight - 2 * 86400000).toISOString().slice(0, 10)

    // Yesterday and Day-2 completed, but today not completed
    await redis.hset(K.run(d1, 'activePlayer'), {
      completed: 'true',
      totalScore: '820',
    })
    await redis.hset(K.run(d2, 'activePlayer'), {
      completed: 'true',
      totalScore: '700',
    })

    const res = await app.request('/api/me/stats', {
      headers: { 'x-devvit-user-id': 'activePlayer' },
    })

    expect(res.status).toBe(200)
    const body = (await res.json()) as { streak: number; bestTotal: number }
    expect(body.streak).toBe(2)
    expect(body.bestTotal).toBe(820)
  })

  it('resets streak to 0 if yesterday was missed and today is not completed', async () => {
    const now = new Date()
    const todayMidnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())

    const d2 = new Date(todayMidnight - 2 * 86400000).toISOString().slice(0, 10)

    // Completed 2 days ago, but missed yesterday and hasn't completed today
    await redis.hset(K.run(d2, 'lapsedPlayer'), {
      completed: 'true',
      totalScore: '650',
    })

    const res = await app.request('/api/me/stats', {
      headers: { 'x-devvit-user-id': 'lapsedPlayer' },
    })

    expect(res.status).toBe(200)
    const body = (await res.json()) as { streak: number; bestTotal: number }
    expect(body.streak).toBe(0)
    expect(body.bestTotal).toBe(650)
  })
})
