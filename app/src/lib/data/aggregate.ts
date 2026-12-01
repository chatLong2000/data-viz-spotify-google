/** Agrégats croisés (crossfilter) : fonctions pures sur des indices d'écoutes. */

import type { Plays, Range, Trip } from './types'
import { hourOfMinute, weekdayOfMinute } from './time'

/** Contexte d'écoute : STILL = à l'arrêt (dans un lieu), sinon indice de mode. */
export const STILL = -1

export interface Filter {
  range: Range
  place: number | null
  context: number | null
}

export type FilterFacet = 'place' | 'context'

export interface ArtistTotal {
  artist: number
  seconds: number
}

export interface PlaceStat {
  seconds: number
  plays: number
  skips: number
  meanHour: number
  top: ArtistTotal[]
}

export interface ContextStat {
  context: number
  plays: number
  hours: number
  skipRate: number
  medianSeconds: number
  /** artistes distincts attendus pour RAREFACTION_SAMPLE écoutes (Hurlbert, 1971) */
  diversity: number
}

export interface Kpis {
  hours: number
  plays: number
  artists: number
  skipRate: number
  motionShare: number
}

export const RAREFACTION_SAMPLE = 50
export const MIN_CONTEXT_PLAYS = 30

function lowerBound(values: Int32Array, target: number): number {
  let lo = 0
  let hi = values.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (values[mid] < target) lo = mid + 1
    else hi = mid
  }
  return lo
}

function contextOf(plays: Plays, i: number): number | null {
  if (plays.mode[i] >= 0) return plays.mode[i]
  if (plays.place[i] >= 0) return STILL
  return null
}

/** Indices des écoutes retenues ; `ignore` neutralise une facette (vue qui filtre elle-même). */
export function filterIndices(plays: Plays, filter: Filter, ignore?: FilterFacet): Uint32Array {
  const start = lowerBound(plays.day, filter.range.from)
  const end = lowerBound(plays.day, filter.range.to + 1)
  const usePlace = filter.place !== null && ignore !== 'place'
  const useContext = filter.context !== null && ignore !== 'context'
  const out = new Uint32Array(end - start)
  let n = 0
  for (let i = start; i < end; i++) {
    if (usePlace && plays.place[i] !== filter.place) continue
    if (useContext && contextOf(plays, i) !== filter.context) continue
    out[n++] = i
  }
  return out.subarray(0, n)
}

export function artistTotals(plays: Plays, idx: Uint32Array, artistCount: number): Float64Array {
  const totals = new Float64Array(artistCount)
  for (const i of idx) totals[plays.artist[i]] += plays.seconds[i]
  return totals
}

export function topArtists(totals: Float64Array | Map<number, number>, n: number): ArtistTotal[] {
  const entries: ArtistTotal[] = []
  if (totals instanceof Map) {
    for (const [artist, seconds] of totals) entries.push({ artist, seconds })
  } else {
    totals.forEach((seconds, artist) => {
      if (seconds > 0) entries.push({ artist, seconds })
    })
  }
  return entries.sort((a, b) => b.seconds - a.seconds || a.artist - b.artist).slice(0, n)
}

export function kpis(plays: Plays, idx: Uint32Array): Kpis {
  let seconds = 0
  let skips = 0
  let motion = 0
  let matched = 0
  const artists = new Set<number>()
  for (const i of idx) {
    const s = plays.seconds[i]
    seconds += s
    skips += plays.skipped[i]
    artists.add(plays.artist[i])
    if (plays.mode[i] >= 0) motion += s
    if (plays.mode[i] >= 0 || plays.place[i] >= 0) matched += s
  }
  return {
    hours: seconds / 3600,
    plays: idx.length,
    artists: artists.size,
    skipRate: idx.length ? skips / idx.length : 0,
    motionShare: matched ? motion / matched : 0,
  }
}

export interface ClockData {
  /** secondes écoutées, index = jourSemaine * 24 + heure */
  listen: Float64Array
  /** part du temps d'écoute localisé passée en mouvement, par heure (NaN sans donnée) */
  motionShare: Float64Array
}

export function clockMatrix(plays: Plays, idx: Uint32Array): ClockData {
  const listen = new Float64Array(7 * 24)
  const motion = new Float64Array(24)
  const located = new Float64Array(24)
  for (const i of idx) {
    const minute = plays.minute[i]
    const hour = hourOfMinute(minute)
    const s = plays.seconds[i]
    listen[weekdayOfMinute(minute) * 24 + hour] += s
    if (plays.mode[i] >= 0) motion[hour] += s
    if (plays.mode[i] >= 0 || plays.place[i] >= 0) located[hour] += s
  }
  const motionShare = motion.map((m, h) => (located[h] > 0 ? m / located[h] : Number.NaN))
  return { listen, motionShare }
}

/** Heure moyenne circulaire (0–24) à partir des sommes de sinus/cosinus pondérées. */
export function circularMeanHour(sinSum: number, cosSum: number): number {
  const angle = Math.atan2(sinSum, cosSum)
  return (((angle / (2 * Math.PI)) * 24) + 24) % 24
}

