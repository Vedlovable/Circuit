import { describe, it, expect, beforeEach } from 'vitest'
import RedisMock from 'ioredis-mock'
import { generate as blinkGen } from '../blink/generate'
import { generate as machineGen } from '../machine/generate'
import { generate as fewerGen } from '../fewer/generate'
import { generate as unanGen } from '../unan/generate'
import { generate as halveGen } from '../halve/generate'
import { generateDay } from '../../jobs/dailyPost'
import K from '../../redis/keys'

const SEED = 12345
const DATE = '2026-11-28'

describe('blink generator', () => {
  it('produces a targetPartId in serverKey', () => {
    const { serverKey } = blinkGen(SEED, DATE)
    expect(typeof serverKey.targetPartId).toBe('string')
    expect(serverKey.targetPartId.length).toBeGreaterThan(0)
  })

  it('public payload does not contain isAnomaly field', () => {
    const { publicPayload } = blinkGen(SEED, DATE)
    for (const part of publicPayload.parts as Array<Record<string, unknown>>) {
      expect(part.isAnomaly).toBeUndefined()
      expect(part.anomalyCategory).toBeUndefined()
      expect(part.anomalyDescription).toBeUndefined()
    }
  })

  it('targetPartId corresponds to a real part in publicPayload', () => {
    const { publicPayload, serverKey } = blinkGen(SEED, DATE)
    const partIds = publicPayload.parts.map((p) => p.id)
    expect(partIds).toContain(serverKey.targetPartId)
  })

  it('is deterministic: same seed+date = same scene', () => {
    const r1 = blinkGen(SEED, DATE)
    const r2 = blinkGen(SEED, DATE)
    expect(r1.serverKey.targetPartId).toBe(r2.serverKey.targetPartId)
    expect(r1.publicPayload.sceneId).toBe(r2.publicPayload.sceneId)
  })
})

describe('machine generator', () => {
  it('produces a non-empty classify map', () => {
    const { serverKey } = machineGen(SEED, DATE)
    expect(Object.keys(serverKey.classify).length).toBeGreaterThan(0)
  })

  it('classify map has both IN and OUT items', () => {
    const { serverKey } = machineGen(SEED, DATE)
    const values = Object.values(serverKey.classify)
    expect(values).toContain(true)
    expect(values).toContain(false)
  })

  it('public payload items have no tags field', () => {
    const { publicPayload } = machineGen(SEED, DATE)
    for (const item of publicPayload.items as Array<Record<string, unknown>>) {
      expect(item.tags).toBeUndefined()
    }
  })

  it('probeCount is a valid budget (2-6)', () => {
    const { serverKey } = machineGen(SEED, DATE)
    expect(serverKey.probeCount).toBeGreaterThanOrEqual(2)
    expect(serverKey.probeCount).toBeLessThanOrEqual(6)
  })
})

describe('fewer generator', () => {
  it('produces exactly 8 items in correct order', () => {
    const { serverKey } = fewerGen(SEED, DATE)
    expect(serverKey.correctOrder.length).toBe(8)
  })

  it('public payload items are shuffled and length 8', () => {
    const { publicPayload, serverKey } = fewerGen(SEED, DATE)
    expect(publicPayload.items).toBeDefined()
    expect(publicPayload.items.length).toBe(8)
    expect(publicPayload.items).not.toEqual(serverKey.correctOrder)
  })
})

describe('unan generator', () => {
  it('produces a word from the prompts bank', () => {
    const { publicPayload } = unanGen(SEED, DATE)
    expect(typeof publicPayload.word).toBe('string')
    expect(publicPayload.word.length).toBeGreaterThan(0)
    expect(publicPayload.maxStrokes).toBe(6)
  })

  it('server key has anchorGrid of length 1024', () => {
    const { serverKey } = unanGen(SEED, DATE)
    expect(serverKey.anchorGrid.length).toBe(1024)
  })
})

describe('halve generator', () => {
  it('produces a valid K value', () => {
    const { publicPayload } = halveGen(SEED, DATE)
    expect([2, 3, 4, 5]).toContain(publicPayload.K)
  })

  it('server key has targetArea = totalArea / K', () => {
    const { publicPayload, serverKey } = halveGen(SEED, DATE)
    const k = publicPayload.K
    expect(serverKey.targetArea).toBeCloseTo(serverKey.totalArea / k, 1)
  })
})

describe('dailyPost generateDay', () => {
  let redis: InstanceType<typeof RedisMock>

  beforeEach(async () => {
    redis = new RedisMock()
    await redis.flushall()
  })

  it('stores daily index, public leg payloads, and server keys in Redis', async () => {
    await generateDay(DATE, redis as any)

    const index = await redis.hgetall(K.dailyIndex(DATE))
    expect(index.published).toBe('true')
    expect(Number(index.seed)).toBeGreaterThan(0)
    expect(Number(index.dayNumber)).toBeGreaterThan(0)

    const publicPayloads = JSON.parse(index.publicPayloads)
    expect(Object.keys(publicPayloads).sort()).toEqual([
      'blink',
      'fewer',
      'halve',
      'machine',
      'unan',
    ])

    for (const leg of ['blink', 'halve', 'machine', 'fewer', 'unan'] as const) {
      const pub = await redis.get(K.dailyLeg(DATE, leg))
      const key = await redis.get(K.dailyLegKey(DATE, leg))
      expect(pub).not.toBeNull()
      expect(key).not.toBeNull()
    }
  })
})
