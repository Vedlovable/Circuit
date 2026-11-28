import { describe, it, expect, beforeEach } from 'vitest'
import RedisMock from 'ioredis-mock'
import { setRedis } from '../../redis/client'
import app from '../../index'
import K from '../../redis/keys'

describe('POST /api/share', () => {
  let redis: InstanceType<typeof RedisMock>

  beforeEach(async () => {
    redis = new RedisMock()
    await redis.flushall()
    setRedis(redis as any)
  })

  it('records share and returns { ok: true, shared: true }', async () => {
    const todayUTC = new Date().toISOString().slice(0, 10)
    const shareText = 'CIRCUIT #128 · 850/1000\n⚡🟩🟦🟨🟪   1:45   🔥5'

    const res = await app.request('/api/share', {
      method: 'POST',
      headers: {
        'x-devvit-user-id': 'u1',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        shareString: shareText,
        nonce: 'share-nonce-1',
      }),
    })

    expect(res.status).toBe(200)
    const body = (await res.json()) as { ok: boolean; shared: boolean }
    expect(body.ok).toBe(true)
    expect(body.shared).toBe(true)

    const runData = await redis.hgetall(K.run(todayUTC, 'u1'))
    expect(runData.shared).toBe('true')
    expect(runData.shareText).toBe(shareText)
  })

  it('deduplicates repeated share request with same nonce', async () => {
    const shareText = 'CIRCUIT #128 · 850/1000'

    const res1 = await app.request('/api/share', {
      method: 'POST',
      headers: {
        'x-devvit-user-id': 'u1',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        shareString: shareText,
        nonce: 'dup-nonce',
      }),
    })
    expect(res1.status).toBe(200)

    const res2 = await app.request('/api/share', {
      method: 'POST',
      headers: {
        'x-devvit-user-id': 'u1',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        shareString: shareText,
        nonce: 'dup-nonce',
      }),
    })
    expect(res2.status).toBe(200)
    const body2 = (await res2.json()) as { ok: boolean; shared: boolean; duplicate?: boolean }
    expect(body2.ok).toBe(true)
    expect(body2.shared).toBe(true)
    expect(body2.duplicate).toBe(true)
  })

  it('handles empty body gracefully', async () => {
    const res = await app.request('/api/share', {
      method: 'POST',
      headers: {
        'x-devvit-user-id': 'u1',
      },
    })
    expect(res.status).toBe(200)
    const body = (await res.json()) as { ok: boolean; shared: boolean }
    expect(body.ok).toBe(true)
    expect(body.shared).toBe(true)
  })
})
