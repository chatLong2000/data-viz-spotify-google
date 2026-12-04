/** Géométrie et repères de l'horloge d'écoute (vinyle : minuit en haut, sens horaire). */

import { SECONDS_PER_DAY } from '../data/time'

const HOURS_PER_DAY = 24
/** repère minimal de la couronne « en mouvement » */
const MIN_MOTION_DOMAIN = 0.1
const MOTION_STEP = 10

/** Fraction de tour (0 à 1) d'un point relatif au centre ; y vers le bas, comme en SVG. */
export function turnOf(dx: number, dy: number): number {
  return (Math.atan2(dx, -dy) / (2 * Math.PI) + 1) % 1
}

export function secondsAt(dx: number, dy: number): number {
  return turnOf(dx, dy) * SECONDS_PER_DAY
}

/** Déplace l'aiguille de `delta` secondes, en boucle sur 24 h. */
export function stepClock(clock: number, delta: number): number {
  return (((clock + delta) % SECONDS_PER_DAY) + SECONDS_PER_DAY) % SECONDS_PER_DAY
}

/** Domaine des barres « en mouvement » : la plus grande part observée, arrondie aux 10 % supérieurs. */
export function motionDomain(shares: Float64Array): number {
  let max = 0
  for (const share of shares) if (!Number.isNaN(share)) max = Math.max(max, share)
  return Math.max(MIN_MOTION_DOMAIN, Math.ceil(max * MOTION_STEP) / MOTION_STEP)
}

/** Case la plus écoutée de la matrice jour × heure. */
export function peakCell(listen: Float64Array): { weekday: number; hour: number } {
  let best = 0
  listen.forEach((value, i) => {
    if (value > listen[best]) best = i
  })
  return { weekday: Math.floor(best / HOURS_PER_DAY), hour: best % HOURS_PER_DAY }
}
