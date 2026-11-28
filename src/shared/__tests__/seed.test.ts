import { describe, it, expect } from 'vitest'
import { mulberry32, dateSeed } from '../seed'

describe('mulberry32', () => {
  it('is deterministic: same seed produces same sequence', () => {
    const r1 = mulberry32(42)
    const r2 = mulberry32(42)
    expect(r1()).toBe(r2())
    expect(r1()).toBe(r2())
  })

  it('output is in [0, 1)', () => {
    const r = mulberry32(12345)
    for (let i = 0; i < 100; i++) {
      const v = r()
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(1)
    }
  })

  it('different seeds produce different sequences', () => {
    const r1 = mulberry32(1)
    const r2 = mulberry32(2)
    expect(r1()).not.toBe(r2())
  })
})

describe('dateSeed', () => {
  it('is deterministic for the same date', () => {
    expect(dateSeed('2026-11-28')).toBe(dateSeed('2026-11-28'))
  })

  it('produces different values for different dates', () => {
    expect(dateSeed('2026-11-28')).not.toBe(dateSeed('2026-11-29'))
  })

  it('output is a uint32', () => {
    const s = dateSeed('2026-11-28')
    expect(s).toBeGreaterThanOrEqual(0)
    expect(s).toBeLessThan(2 ** 32)
    expect(Number.isInteger(s)).toBe(true)
  })
})
