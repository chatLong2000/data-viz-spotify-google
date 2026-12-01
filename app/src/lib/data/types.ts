/** Schémas des fichiers produits par scripts/build_data.py, et formes décodées. */

export interface Journey {
  from: string
  to: string
  days: number
  places: string[]
  km: number
  bbox: [number, number, number, number]
}

export interface MetaFile {
  firstDay: string
  lastDay: string
  modes: string[]
  artists: string[]
  tracks: [string, number][]
  coverage: number[]
  journeys: Journey[]
  matchRate: number
}

export interface PlaysFile {
  t0: number
  t: number[]
  d: number[]
  a: number[]
  k: number[]
  s: number[]
  p: number[]
  m: number[]
  r: number[]
}

export interface Place {
  id: number
  lat: number
  lng: number
  kind: 'home' | 'work' | 'place'
  label: string
  hours: number
  visits: number
}

export interface TripFile {
  mode: number
  t0: number
  dur: number
  km: number
  path: number[]
  ts: number[]
  a: number[]
}

/** Écoutes en colonnes typées, triées par minute locale. */
export interface Plays {
  length: number
  minute: Float64Array
  day: Int32Array
  seconds: Float32Array
  artist: Int32Array
  track: Int32Array
  skipped: Uint8Array
  place: Int32Array
  mode: Int32Array
  trip: Int32Array
}

export interface Trip {
  id: number
  mode: number
  day: number
  /** secondes depuis minuit local au départ */
  startSec: number
  dur: number
  km: number
  /** lng, lat aplatis */
  path: Float64Array
  /** secondes depuis le départ, par sommet */
  ts: Int32Array
  /** artiste par sommet (-1 = silence) */
  artist: Int32Array
}

export interface Dataset {
  meta: MetaFile
  firstDayMinute: number
  dayCount: number
  plays: Plays
  places: Place[]
  trips: Trip[]
  /** heures écoutées par jour (toute la période) */
  dailyHours: Float32Array
}

export interface Range {
  /** indices de jours inclusifs */
  from: number
  to: number
}
