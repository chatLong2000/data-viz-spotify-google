import { describe, expect, test } from 'vitest'
import { STILL } from './data/aggregate'
import { FIRST_MINUTE, makePlays } from './data/fixtures.test-utils'
import type { Place } from './data/types'
import { contextLabel, describeNow, filterChips, formatDays, formatInt, formatSeconds, percent, periodLabel, placeHoverLines, placeLabel } from './labels'

describe('category labels', () => {
  test('contexts fall back to the raw mode, then to a dash', () => {
    expect(contextLabel(STILL, ['car'])).toBe("À l'arrêt")
    expect(contextLabel(0, ['metro'])).toBe('Métro / tram')
    expect(contextLabel(0, ['spaceship'])).toBe('spaceship')
    expect(contextLabel(5, [])).toBe('—')
  })

  test('unnamed places get a number', () => {
    expect(placeLabel('', 4)).toBe('Lieu nº 5')
    expect(placeLabel('Domicile', 0)).toBe('Domicile')
  })
})

describe('number formatting', () => {
  test('percentages, seconds and integers in French', () => {
    expect(percent(0.276)).toBe('28 %')
    expect(formatSeconds(42)).toBe('42 s')
    expect(formatSeconds(92)).toBe('1 min 32')
    expect(formatInt(1234.4)).toMatch(/^1.234$/)
  })

  test('days agree in number', () => {
    expect(formatDays(1)).toBe('1 jour')
    expect(formatDays(4)).toBe('4 jours')
  })
})

describe('periodLabel', () => {
  const full = { from: 0, to: 400 }

  test('full period shows months only', () => {
    expect(periodLabel(full, full, FIRST_MINUTE)).toBe('janv. 2022 – févr. 2023')
  })

  test('a sub-range shows both days and its length', () => {
    expect(periodLabel({ from: 2, to: 8 }, full, FIRST_MINUTE)).toBe('5 janv. 2022 → 11 janv. 2022 (7 j)')
  })

  test('a single day is a replay', () => {
    expect(periodLabel({ from: 2, to: 2 }, full, FIRST_MINUTE)).toBe('replay du 5 janv. 2022')
  })
})

describe('placeHoverLines', () => {
  test('totals, mean hour, skips, then the top artists', () => {
    const stat = { seconds: 7200, plays: 40, skips: 10, meanHour: 21.5, top: [{ artist: 1, seconds: 1800 }] }
    expect(placeHoverLines(stat, ['A', 'B'])).toEqual([
      '2,0 h écoutées · 40 écoutes',
      'heure moyenne 21:30 · 25 % passés',
      '1. B · 30 min',
    ])
  })
})

describe('describeNow', () => {
  const plays = makePlays([{ day: 0, hour: 8, artist: 1 }])
  const meta = { artists: ['A', 'B'], tracks: [['Titre', 1]] as [string, number][] }

  test('in replay, the track playing now, or silence', () => {
    expect(describeNow(true, 0, null, plays, meta)).toEqual({ kind: 'track', track: 'Titre', artist: 'B' })
    expect(describeNow(true, -1, 0, plays, meta)).toEqual({ kind: 'silence' })
  })

  test('on a typical day, the most played artist at this hour', () => {
    expect(describeNow(false, -1, 0, plays, meta)).toEqual({ kind: 'hour', artist: 'A' })
    expect(describeNow(false, -1, null, plays, meta)).toEqual({ kind: 'none' })
  })
})

describe('filterChips', () => {
  const places: Place[] = [
    { id: 0, lat: 0, lng: 0, kind: 'home', label: 'Domicile', hours: 1, visits: 1 },
    { id: 1, lat: 0, lng: 0, kind: 'place', label: '', hours: 1, visits: 1 },
  ]
  const modes = ['walk', 'bike']

  test('no filter, no chip', () => {
    expect(filterChips({ place: null, context: null, isFullRange: true }, places, modes)).toEqual([])
  })

  test('one chip per active facet, in a stable order', () => {
    expect(filterChips({ place: 1, context: STILL, isFullRange: false }, places, modes)).toEqual([
      { facet: 'place', label: 'Lieu nº 2' },
      { facet: 'context', label: "À l'arrêt" },
      { facet: 'range', label: 'période' },
    ])
  })

  test('a place missing from the list still gets a label', () => {
    expect(filterChips({ place: 9, context: 1, isFullRange: true }, places, modes)).toEqual([
      { facet: 'place', label: 'Lieu nº 10' },
      { facet: 'context', label: 'Vélo' },
    ])
  })
})
