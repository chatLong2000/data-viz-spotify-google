import { describe, expect, test } from 'vitest'
import { makeTrip } from '../data/fixtures.test-utils'
import type { Place } from '../data/types'
import { FALLBACK_BOUNDS, homeBounds, padBbox, tripsBounds } from './bounds'

const place = (id: number, lat: number, lng: number): Place => ({ id, lat, lng, kind: 'place', label: '', hours: 1, visits: 1 })

describe('homeBounds', () => {
  test('frames the places around the most visited one and ignores far trips', () => {
    const places = [place(0, 45, 10), place(1, 45.4, 10.6), place(2, 44.8, 9.7), place(3, 41, 2)]
    expect(homeBounds(places)).toEqual([9.7, 44.8, 10.6, 45.4])
  })

  test('falls back to a fixed region without places', () => {
    expect(homeBounds([])).toEqual(FALLBACK_BOUNDS)
  })
})

describe('tripsBounds', () => {
  test('covers every vertex of the given trips', () => {
    const north = makeTrip({ id: 1, path: Float64Array.from([10.5, 45.5, 10.6, 45.6, 10.7, 45.7]) })
    expect(tripsBounds([makeTrip(), north])).toEqual([10.0, 45.0, 10.7, 45.7])
  })

  test('no trip, no bounds', () => {
    expect(tripsBounds([])).toBeNull()
  })
})

test('padBbox widens every side and returns a new box', () => {
  const box: [number, number, number, number] = [1, 2, 3, 4]
  expect(padBbox(box, 0.5)).toEqual([0.5, 1.5, 3.5, 4.5])
  expect(box).toEqual([1, 2, 3, 4])
})
