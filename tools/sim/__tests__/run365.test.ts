import { describe, it, expect } from 'vitest'
import { run365Sim } from '../run365'

describe('365-day fairness simulation', () => {
  it('passes all 365 days across the fairness gate', () => {
    const result = run365Sim('2026-01-01', 365)
    expect(result.failures).toEqual([])
    expect(result.fail).toBe(0)
    expect(result.pass).toBe(365)
  })
})