export function placeStats(plays: Plays, idx: Uint32Array, topN = 3): Map<number, PlaceStat> {
  const acc = new Map<number, { seconds: number; plays: number; skips: number; sin: number; cos: number; artists: Map<number, number> }>()
  for (const i of idx) {
    const place = plays.place[i]
    if (place < 0) continue
    let entry = acc.get(place)
    if (!entry) {
      entry = { seconds: 0, plays: 0, skips: 0, sin: 0, cos: 0, artists: new Map() }
      acc.set(place, entry)
    }
    const s = plays.seconds[i]
    const angle = ((plays.minute[i] % 1440) / 1440) * 2 * Math.PI
    entry.seconds += s
    entry.plays += 1
    entry.skips += plays.skipped[i]
    entry.sin += Math.sin(angle) * s
    entry.cos += Math.cos(angle) * s
    entry.artists.set(plays.artist[i], (entry.artists.get(plays.artist[i]) ?? 0) + s)
  }
  const stats = new Map<number, PlaceStat>()
  for (const [place, e] of acc) {
    stats.set(place, {
      seconds: e.seconds,
      plays: e.plays,
      skips: e.skips,
      meanHour: circularMeanHour(e.sin, e.cos),
      top: topArtists(e.artists, topN),
    })
  }
  return stats
}

function logChoose(n: number, k: number): number {
  return lgamma(n + 1) - lgamma(k + 1) - lgamma(n - k + 1)
}

/** ln Γ(x) (approximation de Lanczos, précision ~1e-13). */
export function lgamma(x: number): number {
  const g = 7
  const c = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
    12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
  ]
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lgamma(1 - x)
  const z = x - 1
  let a = c[0]
  const t = z + g + 0.5
  for (let i = 1; i < g + 2; i++) a += c[i] / (z + i)
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(a)
}

/** Richesse raréfiée : nombre attendu d'artistes distincts dans un tirage de `sample` écoutes. */
export function rarefiedRichness(counts: number[], sample: number): number {
  const total = counts.reduce((sum, c) => sum + c, 0)
  if (total === 0) return 0
  if (sample >= total) return counts.filter((c) => c > 0).length
  const denominator = logChoose(total, sample)
  let expected = 0
  for (const count of counts) {
    if (count <= 0) continue
    const remaining = total - count
    const pAbsent = remaining < sample ? 0 : Math.exp(logChoose(remaining, sample) - denominator)
    expected += 1 - pAbsent
  }
  return expected
}

function median(values: number[]): number {
  if (!values.length) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = sorted.length >> 1
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

export function contextStats(plays: Plays, idx: Uint32Array, minPlays = MIN_CONTEXT_PLAYS): ContextStat[] {
  const groups = new Map<number, { seconds: number[]; skips: number; artists: Map<number, number> }>()
  for (const i of idx) {
    const context = contextOf(plays, i)
    if (context === null) continue
    let g = groups.get(context)
    if (!g) {
      g = { seconds: [], skips: 0, artists: new Map() }
      groups.set(context, g)
    }
    g.seconds.push(plays.seconds[i])
    g.skips += plays.skipped[i]
    g.artists.set(plays.artist[i], (g.artists.get(plays.artist[i]) ?? 0) + 1)
  }
  const stats: ContextStat[] = []
  for (const [context, g] of groups) {
    if (g.seconds.length < minPlays) continue
    stats.push({
      context,
      plays: g.seconds.length,
      hours: g.seconds.reduce((a, b) => a + b, 0) / 3600,
      skipRate: g.skips / g.seconds.length,
      medianSeconds: median(g.seconds),
      diversity: rarefiedRichness([...g.artists.values()], RAREFACTION_SAMPLE),
    })
  }
  return stats.sort((a, b) => b.plays - a.plays)
}

export function tripsInRange(trips: Trip[], filter: Filter): Trip[] {
  if (filter.context === STILL || filter.place !== null) return []
  return trips.filter(
    (t) => t.day >= filter.range.from && t.day <= filter.range.to && (filter.context === null || t.mode === filter.context),
  )
}

/** Écoute en cours à `clockSec` le jour `day` (replay d'une journée), sinon -1. */
export function playAt(plays: Plays, idx: Uint32Array, day: number, clockSec: number): number {
  for (const i of idx) {
    if (plays.day[i] !== day) continue
    const start = (plays.minute[i] % 1440) * 60
    if (clockSec >= start && clockSec < start + Math.max(plays.seconds[i], 60)) return i
  }
  return -1
}

/** Artiste le plus écouté à l'heure de `clockSec` (journée-type). */
export function topArtistAtHour(plays: Plays, idx: Uint32Array, clockSec: number): ArtistTotal | null {
  const hour = Math.floor(clockSec / 3600) % 24
  const totals = new Map<number, number>()
  for (const i of idx) {
    if (hourOfMinute(plays.minute[i]) !== hour) continue
    totals.set(plays.artist[i], (totals.get(plays.artist[i]) ?? 0) + plays.seconds[i])
  }
  return topArtists(totals, 1)[0] ?? null
}
