import { describe, expect, test } from 'vitest'
import { FIRST_MINUTE, makeTrip } from '../data/fixtures.test-utils'
import type { Journey } from '../data/types'
import { coverageGaps, journeyRange, movingAverage, replayClock } from './timeline'

describe('movingAverage', () => {
  test('centred window, shorter at the edges', () => {
    const smooth = movingAverage(Float32Array.from([0, 0, 0, 6, 0, 0, 0]), 3)
    expect(smooth).toEqual([0, 0, 2, 2, 2, 0, 0])
  })

  test('the edges average only the days that exist', () => {
    expect(movingAverage(Float32Array.from([3, 6]), 7)).toEqual([4.5, 4.5])
  })
})

describe('coverageGaps', () => {
  const covered = (length: number, holes: [number, number][]) =>
    Array.from({ length }, (_, day) => (holes.some(([a, b]) => day >= a && day < b) ? 0 : 24))

  test('a long hole is a gap, a short one is ignored', () => {
    expect(coverageGaps(covered(200, [[10, 50], [120, 125]]))).toEqual([{ from: 10, to: 50 }])
  })

  test('a short hole close to a gap extends it', () => {
    expect(coverageGaps(covered(200, [[10, 50], [60, 65]]))).toEqual([{ from: 10, to: 65 }])
  })

  test('a hole reaching the last day is closed there', () => {
    expect(coverageGaps(covered(200, [[150, 200]]))).toEqual([{ from: 150, to: 199 }])
  })

  test('full coverage, no gap', () => {
    expect(coverageGaps(covered(50, []))).toEqual([])
  })
})

test('journeyRange converts ISO dates into inclusive day indices', () => {
  const journey: Journey = { from: '2022-01-05', to: '2022-01-08', days: 4, places: ['Ville A'], km: 300, bbox: [0, 0, 1, 1] }
  expect(journeyRange(journey, FIRST_MINUTE)).toEqual({ from: 2, to: 5 })
})

describe('replayClock', () => {
  test('starts ten minutes before the first trip of the day', () => {
    expect(replayClock([makeTrip({ startSec: 9 * 3600 }), makeTrip({ startSec: 8 * 3600 })])).toBe(8 * 3600 - 600)
  })

  test('never goes before midnight', () => {
    expect(replayClock([makeTrip({ startSec: 60 })])).toBe(0)
  })

  test('no trip, no start time', () => {
    expect(replayClock([])).toBeNull()
  })
})
