import { describe, it, expect, beforeEach } from 'vitest'
import RedisMock from 'ioredis-mock'
import { setRedis } from '../../redis/client'
import K from '../../redis/keys'
import app from '../../index'
import type { BlinkServerKey } from '../../games/blink/generate'

const SERVER_KEY: BlinkServerKey = {
  targetPartId: 'fork',
  scores: { tap1: 100, tap2: 70, tap3: 45, miss: 15 },
  explanation: 'This fork has only 2 tines. Forks have 3 or 4 tines.',
}

interface TapApiResponse {
  tier: 1 | 2 | 3 | 'miss'
  score: number
  correct: boolean
  explanation?: string
  targetPartId?: string
  isFinished: boolean
  tapsUsed?: number
  error?: string
}

describe('BLINK routes', () => {
  let redis: InstanceType<typeof RedisMock>
  let today: string

  beforeEach(async () => {
    redis = new RedisMock()
    await redis.flushall()
    setRedis(redis as any)
    today = new Date().toISOString().slice(0, 10)

    await redis.set(K.dailyLegKey(today, 'blink'), JSON.stringify(SERVER_KEY))
    await redis.hset(K.run(today, 'u1'), {
      currentLeg: 'blink',
      startedAt: Date.now().toString(),
      completed: 'false',
    })
  })

  it('rejects taps with elapsedMs < 2000 (400)', async () => {
    const res = await app.request('/api/leg/blink/tap', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ partId: 'fork', nonce: 'n1', elapsedMs: 1500 }),
    })
    expect(res.status).toBe(400)
    const body = (await res.json()) as TapApiResponse
    expect(body.error).toBe('ELAPSED_TOO_FAST')
  })

  it('returns 409 when currentLeg is not blink', async () => {
    await redis.hset(K.run(today, 'u1'), { currentLeg: 'halve' })
    const res = await app.request('/api/leg/blink/tap', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ partId: 'fork', nonce: 'n1', elapsedMs: 3000 }),
    })
    expect(res.status).toBe(409)
  })

  it('scores 100, advances currentLeg to halve, and records crowd heatmap on 1st correct tap', async () => {
    const res = await app.request('/api/leg/blink/tap', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ partId: 'fork', nonce: 'n1', elapsedMs: 3000 }),
    })
    expect(res.status).toBe(200)
    const body = (await res.json()) as TapApiResponse
    expect(body.tier).toBe(1)
    expect(body.score).toBe(100)
    expect(body.correct).toBe(true)
    expect(body.isFinished).toBe(true)
    expect(body.targetPartId).toBe('fork')
    expect(body.explanation).toBe(SERVER_KEY.explanation)

    const run = await redis.hgetall(K.run(today, 'u1'))
    expect(run.currentLeg).toBe('halve')
    expect(run.blinkScore).toBe('100')
    expect(JSON.parse(run.blinkTaps)).toEqual(['fork'])

    const crowdRes = await app.request('/api/crowd/blink', {
      headers: { 'x-devvit-user-id': 'u1' },
    })
    expect(crowdRes.status).toBe(200)
    const crowdBody = (await crowdRes.json()) as { heatmap: Record<string, number> }
    expect(crowdBody.heatmap).toEqual({ fork: 1 })
  })

  it('supports wrong tap -> correct 2nd tap -> 409 on tap after finish', async () => {
    const r1 = await app.request('/api/leg/blink/tap', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ partId: 'plate', nonce: 'n1', elapsedMs: 2500 }),
    })
    expect(r1.status).toBe(200)
    const b1 = (await r1.json()) as TapApiResponse
    expect(b1.isFinished).toBe(false)
    expect(b1.score).toBe(0)
    expect(b1.targetPartId).toBeUndefined()

    const r2 = await app.request('/api/leg/blink/tap', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ partId: 'fork', nonce: 'n2', elapsedMs: 4500 }),
    })
    expect(r2.status).toBe(200)
    const b2 = (await r2.json()) as TapApiResponse
    expect(b2.isFinished).toBe(true)
    expect(b2.tier).toBe(2)
    expect(b2.score).toBe(70)

    const r3 = await app.request('/api/leg/blink/tap', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ partId: 'cup', nonce: 'n3', elapsedMs: 6000 }),
    })
    expect(r3.status).toBe(409)

    const crowdRes = await app.request('/api/crowd/blink')
    const crowdBody = (await crowdRes.json()) as { heatmap: Record<string, number> }
    expect(crowdBody.heatmap).toEqual({ plate: 1, fork: 1 })
  })

  it('deduplicates repeated nonce idempotently without double-counting crowd', async () => {
    const res1 = await app.request('/api/leg/blink/tap', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ partId: 'plate', nonce: 'same-nonce', elapsedMs: 2500 }),
    })
    const res2 = await app.request('/api/leg/blink/tap', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ partId: 'plate', nonce: 'same-nonce', elapsedMs: 2500 }),
    })
    expect(res1.status).toBe(200)
    expect(res2.status).toBe(200)
    expect(await res2.json()).toEqual(await res1.json())

    const crowdRes = await app.request('/api/crowd/blink')
    const crowdBody = (await crowdRes.json()) as { heatmap: Record<string, number> }
    expect(crowdBody.heatmap).toEqual({ plate: 1 })
  })

  it('commits miss score 15 on timeout (null partId) without adding null to crowd', async () => {
    const res = await app.request('/api/leg/blink/tap', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ partId: null, nonce: 'timeout-1', elapsedMs: 45000 }),
    })
    expect(res.status).toBe(200)
    const body = (await res.json()) as TapApiResponse
    expect(body.tier).toBe('miss')
    expect(body.score).toBe(15)
    expect(body.correct).toBe(false)
    expect(body.isFinished).toBe(true)
    expect(body.targetPartId).toBe('fork')

    const crowdRes = await app.request('/api/crowd/blink')
    const crowdBody = (await crowdRes.json()) as { heatmap: Record<string, number> }
    expect(crowdBody.heatmap).toEqual({})
  })
})
