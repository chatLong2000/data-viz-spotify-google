/** Cadrages de la carte : boîtes [ouest, sud, est, nord] en degrés. */

import type { Place, Trip } from '../data/types'

export type Bbox = [number, number, number, number]

/** Vue de repli sans lieu : la Suisse entière. */
export const FALLBACK_BOUNDS: Bbox = [5.9, 45.8, 10.5, 47.8]

/** Lieux pris en compte autour du lieu principal. */
const HOME_PLACES = 40
const HOME_RADIUS_DEG = 0.9
/** un degré de longitude est plus court qu'un degré de latitude sous nos latitudes */
const LNG_STRETCH = 1.5

function boxOf(lngs: number[], lats: number[]): Bbox {
  return [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)]
}

/** Région du lieu le plus fréquenté : les voyages lointains ne dézooment pas la vue initiale. */
export function homeBounds(places: Place[]): Bbox {
  if (!places.length) return FALLBACK_BOUNDS
  const [anchor] = places
  const core = places
    .slice(0, HOME_PLACES)
    .filter((p) => Math.abs(p.lat - anchor.lat) < HOME_RADIUS_DEG && Math.abs(p.lng - anchor.lng) < HOME_RADIUS_DEG * LNG_STRETCH)
  return boxOf(
    core.map((p) => p.lng),
    core.map((p) => p.lat),
  )
}

/** Boîte qui contient tous les sommets des trajets, ou null sans trajet. */
export function tripsBounds(trips: Trip[]): Bbox | null {
  const lngs: number[] = []
  const lats: number[] = []
  for (const trip of trips) {
    for (let v = 0; v < trip.ts.length; v++) {
      lngs.push(trip.path[2 * v])
      lats.push(trip.path[2 * v + 1])
    }
  }
  return lngs.length ? boxOf(lngs, lats) : null
}

export function padBbox([w, s, e, n]: Bbox, pad: number): Bbox {
  return [w - pad, s - pad, e + pad, n + pad]
}
