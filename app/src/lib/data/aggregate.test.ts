import { describe, expect, test } from 'vitest'
import {
  STILL,
  artistTotals,
  circularMeanHour,
  clockMatrix,
  contextStats,
  filterIndices,
  kpis,
  lgamma,
  placeStats,
  playAt,
  rarefiedRichness,
  topArtistAtHour,
  topArtists,
  tripsInRange,
  type Filter,
} from './aggregate'
import { makePlays, makeTrip } from './fixtures.test-utils'

const ALL: Filter = { range: { from: 0, to: 6 }, place: null, context: null }

const plays = makePlays([
  { day: 0, hour: 8, artist: 0, place: 1, seconds: 200 },
  { day: 0, hour: 9, artist: 1, mode: 2, seconds: 100, skipped: true },
  { day: 1, hour: 23, artist: 1, place: 1, seconds: 300 },
  { day: 3, hour: 12, artist: 2, seconds: 400 },
  { day: 5, hour: 1, artist: 0, place: 4, seconds: 50 },
])

describe('filterIndices', () => {
  test('restricts to an inclusive day range using binary search', () => {
    expect(Array.from(filterIndices(plays, { ...ALL, range: { from: 1, to: 3 } }))).toEqual([2, 3])
  })

  test('filters by place and by context', () => {
    expect(Array.from(filterIndices(plays, { ...ALL, place: 1 }))).toEqual([0, 2])
    expect(Array.from(filterIndices(plays, { ...ALL, context: 2 }))).toEqual([1])
    expect(Array.from(filterIndices(plays, { ...ALL, context: STILL }))).toEqual([0, 2, 4])
  })

  test('ignores its own facet so a view keeps showing alternatives', () => {
    const filter = { ...ALL, place: 1, context: STILL }
    expect(Array.from(filterIndices(plays, filter, 'place'))).toEqual([0, 2, 4])
  })
})

describe('totals and kpis', () => {
  const idx = filterIndices(plays, ALL)

  test('artist totals and ranking by listening time', () => {
    const totals = artistTotals(plays, idx, 3)
    expect(Array.from(totals)).toEqual([250, 400, 400])
    expect(topArtists(totals, 2)).toEqual([{ artist: 1, seconds: 400 }, { artist: 2, seconds: 400 }])
  })

  test('kpis compute motion share over located listening only', () => {
    const k = kpis(plays, idx)
    expect(k.hours).toBeCloseTo(1050 / 3600)
    expect(k.artists).toBe(3)
    expect(k.skipRate).toBeCloseTo(0.2)
    expect(k.motionShare).toBeCloseTo(100 / 650)
  })

  test('kpis of an empty selection are zero', () => {
    expect(kpis(plays, new Uint32Array())).toEqual({ hours: 0, plays: 0, artists: 0, skipRate: 0, motionShare: 0 })
  })
})

describe('clockMatrix', () => {
  test('bins by weekday and hour, and motion share per hour', () => {
    const { listen, motionShare } = clockMatrix(plays, filterIndices(plays, ALL))
    expect(listen[0 * 24 + 8]).toBe(200) // lundi 8 h
    expect(listen[1 * 24 + 23]).toBe(300) // mardi 23 h
    expect(motionShare[9]).toBe(1)
    expect(motionShare[8]).toBe(0)
    expect(Number.isNaN(motionShare[12])).toBe(true)
  })
})

describe('circularMeanHour', () => {
  test('averages across midnight correctly', () => {
    const angle = (h: number) => (h / 24) * 2 * Math.PI
    const hour = circularMeanHour(Math.sin(angle(23)) + Math.sin(angle(1)), Math.cos(angle(23)) + Math.cos(angle(1)))
    expect(Math.min(hour, 24 - hour)).toBeCloseTo(0, 5)
  })

  test('averages ordinary hours', () => {
    const angle = (h: number) => (h / 24) * 2 * Math.PI
    expect(circularMeanHour(Math.sin(angle(10)) + Math.sin(angle(14)), Math.cos(angle(10)) + Math.cos(angle(14)))).toBeCloseTo(12, 5)
  })
})

describe('placeStats', () => {
  test('aggregates per place with top artists', () => {
    const stats = placeStats(plays, filterIndices(plays, ALL))
    const home = stats.get(1)!
    expect(home.seconds).toBe(500)
    expect(home.plays).toBe(2)
    expect(home.top[0]).toEqual({ artist: 1, seconds: 300 })
    expect(stats.has(-1)).toBe(false)
  })
})

describe('rarefaction', () => {
  test('lgamma matches log factorials', () => {
    expect(lgamma(5)).toBeCloseTo(Math.log(24), 10)
    expect(lgamma(0.5)).toBeCloseTo(Math.log(Math.sqrt(Math.PI)), 10)
  })

  test('expected richness is bounded and independent of sample size bias', () => {
    expect(rarefiedRichness([10, 10], 1)).toBeCloseTo(1)
    expect(rarefiedRichness([10, 10], 20)).toBe(2)
    expect(rarefiedRichness([1, 1, 1, 1], 2)).toBeCloseTo(2)
    expect(rarefiedRichness([], 5)).toBe(0)
    // un groupe 10× plus grand avec la même distribution garde (presque) la même richesse raréfiée
    const small = rarefiedRichness([5, 5, 5, 5], 4)
    const large = rarefiedRichness([50, 50, 50, 50], 4)
    expect(Math.abs(small - large)).toBeLessThan(0.15)
  })
})

describe('contextStats', () => {
  test('groups still vs modes and drops small groups', () => {
    const stats = contextStats(plays, filterIndices(plays, ALL), 1)
    const still = stats.find((s) => s.context === STILL)!
    expect(still.plays).toBe(3)
    expect(still.medianSeconds).toBe(200)
    expect(stats.find((s) => s.context === 2)!.skipRate).toBe(1)
    expect(contextStats(plays, filterIndices(plays, ALL), 30)).toEqual([])
  })
})

describe('tripsInRange', () => {
  const trips = [makeTrip({ id: 0, day: 0, mode: 0 }), makeTrip({ id: 1, day: 4, mode: 1 })]

  test('filters by days and mode, and hides trips for still/place filters', () => {
    expect(tripsInRange(trips, { ...ALL, range: { from: 3, to: 6 } }).map((t) => t.id)).toEqual([1])
    expect(tripsInRange(trips, { ...ALL, context: 0 }).map((t) => t.id)).toEqual([0])
    expect(tripsInRange(trips, { ...ALL, context: STILL })).toEqual([])
    expect(tripsInRange(trips, { ...ALL, place: 3 })).toEqual([])
  })
})

describe('now playing', () => {
  const idx = filterIndices(plays, ALL)

  test('playAt finds the track playing at a given second of a day', () => {
    expect(playAt(plays, idx, 0, 8 * 3600 + 100)).toBe(0)
    expect(playAt(plays, idx, 0, 10 * 3600)).toBe(-1)
  })

  test('topArtistAtHour ranks artists in that hour', () => {
    expect(topArtistAtHour(plays, idx, 23.5 * 3600)).toEqual({ artist: 1, seconds: 300 })
    expect(topArtistAtHour(plays, idx, 15 * 3600)).toBeNull()
  })
})
