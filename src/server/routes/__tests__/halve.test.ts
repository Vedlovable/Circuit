import { describe, it, expect, beforeEach } from 'vitest'
import RedisMock from 'ioredis-mock'
import { setRedis } from '../../redis/client'
import K from '../../redis/keys'
import app from '../../index'
import type { HalvePublicPayload, HalveServerKey } from '../../games/halve/generate'

const PUBLIC_PAYLOAD: HalvePublicPayload = {
  polygonSvgPath: 'M 10,10 L 90,10 L 90,90 L 10,90 Z',
  K: 3,
  forbiddenZones: [{ cx: 20, cy: 20, r: 5 }],
  totalArea: 6400,
}

const SERVER_KEY: HalveServerKey = {
  targetArea: 6400 / 3,
  totalArea: 6400,
  K: 3,
}

describe('HALVE routes', () => {
  let redis: InstanceType<typeof RedisMock>
  let today: string

  beforeEach(async () => {
    redis = new RedisMock()
    await redis.flushall()
    setRedis(redis as any)
    today = new Date().toISOString().slice(0, 10)

    await redis.set(K.dailyLeg(today, 'halve'), JSON.stringify(PUBLIC_PAYLOAD))
    await redis.set(K.dailyLegKey(today, 'halve'), JSON.stringify(SERVER_KEY))
    await redis.hset(K.run(today, 'u1'), {
      currentLeg: 'halve',
      startedAt: Date.now().toString(),
      completed: 'false',
    })
  })

  it('commits valid cuts, tracks remaining budget, and rejects when budget is exhausted', async () => {
    const c1 = await app.request('/api/leg/halve/commit', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cut: { x1: 10 + 80 / 3, y1: 10, x2: 10 + 80 / 3, y2: 90 },
        nonce: 'c1',
      }),
    })
    expect(c1.status).toBe(200)
    expect(await c1.json()).toEqual({ cutsUsed: 1, cutsRemaining: 1 })

    const c2 = await app.request('/api/leg/halve/commit', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cut: { x1: 10 + 160 / 3, y1: 10, x2: 10 + 160 / 3, y2: 90 },
        nonce: 'c2',
      }),
    })
    expect(c2.status).toBe(200)
    expect(await c2.json()).toEqual({ cutsUsed: 2, cutsRemaining: 0 })

    const c3 = await app.request('/api/leg/halve/commit', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cut: { x1: 10, y1: 50, x2: 90, y2: 50 },
        nonce: 'c3',
      }),
    })
    expect(c3.status).toBe(403)
  })

  it('rejects commit intersecting a forbidden zone with 400 and does not consume budget', async () => {
    const res = await app.request('/api/leg/halve/commit', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cut: { x1: 10, y1: 20, x2: 90, y2: 20 },
        nonce: 'bad-cut',
      }),
    })
    expect(res.status).toBe(400)

    const run = await redis.hgetall(K.run(today, 'u1'))
    expect(run.halveCutsUsed).toBeUndefined()
  })

  it('deduplicates repeated commit nonce idempotently', async () => {
    const payload = {
      cut: { x1: 50, y1: 10, x2: 50, y2: 90 },
      nonce: 'same-commit',
    }
    const r1 = await app.request('/api/leg/halve/commit', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const r2 = await app.request('/api/leg/halve/commit', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    expect(r1.status).toBe(200)
    expect(r2.status).toBe(200)
    expect(await r2.json()).toEqual(await r1.json())

    const run = await redis.hgetall(K.run(today, 'u1'))
    expect(run.halveCutsUsed).toBe('1')
  })

  it('returns 409 when currentLeg is not halve', async () => {
    await redis.hset(K.run(today, 'u1'), { currentLeg: 'blink' })

    const commitRes = await app.request('/api/leg/halve/commit', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cut: { x1: 50, y1: 10, x2: 50, y2: 90 },
        nonce: 'c1',
      }),
    })
    expect(commitRes.status).toBe(409)

    const answerRes = await app.request('/api/leg/halve/answer', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cuts: [],
        nonce: 'a1',
        elapsedMs: 4000,
      }),
    })
    expect(answerRes.status).toBe(409)
  })

  it('rejects answer with elapsedMs < 2000 (400)', async () => {
    const res = await app.request('/api/leg/halve/answer', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cuts: [],
        nonce: 'fast',
        elapsedMs: 1200,
      }),
    })
    expect(res.status).toBe(400)
    const body = (await res.json()) as { error: string }
    expect(body.error).toBe('ELAPSED_TOO_FAST')
  })

  it('evaluates partition, advances currentLeg to machine, updates halveScore, and prevents double-answer', async () => {
    const cuts = [
      { x1: 10 + 80 / 3, y1: 10, x2: 10 + 80 / 3, y2: 90 },
      { x1: 10 + 160 / 3, y1: 10, x2: 10 + 160 / 3, y2: 90 },
    ]
    const res = await app.request('/api/leg/halve/answer', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cuts,
        nonce: 'ans-1',
        elapsedMs: 5000,
      }),
    })
    expect(res.status).toBe(200)
    const body = (await res.json()) as {
      score: number
      areas: number[]
      targetArea: number
      err: number
    }
    expect(body.score).toBe(100)
    expect(body.areas).toHaveLength(3)
    expect(body.targetArea).toBeCloseTo(6400 / 3, 2)
    expect(body.err).toBeLessThan(0.005)

    const run = await redis.hgetall(K.run(today, 'u1'))
    expect(run.currentLeg).toBe('machine')
    expect(run.halveScore).toBe('100')

    const second = await app.request('/api/leg/halve/answer', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cuts,
        nonce: 'ans-2',
        elapsedMs: 6000,
      }),
    })
    expect(second.status).toBe(409)
  })
})
