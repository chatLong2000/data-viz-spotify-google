import { describe, expect, test } from 'vitest'
import {
  dayIndex,
  dayToDate,
  formatClock,
  formatDay,
  formatDuration,
  formatMonthYear,
  hourOfMinute,
  isoDayToMinute,
  weekdayOfMinute,
} from './time'

describe('time helpers', () => {
  const monday = isoDayToMinute('2022-01-03')

  test('day arithmetic and calendar fields', () => {
    expect(dayIndex(monday + 1439, monday)).toBe(0)
    expect(dayIndex(monday + 1440, monday)).toBe(1)
    expect(weekdayOfMinute(monday)).toBe(0)
    expect(weekdayOfMinute(monday + 6 * 1440)).toBe(6)
    expect(hourOfMinute(monday + 23 * 60 + 59)).toBe(23)
    expect(formatDay(dayToDate(2, monday))).toBe('5 janv. 2022')
    expect(formatMonthYear(dayToDate(0, monday))).toBe('janv. 2022')
  })

  test('formatting of clock and durations', () => {
    expect(formatClock(7.5 * 3600)).toBe('07:30')
    expect(formatClock(-60)).toBe('23:59')
    expect(formatDuration(0.25)).toBe('15 min')
    expect(formatDuration(2.5)).toBe('2,5 h')
    expect(formatDuration(1234)).toMatch(/^1.234 h$/)
  })

  test('rejects invalid ISO dates', () => {
    expect(() => isoDayToMinute('pas une date')).toThrow()
  })
})
