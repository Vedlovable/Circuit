import { describe, it, expect, beforeEach } from 'vitest'
import RedisMock from 'ioredis-mock'
import { acquireRunlock, dedupeNonce } from '../atomic'

describe('acquireRunlock', () => {
  let redis: InstanceType<typeof RedisMock>

  beforeEach(() => {
    redis = new RedisMock()
  })

  it('returns true on first call', async () => {
    expect(await acquireRunlock(redis as any, '2026-11-28', 'u1')).toBe(true)
  })

  it('returns false on second call same user same day', async () => {
    await acquireRunlock(redis as any, '2026-11-28', 'u1')
    expect(await acquireRunlock(redis as any, '2026-11-28', 'u1')).toBe(false)
  })

  it('allows different user on same day', async () => {
    await acquireRunlock(redis as any, '2026-11-28', 'u1')
    expect(await acquireRunlock(redis as any, '2026-11-28', 'u2')).toBe(true)
  })

  it('allows same user on different day', async () => {
    await acquireRunlock(redis as any, '2026-11-28', 'u1')
    expect(await acquireRunlock(redis as any, '2026-11-29', 'u1')).toBe(true)
  })
})

describe('dedupeNonce', () => {
  let redis: InstanceType<typeof RedisMock>

  beforeEach(() => {
    redis = new RedisMock()
  })

  it('returns true for a new nonce', async () => {
    expect(await dedupeNonce(redis as any, '2026-11-28', 'u1', 'nonce-abc')).toBe(true)
  })

  it('returns false for a repeated nonce', async () => {
    await dedupeNonce(redis as any, '2026-11-28', 'u1', 'nonce-abc')
    expect(await dedupeNonce(redis as any, '2026-11-28', 'u1', 'nonce-abc')).toBe(false)
  })

  it('allows the same nonce for a different user', async () => {
    await dedupeNonce(redis as any, '2026-11-28', 'u1', 'nonce-abc')
    expect(await dedupeNonce(redis as any, '2026-11-28', 'u2', 'nonce-abc')).toBe(true)
  })
})
