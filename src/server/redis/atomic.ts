import type Redis from 'ioredis'
import K from './keys'

// Returns true if lock was acquired (first caller wins), false if already locked
export async function acquireRunlock(redis: Redis, date: string, user: string): Promise<boolean> {
  const result = await redis.set(K.runlock(date, user), '1', 'EX', 86400, 'NX')
  return result === 'OK'
}

// Returns true if nonce is new (idempotency: false means return cached response)
export async function dedupeNonce(redis: Redis, date: string, user: string, nonce: string): Promise<boolean> {
  const key = `${K.usage(date, user)}:nonce:${nonce}`
  const result = await redis.set(key, '1', 'EX', 300, 'NX')
  return result === 'OK'
}
