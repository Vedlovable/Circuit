import { describe, it, expect, beforeEach } from 'vitest'
import RedisMock from 'ioredis-mock'
import { setRedis } from '../../redis/client'
import K from '../../redis/keys'
import app from '../../index'
import type { UnanServerKey } from '../../games/unan/generate'
import { rasterizeStrokes } from '../../games/unan/evaluate'
import type { Stroke } from '../../../shared/types'

const ANCHOR_STROKE: Stroke = {
  points: [
    { x: 0, y: 0 },
    { x: 100, y: 100 },
  ],
}

const SERVER_KEY: UnanServerKey = {
  word: 'line',
  anchorGrid: rasterizeStrokes([ANCHOR_STROKE]),
  percentileTable: Array.from({ length: 101 }, (_, i) => i),
}

describe('UNANIMOUS routes', () => {
  let redis: InstanceType<typeof RedisMock>
  let today: string

  beforeEach(async () => {
    redis = new RedisMock()
    await redis.flushall()
    setRedis(redis as any)
    today = new Date().toISOString().slice(0, 10)

    await redis.set(K.dailyLegKey(today, 'unan'), JSON.stringify(SERVER_KEY))
    await redis.hset(K.run(today, 'u1'), {
      currentLeg: 'unan',
      startedAt: Date.now().toString(),
      completed: 'false',
      blinkScore: '80',
      halveScore: '70',
      machineScore: '90',
      fewerScore: '60',
    })
  })

  describe('POST /api/leg/unan/submit', () => {
    it('evaluates submission, updates run to completed, sets totalScore and adds to sorted set', async () => {
      const playerStroke: Stroke = {
        points: [
          { x: 0, y: 0 },
          { x: 100, y: 100 },
        ],
      }

      const res = await app.request('/api/leg/unan/submit', {
        method: 'POST',
        headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          strokes: [playerStroke],
          elapsedMs: 5000,
          nonce: 'sub-1',
        }),
      })

      expect(res.status).toBe(200)
      const data = (await res.json()) as {
        score: number
        iou: number
        playerGrid: number[]
        anchorGrid: number[]
        totalScore: number
      }

      expect(data.score).toBe(100)
      expect(data.iou).toBe(1.0)
      expect(data.playerGrid.length).toBe(1024)
      expect(data.anchorGrid.length).toBe(1024)

      // Total score:
      // BLINK: 80 * 0 = 0 (blink removed)
      // HALVE: 70 * 0.25 = 17.5
      // MACHINE: 90 * 0.30 = 27.0
      // FEWER: 60 * 0.25 = 15.0
      // UNAN: 100 * 0.20 = 20.0
      // Sum = 79.5 * 10 = 795
      expect(data.totalScore).toBe(795)

      const run = await redis.hgetall(K.run(today, 'u1'))
      expect(run.unanScore).toBe('100')
      expect(run.completed).toBe('true')
      expect(run.totalScore).toBe('795')

      // Check crowd strokes saved
      const savedStrokes = await redis.lrange(K.crowdUnanStrokes(today), 0, -1)
      expect(savedStrokes.length).toBe(1)

      // Check score added to ZSET
      const zscore = await redis.zscore(K.score(today), 'u1')
      expect(Number(zscore)).toBe(795)
    })

    it('works identically via alias /api/leg/unan/answer', async () => {
      const res = await app.request('/api/leg/unan/answer', {
        method: 'POST',
        headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          strokes: [],
          elapsedMs: 3000,
        }),
      })
      expect(res.status).toBe(200)
      const data = (await res.json()) as { score: number; iou: number }
      expect(data.score).toBe(0)
      expect(data.iou).toBe(0)
    })

    it('rejects when elapsedMs < 2000', async () => {
      const res = await app.request('/api/leg/unan/submit', {
        method: 'POST',
        headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          strokes: [ANCHOR_STROKE],
          elapsedMs: 1500,
        }),
      })
      expect(res.status).toBe(400)
      const data = (await res.json()) as { error: string }
      expect(data.error).toBe('ELAPSED_TOO_FAST')
    })

    it('rejects when strokes > 6', async () => {
      const strokes = Array.from({ length: 7 }, () => ({
        points: [{ x: 10, y: 10 }],
      }))
      const res = await app.request('/api/leg/unan/submit', {
        method: 'POST',
        headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          strokes,
          elapsedMs: 4000,
        }),
      })
      expect(res.status).toBe(400)
      const data = (await res.json()) as { error: string }
      expect(data.error).toBe('MAX_STROKES_EXCEEDED')
    })

    it('returns 409 when leg is not active or already completed', async () => {
      await redis.hset(K.run(today, 'u1'), { currentLeg: 'fewer' })
      const res1 = await app.request('/api/leg/unan/submit', {
        method: 'POST',
        headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          strokes: [],
          elapsedMs: 3000,
        }),
      })
      expect(res1.status).toBe(409)

      await redis.hset(K.run(today, 'u1'), { currentLeg: 'unan', unanScore: '90' })
      const res2 = await app.request('/api/leg/unan/submit', {
        method: 'POST',
        headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          strokes: [],
          elapsedMs: 3000,
        }),
      })
      expect(res2.status).toBe(409)
    })

    it('deduplicates nonce idempotently', async () => {
      const payload = {
        strokes: [ANCHOR_STROKE],
        elapsedMs: 4000,
        nonce: 'unan-dedupe-1',
      }

      const res1 = await app.request('/api/leg/unan/submit', {
        method: 'POST',
        headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      expect(res1.status).toBe(200)
      const data1 = await res1.json()

      const res2 = await app.request('/api/leg/unan/submit', {
        method: 'POST',
        headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      expect(res2.status).toBe(200)
      const data2 = await res2.json()
      expect(data2).toEqual(data1)
    })
  })

  describe('GET /api/crowd/unan', () => {
    it('returns aggregate ghost', async () => {
      // First submission from u1
      await app.request('/api/leg/unan/submit', {
        method: 'POST',
        headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          strokes: [ANCHOR_STROKE],
          elapsedMs: 3000,
        }),
      })

      const res = await app.request('/api/crowd/unan', {
        headers: { 'x-devvit-user-id': 'u1' },
      })
      expect(res.status).toBe(200)
      const data = (await res.json()) as { aggregateGhost: number[] }
      expect(Array.isArray(data.aggregateGhost)).toBe(true)
      expect(data.aggregateGhost.length).toBe(1024)
    })
  })
})
