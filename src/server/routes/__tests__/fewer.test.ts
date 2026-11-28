import { describe, it, expect, beforeEach } from 'vitest'
import RedisMock from 'ioredis-mock'
import { setRedis } from '../../redis/client'
import K from '../../redis/keys'
import app from '../../index'
import type { FewerServerKey } from '../../games/fewer/generate'

const SERVER_KEY: FewerServerKey = {
  correctOrder: ['cheetah', 'pronghorn', 'springbok', 'lion', 'greyhound', 'horse', 'rabbit', 'human'],
  ordinalValues: {
    cheetah: 112,
    pronghorn: 98,
    springbok: 88,
    lion: 80,
    greyhound: 72,
    horse: 70,
    rabbit: 56,
    human: 45,
  },
  comparisonTemplate: '{a} is faster than {b}',
}

describe('FEWER QUESTIONS routes', () => {
  let redis: InstanceType<typeof RedisMock>
  let today: string

  beforeEach(async () => {
    redis = new RedisMock()
    await redis.flushall()
    setRedis(redis as any)
    today = new Date().toISOString().slice(0, 10)

    await redis.set(K.dailyLegKey(today, 'fewer'), JSON.stringify(SERVER_KEY))
    await redis.hset(K.run(today, 'u1'), {
      currentLeg: 'fewer',
      startedAt: Date.now().toString(),
      completed: 'false',
    })
  })

  describe('POST /api/leg/fewer/compare', () => {
    it('evaluates comparison, tracks budget, logs crowd pair, and rejects when budget is exhausted', async () => {
      // 1st comparison
      const c1 = await app.request('/api/leg/fewer/compare', {
        method: 'POST',
        headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemA: 'cheetah', itemB: 'lion', nonce: 'c1' }),
      })
      expect(c1.status).toBe(200)
      expect(await c1.json()).toEqual({
        winner: 'cheetah',
        loser: 'lion',
        sentence: 'cheetah is faster than lion',
        comparisonsRemaining: 3,
      })

      // 2nd comparison
      const c2 = await app.request('/api/leg/fewer/compare', {
        method: 'POST',
        headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemA: 'horse', itemB: 'greyhound', nonce: 'c2' }),
      })
      expect(c2.status).toBe(200)
      expect(await c2.json()).toEqual({
        winner: 'greyhound',
        loser: 'horse',
        sentence: 'greyhound is faster than horse',
        comparisonsRemaining: 2,
      })

      // 3rd comparison
      const c3 = await app.request('/api/leg/fewer/compare', {
        method: 'POST',
        headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemA: 'rabbit', itemB: 'human', nonce: 'c3' }),
      })
      expect(c3.status).toBe(200)
      expect(await c3.json()).toEqual({
        winner: 'rabbit',
        loser: 'human',
        sentence: 'rabbit is faster than human',
        comparisonsRemaining: 1,
      })

      // 4th comparison
      const c4 = await app.request('/api/leg/fewer/compare', {
        method: 'POST',
        headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemA: 'springbok', itemB: 'pronghorn', nonce: 'c4' }),
      })
      expect(c4.status).toBe(200)
      expect(await c4.json()).toEqual({
        winner: 'pronghorn',
        loser: 'springbok',
        sentence: 'pronghorn is faster than springbok',
        comparisonsRemaining: 0,
      })

      // 5th comparison - budget exhausted
      const c5 = await app.request('/api/leg/fewer/compare', {
        method: 'POST',
        headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemA: 'lion', itemB: 'horse', nonce: 'c5' }),
      })
      expect(c5.status).toBe(403)

      const run = await redis.hgetall(K.run(today, 'u1'))
      expect(run.fewerComparisonsUsed).toBe('4')

      // Check crowd stats logged
      const crowdStats = await redis.hgetall(K.crowdFewerPairs(today))
      expect(crowdStats['cheetah vs lion']).toBe('1')
      expect(crowdStats['greyhound vs horse']).toBe('1')
    })

    it('deduplicates repeated compare nonce idempotently', async () => {
      const r1 = await app.request('/api/leg/fewer/compare', {
        method: 'POST',
        headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemA: 'cheetah', itemB: 'lion', nonce: 'same-nonce' }),
      })
      const r2 = await app.request('/api/leg/fewer/compare', {
        method: 'POST',
        headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemA: 'cheetah', itemB: 'lion', nonce: 'same-nonce' }),
      })
      expect(r1.status).toBe(200)
      expect(r2.status).toBe(200)
      expect(await r2.json()).toEqual(await r1.json())

      const run = await redis.hgetall(K.run(today, 'u1'))
      expect(run.fewerComparisonsUsed).toBe('1')
    })

    it('returns 400 for identical items or unknown items', async () => {
      const r1 = await app.request('/api/leg/fewer/compare', {
        method: 'POST',
        headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemA: 'cheetah', itemB: 'cheetah' }),
      })
      expect(r1.status).toBe(400)

      const r2 = await app.request('/api/leg/fewer/compare', {
        method: 'POST',
        headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemA: 'cheetah', itemB: 'elephant' }),
      })
      expect(r2.status).toBe(400)
    })

    it('returns 409 when leg is not active', async () => {
      await redis.hset(K.run(today, 'u1'), { currentLeg: 'machine' })
      const res = await app.request('/api/leg/fewer/compare', {
        method: 'POST',
        headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemA: 'cheetah', itemB: 'lion' }),
      })
      expect(res.status).toBe(409)
    })
  })

  describe('POST /api/leg/fewer/answer', () => {
    it('rejects when elapsedMs < 2000', async () => {
      const res = await app.request('/api/leg/fewer/answer', {
        method: 'POST',
        headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          order: SERVER_KEY.correctOrder,
          elapsedMs: 1200,
        }),
      })
      expect(res.status).toBe(400)
      const data = (await res.json()) as { error: string }
      expect(data.error).toBe('ELAPSED_TOO_FAST')
    })

    it('rejects when order does not contain all 8 valid items', async () => {
      const res = await app.request('/api/leg/fewer/answer', {
        method: 'POST',
        headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          order: ['cheetah', 'pronghorn', 'cheetah', 'lion', 'greyhound', 'horse', 'rabbit', 'human'],
          elapsedMs: 5000,
        }),
      })
      expect(res.status).toBe(400)
    })

    it('evaluates answer, updates score and advances leg to unan', async () => {
      const res = await app.request('/api/leg/fewer/answer', {
        method: 'POST',
        headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          order: SERVER_KEY.correctOrder,
          elapsedMs: 5500,
          nonce: 'ans-1',
        }),
      })
      expect(res.status).toBe(200)
      const body = (await res.json()) as {
        score: number
        correctAdjacentPairs: number
        totalPairs: number
        pairMatches: boolean[]
      }
      expect(body.score).toBe(100)
      expect(body.correctAdjacentPairs).toBe(7)
      expect(body.totalPairs).toBe(7)
      expect(body.pairMatches).toEqual([true, true, true, true, true, true, true])

      const run = await redis.hgetall(K.run(today, 'u1'))
      expect(run.fewerScore).toBe('100')
      expect(run.currentLeg).toBe('unan')
    })

    it('deduplicates answer nonce idempotently', async () => {
      const res1 = await app.request('/api/leg/fewer/answer', {
        method: 'POST',
        headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          order: SERVER_KEY.correctOrder,
          elapsedMs: 3000,
          nonce: 'ans-dup',
        }),
      })
      const res2 = await app.request('/api/leg/fewer/answer', {
        method: 'POST',
        headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          order: SERVER_KEY.correctOrder,
          elapsedMs: 3000,
          nonce: 'ans-dup',
        }),
      })
      expect(res1.status).toBe(200)
      expect(res2.status).toBe(200)
      expect(await res2.json()).toEqual(await res1.json())
    })
  })

  describe('GET /api/crowd/fewer', () => {
    it('returns top most asked pairs sorted descending', async () => {
      await redis.hset(K.crowdFewerPairs(today), {
        'cheetah vs lion': '10',
        'greyhound vs horse': '25',
        'pronghorn vs springbok': '5',
      })

      const res = await app.request('/api/crowd/fewer', {
        method: 'GET',
        headers: { 'x-devvit-user-id': 'u1' },
      })
      expect(res.status).toBe(200)
      const data = (await res.json()) as {
        mostAskedPairs: Array<{ pair: string; count: number }>
      }
      expect(data.mostAskedPairs).toEqual([
        { pair: 'greyhound vs horse', count: 25 },
        { pair: 'cheetah vs lion', count: 10 },
        { pair: 'pronghorn vs springbok', count: 5 },
      ])
    })
  })
})
