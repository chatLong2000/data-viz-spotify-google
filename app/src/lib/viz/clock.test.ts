import { describe, expect, test } from 'vitest'
import { motionDomain, peakCell, secondsAt, stepClock, turnOf } from './clock'

describe('turnOf', () => {
  test('midnight at the top, clockwise', () => {
    expect(turnOf(0, -1)).toBeCloseTo(0)
    expect(turnOf(1, 0)).toBeCloseTo(0.25)
    expect(turnOf(0, 1)).toBeCloseTo(0.5)
    expect(turnOf(-1, 0)).toBeCloseTo(0.75)
  })

  test('secondsAt converts the angle into seconds of the day', () => {
    expect(secondsAt(1, 0)).toBeCloseTo(6 * 3600)
  })
})

describe('stepClock', () => {
  test('wraps forward and backward around midnight', () => {
    expect(stepClock(86_000, 900)).toBe(500)
    expect(stepClock(100, -900)).toBe(85_600)
    expect(stepClock(3600, 900)).toBe(4500)
  })
})

describe('motionDomain', () => {
  test('rounds the largest observed share up to the next 10 %', () => {
    expect(motionDomain(Float64Array.from([Number.NaN, 0.23, 0.05]))).toBeCloseTo(0.3)
  })

  test('never goes below 10 %, even without data', () => {
    expect(motionDomain(Float64Array.from([Number.NaN, Number.NaN]))).toBe(0.1)
    expect(motionDomain(Float64Array.from([0.02]))).toBe(0.1)
  })
})

describe('peakCell', () => {
  test('finds the busiest weekday and hour', () => {
    const listen = new Float64Array(7 * 24)
    listen[5 * 24 + 22] = 500
    listen[0] = 100
    expect(peakCell(listen)).toEqual({ weekday: 5, hour: 22 })
  })

  test('an empty clock points to Monday midnight', () => {
    expect(peakCell(new Float64Array(7 * 24))).toEqual({ weekday: 0, hour: 0 })
  })
})
