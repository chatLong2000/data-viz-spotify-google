/** Validation minimale et décodage des fichiers JSON en structures typées. */

import type { Dataset, MetaFile, Place, Plays, PlaysFile, Trip, TripFile } from './types'
import { MINUTES_PER_DAY, dayIndex, isoDayToMinute } from './time'

const PLAY_COLUMNS = ['t', 'd', 'a', 'k', 's', 'p', 'm', 'r'] as const

export class DataError extends Error {}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new DataError(message)
}

export function validateMeta(meta: MetaFile): void {
  assert(meta && typeof meta.firstDay === 'string', 'meta.json : firstDay manquant')
  assert(Array.isArray(meta.artists) && Array.isArray(meta.modes), 'meta.json : listes artistes/modes manquantes')
  assert(Array.isArray(meta.coverage) && Array.isArray(meta.journeys), 'meta.json : couverture/voyages manquants')
}

export function decodePlays(file: PlaysFile, firstDayMinute: number): Plays {
  assert(typeof file?.t0 === 'number', 'plays.json : t0 manquant')
  const length = file.t.length
  for (const column of PLAY_COLUMNS) {
    assert(Array.isArray(file[column]) && file[column].length === length, `plays.json : colonne ${column} incohérente`)
  }
  const minute = new Float64Array(length)
  const day = new Int32Array(length)
  let cursor = file.t0
  for (let i = 0; i < length; i++) {
    // i = 0 : delta nul par construction ; ensuite les écoutes doivent rester triées (recherche dichotomique)
    assert(file.t[i] >= 0, `plays.json : écoutes non triées (delta négatif à l'indice ${i})`)
    cursor += file.t[i]
    minute[i] = cursor
    day[i] = dayIndex(cursor, firstDayMinute)
  }
  return {
    length,
    minute,
    day,
    seconds: Float32Array.from(file.d),
    artist: Int32Array.from(file.a),
    track: Int32Array.from(file.k),
    skipped: Uint8Array.from(file.s),
    place: Int32Array.from(file.p),
    mode: Int32Array.from(file.m),
    trip: Int32Array.from(file.r),
  }
}

export function decodeTrips(files: TripFile[], firstDayMinute: number): Trip[] {
  assert(Array.isArray(files), 'trips.json : tableau attendu')
  return files.map((trip, id) => {
    assert(trip.path.length === trip.ts.length * 2 && trip.a.length === trip.ts.length, `trips.json : trajet ${id} incohérent`)
    const minuteOfDay = ((trip.t0 % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY
    return {
      id,
      mode: trip.mode,
      day: dayIndex(trip.t0, firstDayMinute),
      startSec: minuteOfDay * 60,
      dur: trip.dur,
      km: trip.km,
      path: Float64Array.from(trip.path),
      ts: Int32Array.from(trip.ts),
      artist: Int32Array.from(trip.a),
    }
  })
}

export function dailyHours(plays: Plays, dayCount: number): Float32Array {
  const hours = new Float32Array(dayCount)
  for (let i = 0; i < plays.length; i++) {
    const d = plays.day[i]
    if (d >= 0 && d < dayCount) hours[d] += plays.seconds[i] / 3600
  }
  return hours
}

export function buildDataset(meta: MetaFile, playsFile: PlaysFile, places: Place[], tripFiles: TripFile[]): Dataset {
  validateMeta(meta)
  assert(Array.isArray(places), 'places.json : tableau attendu')
  const firstDayMinute = isoDayToMinute(meta.firstDay)
  const dayCount = dayIndex(isoDayToMinute(meta.lastDay), firstDayMinute) + 1
  const plays = decodePlays(playsFile, firstDayMinute)
  return {
    meta,
    firstDayMinute,
    dayCount,
    plays,
    places,
    trips: decodeTrips(tripFiles, firstDayMinute),
    dailyHours: dailyHours(plays, dayCount),
  }
}

export async function loadDataset(base = `${import.meta.env.BASE_URL}data`): Promise<Dataset> {
  const fetchJson = async <T>(name: string): Promise<T> => {
    const response = await fetch(`${base}/${name}`)
    if (!response.ok) throw new DataError(`Impossible de charger ${name} (HTTP ${response.status}). Lancez scripts/build_data.py.`)
    return (await response.json()) as T
  }
  const [meta, plays, places, trips] = await Promise.all([
    fetchJson<MetaFile>('meta.json'),
    fetchJson<PlaysFile>('plays.json'),
    fetchJson<Place[]>('places.json'),
    fetchJson<TripFile[]>('trips.json'),
  ])
  return buildDataset(meta, plays, places, trips)
}
