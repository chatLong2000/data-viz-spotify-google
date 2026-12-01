import { describe, expect, test, vi } from 'vitest'
import { DataError, buildDataset, decodePlays, decodeTrips, loadDataset } from './decode'
import { FIRST_MINUTE, makeMeta, playsFile } from './fixtures.test-utils'

describe('decodePlays', () => {
  test('reconstructs absolute minutes and day indices from deltas', () => {
    const plays = decodePlays(playsFile([{ day: 0, hour: 8 }, { day: 2, hour: 23 }]), FIRST_MINUTE)

    expect(plays.length).toBe(2)
    expect(plays.minute[1] - FIRST_MINUTE).toBe(2 * 1440 + 23 * 60)
    expect(Array.from(plays.day)).toEqual([0, 2])
  })

  test('rejects negative time deltas (the binary search relies on sorted plays)', () => {
    const unsorted = { ...playsFile([{ day: 0, hour: 8 }, { day: 1, hour: 8 }]), t: [0, -5] }

    expect(() => decodePlays(unsorted, FIRST_MINUTE)).toThrow(DataError)
  })

  test('rejects inconsistent column lengths', () => {
    const broken = { ...playsFile([{ day: 0, hour: 8 }]), a: [] }

    expect(() => decodePlays(broken, FIRST_MINUTE)).toThrow(DataError)
  })
})

describe('decodeTrips', () => {
  test('computes local day and start second from t0', () => {
    const [trip] = decodeTrips([{ mode: 1, t0: FIRST_MINUTE + 1440 + 7 * 60 + 30, dur: 60, km: 1, path: [10, 45, 10.1, 45], ts: [0, 60], a: [-1, 3] }], FIRST_MINUTE)

    expect(trip.day).toBe(1)
    expect(trip.startSec).toBe(7.5 * 3600)
    expect(Array.from(trip.artist)).toEqual([-1, 3])
  })

  test('rejects a path whose length does not match timestamps', () => {
    expect(() => decodeTrips([{ mode: 0, t0: FIRST_MINUTE, dur: 1, km: 0, path: [7, 47], ts: [0, 1], a: [0, 0] }], FIRST_MINUTE)).toThrow(DataError)
  })
})

describe('buildDataset', () => {
  test('derives day count and daily listening hours', () => {
    const ds = buildDataset(makeMeta(), playsFile([{ day: 0, hour: 8, seconds: 3600 }, { day: 6, hour: 9, seconds: 1800 }]), [], [])

    expect(ds.dayCount).toBe(7)
    expect(ds.dailyHours[0]).toBeCloseTo(1)
    expect(ds.dailyHours[6]).toBeCloseTo(0.5)
  })

  test('fails fast on malformed meta', () => {
    expect(() => buildDataset({} as never, playsFile([]), [], [])).toThrow(DataError)
  })
})

describe('loadDataset', () => {
  test('fetches the four files and builds the dataset', async () => {
    const files: Record<string, unknown> = {
      'meta.json': makeMeta(),
      'plays.json': playsFile([{ day: 0, hour: 8 }]),
      'places.json': [],
      'trips.json': [],
    }
    vi.stubGlobal('fetch', vi.fn(async (url: string) => ({ ok: true, status: 200, json: async () => files[url.split('/').pop()!] })))
    const ds = await loadDataset('/data')
    expect(ds.plays.length).toBe(1)
    vi.unstubAllGlobals()
  })

  test('reports a helpful error when a file is missing', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 404, json: async () => ({}) })))
    await expect(loadDataset('/data')).rejects.toThrow(DataError)
    vi.unstubAllGlobals()
  })
})
