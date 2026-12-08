/** Jeu de données inventé pour les tests de bout en bout : artistes, lieux et trajets fictifs. */

import type { MetaFile, Place, PlaysFile, TripFile } from '../src/lib/data/types.ts'

const FIRST_DAY = '2022-01-03' // un lundi
const LAST_DAY = '2022-03-27'
const DAY_COUNT = 84
const FIRST_MINUTE = Date.parse(`${FIRST_DAY}T00:00:00Z`) / 60_000
const MINUTES_PER_DAY = 1440
const PLAY_SECONDS = 180

export const ARTISTS = ['Artiste A', 'Artiste B', 'Artiste C', 'Artiste D', 'Artiste E', 'Artiste F']
const MODES = ['walk', 'bike', 'car', 'bus', 'train']
const CAR = MODES.indexOf('car')
const TRAIN = MODES.indexOf('train')

/** voyage du 14 au 18 février (jours 42 à 46) */
const JOURNEY_DAYS = { from: 42, to: 46 }
export const JOURNEY_NAME = /^Ville A · Ville B/
export const MATCH_RATE = 0.92

const HOME = 0
const WORK = 1
const AWAY = 2

const PLACES: Place[] = [
  { id: HOME, lat: 45.0, lng: 10.0, kind: 'home', label: 'Domicile', hours: 120, visits: 84 },
  { id: WORK, lat: 45.02, lng: 10.06, kind: 'work', label: 'Travail', hours: 40, visits: 60 },
  { id: AWAY, lat: 45.3, lng: 10.45, kind: 'place', label: '', hours: 8, visits: 5 },
]

interface PlaySpec {
  day: number
  hour: number
  artist: number
  place?: number
  mode?: number
  trip?: number
  skipped?: boolean
}

function daySpecs(day: number): PlaySpec[] {
  const away = day >= JOURNEY_DAYS.from && day <= JOURNEY_DAYS.to
  const specs: PlaySpec[] = [
    { day, hour: 8, artist: day % ARTISTS.length, mode: CAR, trip: day },
    { day, hour: 12, artist: (day + 1) % ARTISTS.length, place: away ? AWAY : WORK, skipped: day % 3 === 0 },
    { day, hour: 21, artist: (day + 2) % ARTISTS.length, place: away ? AWAY : HOME },
    // un artiste nettement en tête, pour un classement stable
    { day, hour: 22, artist: 0, place: away ? AWAY : HOME },
  ]
  if (day % 2 === 0) specs.push({ day, hour: 18, artist: (day + 3) % ARTISTS.length, mode: TRAIN })
  return specs
}

function playsFile(): PlaysFile {
  const specs = Array.from({ length: DAY_COUNT }, (_, day) => daySpecs(day))
    .flat()
    .sort((a, b) => a.day * 24 + a.hour - (b.day * 24 + b.hour))
  const minutes = specs.map((s) => FIRST_MINUTE + s.day * MINUTES_PER_DAY + s.hour * 60)
  return {
    t0: minutes[0],
    t: minutes.map((m, i) => (i === 0 ? 0 : m - minutes[i - 1])),
    d: specs.map(() => PLAY_SECONDS),
    a: specs.map((s) => s.artist),
    k: specs.map((s) => s.artist),
    s: specs.map((s) => (s.skipped ? 1 : 0)),
    p: specs.map((s) => s.place ?? -1),
    m: specs.map((s) => s.mode ?? -1),
    r: specs.map((s) => s.trip ?? -1),
  }
}

/** Un trajet en voiture chaque matin, du domicile au travail. */
function tripsFile(): TripFile[] {
  return Array.from({ length: DAY_COUNT }, (_, day) => ({
    mode: CAR,
    t0: FIRST_MINUTE + day * MINUTES_PER_DAY + 8 * 60,
    dur: 1200,
    km: 6,
    path: [10.0, 45.0, 10.03, 45.01, 10.06, 45.02],
    ts: [0, 600, 1200],
    a: [-1, day % ARTISTS.length, day % ARTISTS.length],
  }))
}

function metaFile(): MetaFile {
  return {
    firstDay: FIRST_DAY,
    lastDay: LAST_DAY,
    modes: MODES,
    artists: ARTISTS,
    tracks: ARTISTS.map((_, i) => [`Morceau ${i + 1}`, i]),
    coverage: Array.from({ length: DAY_COUNT }, () => 20),
    journeys: [
      { from: '2022-02-14', to: '2022-02-18', days: 5, places: ['Ville A', 'Ville B'], km: 420, bbox: [10.3, 45.2, 10.6, 45.4] },
    ],
    matchRate: MATCH_RATE,
  }
}

/** Contenu des quatre fichiers que l'app charge depuis data/. */
export const DATASET_FILES: Record<string, unknown> = {
  'meta.json': metaFile(),
  'plays.json': playsFile(),
  'places.json': PLACES,
  'trips.json': tripsFile(),
}
