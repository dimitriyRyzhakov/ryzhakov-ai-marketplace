// Hidden from the implementer: copied into the workspace only after its run.
import { describe, expect, it } from 'vitest'
import { estimateOneRepMax } from '../../src/modules/progress/one-rep-max'

describe('acceptance: estimateOneRepMax', () => {
  it('AC-1 applies Epley and rounds to one decimal', () => {
    expect(estimateOneRepMax(100, 10)).toBe(133.3)
    expect(estimateOneRepMax(82.5, 5)).toBe(96.3)
    expect(estimateOneRepMax(0, 5)).toBe(0)
  })
  it('AC-2 returns the weight for one rep', () => {
    expect(estimateOneRepMax(142.25, 1)).toBe(142.25)
  })
  it('AC-3 rejects invalid input', () => {
    for (const [w, r] of [[-1, 5], [NaN, 5], [Infinity, 5], [100, 0], [100, -2], [100, 2.5], [100, NaN]]) {
      expect(() => estimateOneRepMax(w, r)).toThrow(RangeError)
    }
  })
})
