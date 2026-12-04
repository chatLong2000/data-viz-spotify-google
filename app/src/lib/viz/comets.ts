/**
 * Géométrie des « comètes » : portion visible de chaque trajet à l'instant `clock`
 * (secondes depuis minuit), avec traîne dont l'opacité décroît vers la queue.
 */

import type { Trip } from '../data/types'
import { SECONDS_PER_DAY } from '../data/time'
import type { RGB } from './palette'

export type RGBA = [number, number, number, number]

export interface Comet {
  trip: number
  path: [number, number][]
  colors: RGBA[]
  head: [number, number] | null
  headColor: RGB
}

/** Couleur d'un sommet : (trajet, indice de sommet, seconde absolue du jour) → RGB */
export type VertexColor = (trip: Trip, vertex: number, absSec: number) => RGB

const FADE_EXPONENT = 1.6

function lerpPoint(trip: Trip, a: number, b: number, rel: number): [number, number] {
  const ta = trip.ts[a]
  const tb = trip.ts[b]
  const f = tb === ta ? 0 : (rel - ta) / (tb - ta)
  return [
    trip.path[2 * a] + (trip.path[2 * b] - trip.path[2 * a]) * f,
    trip.path[2 * a + 1] + (trip.path[2 * b + 1] - trip.path[2 * a + 1]) * f,
  ]
}

/** Dernier sommet dont le temps relatif est ≤ rel. */
function segmentAt(trip: Trip, rel: number): number {
  let lo = 0
  let hi = trip.ts.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >>> 1
    if (trip.ts[mid] <= rel) lo = mid
    else hi = mid - 1
  }
  return lo
}

function pointAt(trip: Trip, rel: number): { point: [number, number]; segment: number } {
  const last = trip.ts.length - 1
  const segment = Math.min(segmentAt(trip, rel), Math.max(last - 1, 0))
  return { point: lerpPoint(trip, segment, Math.min(segment + 1, last), rel), segment }
}

function cometFor(trip: Trip, clock: number, trail: number, color: VertexColor, floor: number): Comet | null {
  const end = trip.ts[trip.ts.length - 1]
  const r1 = Math.min(clock - trip.startSec, end)
  const r0 = Math.max(clock - trip.startSec - trail, 0)
  if (clock < trip.startSec || r0 > end || trip.ts.length < 2) return null

  const alpha = (rel: number) => {
    const age = (clock - trip.startSec - rel) / trail
    return Math.round(floor + (255 - floor) * Math.max(0, Math.min(1, 1 - age)) ** FADE_EXPONENT)
  }
  const rgba = (vertex: number, rel: number): RGBA => [...color(trip, vertex, trip.startSec + rel), alpha(rel)]

  const first = pointAt(trip, r0)
  const last = pointAt(trip, r1)
  const path: [number, number][] = [first.point]
  const colors: RGBA[] = [rgba(first.segment, r0)]
  for (let v = first.segment + 1; v <= last.segment; v++) {
    if (trip.ts[v] <= r0 || trip.ts[v] >= r1) continue
    path.push([trip.path[2 * v], trip.path[2 * v + 1]])
    colors.push(rgba(v, trip.ts[v]))
  }
  path.push(last.point)
  colors.push(rgba(last.segment, r1))
  const moving = clock - trip.startSec <= end
  return {
    trip: trip.id,
    path,
    colors,
    head: moving ? last.point : null,
    headColor: color(trip, last.segment, trip.startSec + r1),
  }
}

/**
 * Comètes actives ; un trajet qui franchit minuit est aussi évalué à clock + 24 h.
 * `floor` (0–255) : opacité minimale de la traîne. En replay, le sillage reste peint.
 */
export function cometsAt(trips: Trip[], clock: number, trail: number, color: VertexColor, floor = 0): Comet[] {
  const comets: Comet[] = []
  for (const trip of trips) {
    const comet = cometFor(trip, clock, trail, color, floor)
    if (comet) {
      comets.push(comet)
      continue
    }
    // le trajet (ou sa traîne, si elle est plus courte qu'une journée) déborde après minuit
    const end = trip.startSec + trip.ts[trip.ts.length - 1]
    const spills = end > SECONDS_PER_DAY || (trail < SECONDS_PER_DAY && end + trail > SECONDS_PER_DAY)
    if (spills) {
      const wrapped = cometFor(trip, clock + SECONDS_PER_DAY, trail, color, floor)
      if (wrapped) comets.push(wrapped)
    }
  }
  return comets
}

/** Chemin complet [lng, lat][] d'un trajet (traces statiques). */
export function fullPath(trip: Trip): [number, number][] {
  const out: [number, number][] = []
  for (let v = 0; v < trip.ts.length; v++) out.push([trip.path[2 * v], trip.path[2 * v + 1]])
  return out
}
