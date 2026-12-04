import { describe, expect, test } from 'vitest'
import {
  OTHER_COLOR,
  SILENCE_COLOR,
  SLOT_COLORS,
  artistColor,
  cachedRgb,
  dayness,
  hexToRgb,
  listenColor,
  motionColor,
  nightDayColor,
  nightDayRgb,
  parseRgb,
  pickedOutside,
  togglePicked,
} from './palette'

describe('artist colours', () => {
  test('picked artists keep their slot, others are neutral, silence is dim', () => {
    const picked = [5, null, 9]
    expect(artistColor(5, picked)).toBe(SLOT_COLORS[0])
    expect(artistColor(9, picked)).toBe(SLOT_COLORS[2])
    expect(artistColor(1, picked)).toBe(OTHER_COLOR)
    expect(artistColor(-1, picked)).toBe(SILENCE_COLOR)
  })

  test('toggling never repaints survivors and fills the first free slot', () => {
    const removed = togglePicked([5, 7, 9], 7)
    expect(removed).toEqual([5, null, 9])
    expect(togglePicked(removed, 2)).toEqual([5, 2, 9])
    expect(togglePicked([5, 7, 9], 2)).toEqual([5, 7, 9])
  })

  test('pickedOutside lists followed artists missing from the ranking, with their slot', () => {
    expect(pickedOutside([5, null, 9], [{ artist: 5 }])).toEqual([{ artist: 9, slot: 2 }])
    expect(pickedOutside([null, null, null], [])).toEqual([])
  })

  test('toggle returns a new array and leaves the original untouched', () => {
    const original = [1, 2, null]
    const next = togglePicked(original, 3)
    expect(next).not.toBe(original)
    expect(original).toEqual([1, 2, null])
  })
})

describe('night/day diverging scale', () => {
  test('poles at midnight and noon, neutral at 6 h', () => {
    expect(dayness(0)).toBeCloseTo(-1)
    expect(dayness(12)).toBeCloseTo(1)
    expect(dayness(6)).toBeCloseTo(0)
    expect(nightDayColor(0)).not.toBe(nightDayColor(12))
  })
})

describe('sequential ramps', () => {
  test('clamp out-of-range values', () => {
    expect(listenColor(-1)).toBe(listenColor(0))
    expect(motionColor(2)).toBe(motionColor(1))
  })
})

describe('RGB helpers for the map', () => {
  test('cachedRgb returns the same tuple for the same colour', () => {
    expect(cachedRgb('#3987e5')).toEqual([57, 135, 229])
    expect(cachedRgb('#3987e5')).toBe(cachedRgb('#3987e5'))
  })

  test('nightDayRgb works by quarter hour and wraps around the day', () => {
    expect(nightDayRgb(0)).toEqual(parseRgb(nightDayColor(0)))
    expect(nightDayRgb(12 * 3600 + 899)).toEqual(parseRgb(nightDayColor(12)))
    expect(nightDayRgb(86_400 + 3600)).toEqual(nightDayRgb(3600))
    expect(nightDayRgb(-900)).toEqual(nightDayRgb(86_400 - 900))
  })
})

describe('colour parsing', () => {
  test('reads long and short hex, rgb() strings, and falls back to black', () => {
    expect(hexToRgb('#3987e5')).toEqual([57, 135, 229])
    expect(hexToRgb('#fff')).toEqual([255, 255, 255])
    expect(parseRgb('rgb(12, 34.6, 56)')).toEqual([12, 35, 56])
    expect(parseRgb('#000000')).toEqual([0, 0, 0])
    expect(parseRgb('none')).toEqual([0, 0, 0])
  })
})
