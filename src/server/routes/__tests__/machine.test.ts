import { describe, it, expect, beforeEach } from 'vitest'
import RedisMock from 'ioredis-mock'
import { setRedis } from '../../redis/client'
import K from '../../redis/keys'
import app from '../../index'
import type { MachineServerKey } from '../../games/machine/generate'

const SERVER_KEY: MachineServerKey = {
  predicateNames: ['is_even'],
  classify: {
    n7: false,
    n12: true,
    n15: false,
    n20: true,
    n27: false,
  },
  probeCount: 3,
}

describe('MACHINE routes', () => {
  let redis: InstanceType<typeof RedisMock>
  let today: string

  beforeEach(async () => {
    redis = new RedisMock()
    await redis.flushall()
    setRedis(redis as any)
    today = new Date().toISOString().slice(0, 10)

    await redis.set(K.dailyLegKey(today, 'machine'), JSON.stringify(SERVER_KEY))
    await redis.hset(K.run(today, 'u1'), {
      currentLeg: 'machine',
      startedAt: Date.now().toString(),
      completed: 'false',
    })
  })

  it('evaluates probe, tracks budget, and rejects when budget is exhausted', async () => {
    const p1 = await app.request('/api/leg/machine/probe', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemId: 'n12', nonce: 'p1' }),
    })
    expect(p1.status).toBe(200)
    expect(await p1.json()).toEqual({ result: 'IN', probesRemaining: 2, probesUsed: 1 })

    const p2 = await app.request('/api/leg/machine/probe', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemId: 'n7', nonce: 'p2' }),
    })
    expect(p2.status).toBe(200)
    expect(await p2.json()).toEqual({ result: 'OUT', probesRemaining: 1, probesUsed: 2 })

    const p3 = await app.request('/api/leg/machine/probe', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemId: 'n20', nonce: 'p3' }),
    })
    expect(p3.status).toBe(200)
    expect(await p3.json()).toEqual({ result: 'IN', probesRemaining: 0, probesUsed: 3 })

    const p4 = await app.request('/api/leg/machine/probe', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemId: 'n15', nonce: 'p4' }),
    })
    expect(p4.status).toBe(403)

    const run = await redis.hgetall(K.run(today, 'u1'))
    expect(run.machineProbesUsed).toBe('3')
    expect(JSON.parse(run.machineProbes)).toEqual(['n12', 'n7', 'n20'])
  })

  it('deduplicates repeated probe nonce idempotently', async () => {
    const r1 = await app.request('/api/leg/machine/probe', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemId: 'n12', nonce: 'same-probe' }),
    })
    const r2 = await app.request('/api/leg/machine/probe', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemId: 'n12', nonce: 'same-probe' }),
    })
    expect(r1.status).toBe(200)
    expect(r2.status).toBe(200)
    expect(await r2.json()).toEqual(await r1.json())

    const run = await redis.hgetall(K.run(today, 'u1'))
    expect(run.machineProbesUsed).toBe('1')
  })

  it('returns 409 when currentLeg is not machine', async () => {
    await redis.hset(K.run(today, 'u1'), { currentLeg: 'blink' })

    const probeRes = await app.request('/api/leg/machine/probe', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemId: 'n12', nonce: 'p1' }),
    })
    expect(probeRes.status).toBe(409)

    const answerRes = await app.request('/api/leg/machine/answer', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'rule',
        rule: { family: 'NUMBER', predicateNames: ['is_even'] },
        nonce: 'a1',
        elapsedMs: 4000,
      }),
    })
    expect(answerRes.status).toBe(409)
  })

  it('rejects answer with elapsedMs < 2000 (400)', async () => {
    const res = await app.request('/api/leg/machine/answer', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'rule',
        rule: { family: 'NUMBER', predicateNames: ['is_even'] },
        nonce: 'a-fast',
        elapsedMs: 1200,
      }),
    })
    expect(res.status).toBe(400)
    const body = (await res.json()) as { error: string }
    expect(body.error).toBe('ELAPSED_TOO_FAST')
  })

  it('scores answer, advances currentLeg to fewer, prevents double-answer, and updates crowd avg', async () => {
    await app.request('/api/leg/machine/probe', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemId: 'n12', nonce: 'p1' }),
    })

    const res = await app.request('/api/leg/machine/answer', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'rule',
        rule: { family: 'NUMBER', predicateNames: ['is_even'] },
        nonce: 'a1',
        elapsedMs: 5000,
      }),
    })
    expect(res.status).toBe(200)
    const body = (await res.json()) as {
      correct: boolean
      score: number
      trueRule: string[]
      probesUsed: number
      probeCount: number
    }
    expect(body.correct).toBe(true)
    // unused = 3 - 1 = 2; 20 + 12*2 + 24 = 68
    expect(body.score).toBe(68)
    expect(body.trueRule).toEqual(['is_even'])
    expect(body.probesUsed).toBe(1)

    const run = await redis.hgetall(K.run(today, 'u1'))
    expect(run.currentLeg).toBe('fewer')
    expect(run.machineScore).toBe('68')

    // Second answer attempt returns 409
    const second = await app.request('/api/leg/machine/answer', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'rule',
        rule: { family: 'NUMBER', predicateNames: ['is_even'] },
        nonce: 'a2',
        elapsedMs: 6000,
      }),
    })
    expect(second.status).toBe(409)

    // Crowd stats reflect 1 player with 1 probe used
    const crowdRes = await app.request('/api/crowd/machine', {
      headers: { 'x-devvit-user-id': 'u1' },
    })
    expect(crowdRes.status).toBe(200)
    expect(await crowdRes.json()).toEqual({ avgProbesUsed: 1, playerCount: 1 })
  })

  it('deduplicates repeated answer nonce idempotently without double-counting crowd', async () => {
    const r1 = await app.request('/api/leg/machine/answer', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'classify',
        testItemId: 'n12',
        classification: true,
        nonce: 'same-ans',
        elapsedMs: 4000,
      }),
    })
    const r2 = await app.request('/api/leg/machine/answer', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'classify',
        testItemId: 'n12',
        classification: true,
        nonce: 'same-ans',
        elapsedMs: 4000,
      }),
    })
    expect(r1.status).toBe(200)
    expect(r2.status).toBe(200)
    expect(await r2.json()).toEqual(await r1.json())

    const crowdRes = await app.request('/api/crowd/machine', {
      headers: { 'x-devvit-user-id': 'u1' },
    })
    expect(await crowdRes.json()).toEqual({ avgProbesUsed: 0, playerCount: 1 })
  })

  it('rejects rule answer with invalid or empty predicateNames entries (400)', async () => {
    const missingRule = await app.request('/api/leg/machine/answer', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'rule',
        nonce: 'bad-rule-1',
        elapsedMs: 4000,
      }),
    })
    expect(missingRule.status).toBe(400)

    const emptyElem = await app.request('/api/leg/machine/answer', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'rule',
        rule: { family: 'NUMBER', predicateNames: [''] },
        nonce: 'bad-rule-2',
        elapsedMs: 4000,
      }),
    })
    expect(emptyElem.status).toBe(400)
  })

  it('rejects classify answer on an already probed item when unprobed items exist (400)', async () => {
    await app.request('/api/leg/machine/probe', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemId: 'n12', nonce: 'p-classify' }),
    })

    const res = await app.request('/api/leg/machine/answer', {
      method: 'POST',
      headers: { 'x-devvit-user-id': 'u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'classify',
        testItemId: 'n12',
        classification: true,
        nonce: 'a-probed',
        elapsedMs: 4000,
      }),
    })
    expect(res.status).toBe(400)
  })
})
