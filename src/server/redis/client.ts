import Redis from 'ioredis'

let _redis: Redis | null = null

export function getRedis(): Redis {
  if (!_redis) {
    _redis = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379')
  }
  return _redis
}

// For testing: inject a mock
export function setRedis(r: Redis): void {
  _redis = r
}
