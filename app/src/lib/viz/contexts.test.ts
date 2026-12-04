import { describe, expect, test } from 'vitest'
import { STILL, type ContextStat } from '../data/aggregate'
import { metricDomain, orderContexts } from './contexts'

const stat = (context: number, plays: number): ContextStat => ({
  context,
  plays,
  hours: 1,
  skipRate: 0.5,
  medianSeconds: 120,
  diversity: 10,
})

describe('orderContexts', () => {
  test('still comes first, then contexts by number of plays', () => {
    const stats = [stat(2, 50), stat(STILL, 10), stat(0, 300)]
    expect(orderContexts(stats).map((s) => s.context)).toEqual([STILL, 0, 2])
  })

  test('returns a new array', () => {
    const stats = [stat(1, 5), stat(STILL, 10)]
    const ordered = orderContexts(stats)
    expect(ordered).not.toBe(stats)
    expect(stats.map((s) => s.context)).toEqual([1, STILL])
  })
})

describe('metricDomain', () => {
  test('spans the observed values, without forcing zero', () => {
    expect(metricDomain([0.4, 0.55, 0.47])).toEqual([0.4, 0.55])
  })

  test('widens a single value so the dot sits inside the axis', () => {
    expect(metricDomain([10])).toEqual([8, 12])
  })

  test('a single zero still gives a usable axis', () => {
    expect(metricDomain([0])).toEqual([0, 1])
  })
})
