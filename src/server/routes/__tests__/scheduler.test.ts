import { describe, it, expect, beforeEach } from 'vitest'
import RedisMock from 'ioredis-mock'
import { setRedis } from '../../redis/client'
import app from '../../index'
import K from '../../redis/keys'

describe('Internal Scheduler & Triggers routes', () => {
  let redis: InstanceType<typeof RedisMock>

  beforeEach(async () => {
    redis = new RedisMock()
    await redis.flushall()
    setRedis(redis as any)
  })

  it('POST /internal/scheduler/daily-circuit generates day and returns ok', async () => {
    const todayUTC = new Date().toISOString().slice(0, 10)

    const res = await app.request('/internal/scheduler/daily-circuit', {
      method: 'POST',
    })

    expect(res.status).toBe(200)
    const body = (await res.json()) as { ok: boolean; date: string }
    expect(body.ok).toBe(true)
    expect(body.date).toBe(todayUTC)

    // Verify daily index was written to redis
    const dailyIndex = await redis.hgetall(K.dailyIndex(todayUTC))
    expect(dailyIndex.published).toBe('true')
    expect(dailyIndex.seed).toBeDefined()
    expect(dailyIndex.dayNumber).toBeDefined()
    expect(dailyIndex.publicPayloads).toBeDefined()

    // Verify daily legs are present
    const blinkPayload = await redis.get(K.dailyLeg(todayUTC, 'blink'))
    expect(blinkPayload).toBeTruthy()
    const halvePayload = await redis.get(K.dailyLeg(todayUTC, 'halve'))
    expect(halvePayload).toBeTruthy()
    const machinePayload = await redis.get(K.dailyLeg(todayUTC, 'machine'))
    expect(machinePayload).toBeTruthy()
    const fewerPayload = await redis.get(K.dailyLeg(todayUTC, 'fewer'))
    expect(fewerPayload).toBeTruthy()
    const unanPayload = await redis.get(K.dailyLeg(todayUTC, 'unan'))
    expect(unanPayload).toBeTruthy()
  })

  it('POST /internal/triggers/app-install generates day and returns ok with installed: true', async () => {
    const todayUTC = new Date().toISOString().slice(0, 10)

    const res = await app.request('/internal/triggers/app-install', {
      method: 'POST',
    })

    expect(res.status).toBe(200)
    const body = (await res.json()) as { ok: boolean; installed: boolean; date: string }
    expect(body.ok).toBe(true)
    expect(body.installed).toBe(true)
    expect(body.date).toBe(todayUTC)

    const dailyIndex = await redis.hgetall(K.dailyIndex(todayUTC))
    expect(dailyIndex.published).toBe('true')
  })
})
