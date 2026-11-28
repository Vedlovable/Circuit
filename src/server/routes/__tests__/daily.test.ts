import { describe, it, expect, beforeEach } from 'vitest'
import RedisMock from 'ioredis-mock'
import { setRedis } from '../../redis/client'
import app from '../../index'

interface DailyResponse {
  date: string
  seed: number
  dayNumber: number
  budgets: {
    blink: number
    halve: number
    machine: number
    fewer: number
    unan: number
  }
  publicPayloads: Record<string, unknown>
  alreadyPlayed: boolean
  runState: string
  isStaleDate: boolean
  currentDate: string
}

interface RunStartResponse {
  ok?: boolean
  currentLeg?: string
  legPayload?: Record<string, unknown>
  alreadyPlayed: boolean
}

describe('GET /api/daily', () => {
  let redis: InstanceType<typeof RedisMock>

  beforeEach(async () => {
    redis = new RedisMock()
    await redis.flushall()
    setRedis(redis as any)
  })

  it('returns 200 with date and budgets', async () => {
    const res = await app.request('/api/daily/', {
      headers: { 'x-devvit-user-id': 'testuser' },
    })
    expect(res.status).toBe(200)
    const body = (await res.json()) as DailyResponse
    expect(body.date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(body.budgets.blink).toBe(0)
    expect(body.budgets.halve).toBe(150000)
    expect(body.budgets.machine).toBe(120000)
    expect(body.budgets.fewer).toBe(90000)
    expect(body.budgets.unan).toBe(20000)
    expect(body.alreadyPlayed).toBe(false)
    expect(body.runState).toBe('idle')
    expect(body.isStaleDate).toBe(false)
  })

  it('returns daily index metadata when present in Redis', async () => {
    const today = new Date().toISOString().slice(0, 10)
    await redis.hset(`daily:${today}:index`, {
      seed: '424242',
      dayNumber: '7',
      publicPayloads: JSON.stringify({ blink: { prompt: 'Tap!' } }),
    })

    const res = await app.request('/api/daily', {
      headers: { 'x-reddit-user-id': 'reddit-u1' },
    })
    expect(res.status).toBe(200)
    const body = (await res.json()) as DailyResponse
    expect(body.seed).toBe(424242)
    expect(body.dayNumber).toBe(7)
    expect(body.publicPayloads).toEqual({ blink: { prompt: 'Tap!' } })
  })

  it('returns alreadyPlayed: true if runlock exists', async () => {
    const today = new Date().toISOString().slice(0, 10)
    await redis.set(`runlock:${today}:testuser`, '1')

    const res = await app.request('/api/daily/', {
      headers: { 'x-devvit-user-id': 'testuser' },
    })
    const body = (await res.json()) as DailyResponse
    expect(body.alreadyPlayed).toBe(true)
    expect(body.runState).toBe('done')
  })

  it('returns isStaleDate: true when x-post-date is yesterday', async () => {
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10)
    const res = await app.request('/api/daily/', {
      headers: { 'x-devvit-user-id': 'testuser', 'x-post-date': yesterday },
    })
    const body = (await res.json()) as DailyResponse
    expect(body.isStaleDate).toBe(true)
    expect(body.currentDate).toBe(body.date)
  })

  it('returns isStaleDate: false when x-post-date matches today', async () => {
    const today = new Date().toISOString().slice(0, 10)
    const res = await app.request('/api/daily/', {
      headers: { 'x-devvit-user-id': 'testuser', 'x-post-date': today },
    })
    const body = (await res.json()) as DailyResponse
    expect(body.isStaleDate).toBe(false)
  })
})

describe('POST /api/run/start', () => {
  let redis: InstanceType<typeof RedisMock>

  beforeEach(async () => {
    redis = new RedisMock()
    await redis.flushall()
    setRedis(redis as any)
  })

  it('returns ok: true and acquires lock on first call', async () => {
    const today = new Date().toISOString().slice(0, 10)
    await redis.set(`daily:${today}:halve`, JSON.stringify({ K: 3 }))

    const res = await app.request('/api/run/start', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ nonce: 'n1' }),
    })
    expect(res.status).toBe(200)
    const body = (await res.json()) as RunStartResponse
    expect(body.ok).toBe(true)
    expect(body.currentLeg).toBe('halve')
    expect(body.legPayload).toEqual({ K: 3 })
    expect(body.alreadyPlayed).toBe(false)

    const runHash = await redis.hgetall(`run:${today}:u1`)
    expect(runHash.currentLeg).toBe('halve')
    expect(runHash.completed).toBe('false')
  })

  it('returns alreadyPlayed: true on second call', async () => {
    await app.request('/api/run/start', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ nonce: 'n1' }),
    })
    const res = await app.request('/api/run/start', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ nonce: 'n2' }),
    })
    expect(res.status).toBe(200)
    const body = (await res.json()) as RunStartResponse
    expect(body.alreadyPlayed).toBe(true)
  })

  it('duplicate nonce returns cached response idempotently', async () => {
    const res1 = await app.request('/api/run/start', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ nonce: 'same-nonce' }),
    })
    const res2 = await app.request('/api/run/start', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ nonce: 'same-nonce' }),
    })
    expect(res1.status).toBe(200)
    expect(res2.status).toBe(200)
    const b1 = (await res1.json()) as RunStartResponse
    const b2 = (await res2.json()) as RunStartResponse
    expect(b2).toEqual(b1)
    expect(b2.alreadyPlayed).toBe(false)
    expect(b2.ok).toBe(true)
  })

  it('duplicate nonce on second attempt preserves alreadyPlayed: true response', async () => {
    await app.request('/api/run/start', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ nonce: 'n1' }),
    })
    const res1 = await app.request('/api/run/start', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ nonce: 'n2' }),
    })
    const res2 = await app.request('/api/run/start', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ nonce: 'n2' }),
    })
    expect(await res1.json()).toEqual({ alreadyPlayed: true })
    expect(await res2.json()).toEqual({ alreadyPlayed: true })
  })
})
