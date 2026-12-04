import { describe, expect, test } from 'vitest'
import { makeTrip } from '../data/fixtures.test-utils'
import { cometsAt, fullPath } from './comets'
import type { RGB } from './palette'

const byArtist = (trip: { artist: Int32Array }, v: number): RGB => (trip.artist[v] < 0 ? [10, 10, 10] : [200, 0, 0])
const START = 8 * 3600
const DAY = 86_400

describe('cometsAt', () => {
  test('nothing before departure', () => {
    expect(cometsAt([makeTrip()], START - 1, 600, byArtist)).toEqual([])
  })

  test('head is interpolated at the current time and the tail fades out', () => {
    const [comet] = cometsAt([makeTrip()], START + 900, 600, byArtist)
    expect(comet.head![0]).toBeCloseTo(10.15)
    expect(comet.path.map((p) => p[0])).toEqual([10.05, 10.1, 10.15].map((x) => expect.closeTo(x, 6)))
    const alphas = comet.colors.map((c) => c[3])
    expect(alphas[0]).toBe(0)
    expect(alphas[alphas.length - 1]).toBe(255)
    expect(comet.headColor).toEqual([200, 0, 0])
  })

  test('after arrival the trail drains without a head, then disappears', () => {
    const [draining] = cometsAt([makeTrip()], START + 1500, 600, byArtist)
    expect(draining.head).toBeNull()
    expect(cometsAt([makeTrip()], START + 1801, 600, byArtist)).toEqual([])
  })

  test('trips crossing midnight are visible right after 00:00', () => {
    const late = makeTrip({ startSec: DAY - 300 })
    const [comet] = cometsAt([late], 300, 600, byArtist)
    expect(comet.head![0]).toBeCloseTo(10.1)
  })

  test('a trip with a single vertex draws nothing', () => {
    const point = makeTrip({ path: Float64Array.from([10, 45]), ts: Int32Array.from([0]), artist: Int32Array.from([0]) })
    expect(cometsAt([point], START + 10, 600, byArtist)).toEqual([])
  })
})

describe('replay wake', () => {
  test('a floor keeps the whole wake visible', () => {
    const [comet] = cometsAt([makeTrip()], START + 900, DAY, byArtist, 120)
    expect(comet.path[0][0]).toBeCloseTo(10.0)
    expect(Math.min(...comet.colors.map((c) => c[3]))).toBeGreaterThanOrEqual(120)
  })

  test('with a full-day wake, a trip that has not started yet stays hidden', () => {
    expect(cometsAt([makeTrip()], START - 60, DAY, byArtist, 120)).toEqual([])
  })
})

test('fullPath unflattens coordinates', () => {
  expect(fullPath(makeTrip())).toEqual([
    [10.0, 45.0],
    [10.1, 45.0],
    [10.2, 45.0],
  ])
})
