/** Fabriques synthétiques partagées par les tests (aucune donnée réelle). */

import type { MetaFile, PlaysFile, Trip } from './types'
import { decodePlays } from './decode'
import { isoDayToMinute } from './time'

export const FIRST_DAY = '2022-01-03' // un lundi
export const FIRST_MINUTE = isoDayToMinute(FIRST_DAY)

export interface PlaySpec {
  day: number
  hour: number
  seconds?: number
  artist?: number
  skipped?: boolean
  place?: number
  mode?: number
  trip?: number
}

export function playsFile(specs: PlaySpec[]): PlaysFile {
  const sorted = [...specs].sort((a, b) => a.day * 24 + a.hour - (b.day * 24 + b.hour))
  const minutes = sorted.map((s) => FIRST_MINUTE + s.day * 1440 + s.hour * 60)
  const t0 = minutes[0] ?? 0
  return {
    t0,
    t: minutes.map((m, i) => m - (i === 0 ? t0 : minutes[i - 1])),
    d: sorted.map((s) => s.seconds ?? 180),
    a: sorted.map((s) => s.artist ?? 0),
    k: sorted.map(() => 0),
    s: sorted.map((s) => (s.skipped ? 1 : 0)),
    p: sorted.map((s) => s.place ?? -1),
    m: sorted.map((s) => s.mode ?? -1),
    r: sorted.map((s) => s.trip ?? -1),
  }
}

export function makePlays(specs: PlaySpec[]) {
  return decodePlays(playsFile(specs), FIRST_MINUTE)
}

export function makeMeta(overrides: Partial<MetaFile> = {}): MetaFile {
  return {
    firstDay: FIRST_DAY,
    lastDay: '2022-01-09',
    modes: ['walk', 'bike', 'car'],
    artists: ['A', 'B', 'C'],
    tracks: [['t', 0]],
    coverage: [24, 24, 24, 24, 24, 24, 24],
    journeys: [],
    matchRate: 1,
    ...overrides,
  }
}

/** Trajet rectiligne est → ouest : 3 sommets à 0, 600, 1200 s. */
export function makeTrip(overrides: Partial<Trip> = {}): Trip {
  return {
    id: 0,
    mode: 0,
    day: 0,
    startSec: 8 * 3600,
    dur: 1200,
    km: 3,
    path: Float64Array.from([10.0, 45.0, 10.1, 45.0, 10.2, 45.0]),
    ts: Int32Array.from([0, 600, 1200]),
    artist: Int32Array.from([-1, 2, 2]),
    ...overrides,
  }
}
