/**
 * Couleurs de données et échelles dérivées. Contraste vérifié sur la surface #0b0d17,
 * les trois couleurs d'artistes restent distinctes deux à deux, daltonismes compris.
 */

import { interpolateLab, piecewise } from 'd3'

export type RGB = [number, number, number]
export type Picked = readonly (number | null)[]

/** 3 emplacements catégoriels : seule taille validée « toutes paires » (carte = nuage de points). */
export const SLOT_COLORS = ['#3987e5', '#d95926', '#199e70'] as const
export const MAX_PICKED = SLOT_COLORS.length
/** autres artistes : neutre, jamais une teinte générée */
export const OTHER_COLOR = '#9aa0b8'
export const SILENCE_COLOR = '#4a5070'

export const NIGHT_COLOR = '#3987e5'
export const TWILIGHT_COLOR = '#8d8f9a'
export const DAY_COLOR = '#e3a33b'

/** séquentiel (une teinte, sombre → clair sur fond nuit) : intensité d'écoute */
export const LISTEN_RAMP = ['#0d366b', '#184f95', '#256abf', '#3987e5', '#6da7ec', '#9ec5f4', '#cde2fb']
/** second contexte séquentiel (teinte suivante, orange) : part en mouvement */
export const MOTION_RAMP = ['#4a1d0b', '#7a3014', '#a8431d', '#d95926', '#ec835a', '#f5b08f']

export function hexToRgb(hex: string): RGB {
  const value = hex.replace('#', '')
  const full = value.length === 3 ? value.split('').map((c) => c + c).join('') : value
  const n = Number.parseInt(full, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export function parseRgb(color: string): RGB {
  if (color.startsWith('#')) return hexToRgb(color)
  const match = color.match(/\d+(\.\d+)?/g)
  if (!match) return [0, 0, 0]
  return [Math.round(+match[0]), Math.round(+match[1]), Math.round(+match[2])]
}

const nightDay = piecewise(interpolateLab, [NIGHT_COLOR, TWILIGHT_COLOR, DAY_COLOR])
const listenScale = piecewise(interpolateLab, LISTEN_RAMP)
const motionScale = piecewise(interpolateLab, MOTION_RAMP)

/** « Diurnité » : -1 à minuit, +1 à midi. */
export function dayness(hour: number): number {
  return -Math.cos((hour / 24) * 2 * Math.PI)
}

/** Échelle divergente nuit ↔ jour, milieu neutre (crépuscule). */
export function nightDayColor(hour: number): string {
  return nightDay((dayness(hour) + 1) / 2)
}

const rgbCache = new Map<string, RGB>()

/** RGB d'une couleur CSS, calculé une seule fois (la carte en redemande à chaque image). */
export function cachedRgb(color: string): RGB {
  let value = rgbCache.get(color)
  if (!value) {
    value = parseRgb(color)
    rgbCache.set(color, value)
  }
  return value
}

const QUARTERS_PER_DAY = 96
const SECONDS_PER_QUARTER = 900
const NIGHT_DAY_RGB = Array.from({ length: QUARTERS_PER_DAY }, (_, q) => parseRgb(nightDayColor(q / 4)))

/** Couleur nuit ↔ jour d'un instant (secondes depuis minuit), au quart d'heure près. */
export function nightDayRgb(seconds: number): RGB {
  const quarter = Math.floor(seconds / SECONDS_PER_QUARTER)
  return NIGHT_DAY_RGB[((quarter % QUARTERS_PER_DAY) + QUARTERS_PER_DAY) % QUARTERS_PER_DAY]
}

export function listenColor(t: number): string {
  return listenScale(Math.max(0, Math.min(1, t)))
}

export function motionColor(t: number): string {
  return motionScale(Math.max(0, Math.min(1, t)))
}

/** Couleur d'un artiste : emplacement stable s'il est choisi, sinon neutre. */
export function artistColor(artist: number, picked: Picked): string {
  if (artist < 0) return SILENCE_COLOR
  const slot = picked.indexOf(artist)
  return slot >= 0 ? SLOT_COLORS[slot] : OTHER_COLOR
}

/** Artistes suivis absents du classement affiché, avec leur emplacement de couleur. */
export function pickedOutside(picked: Picked, top: { artist: number }[]): { artist: number; slot: number }[] {
  return picked.flatMap((artist, slot) => (artist !== null && !top.some((t) => t.artist === artist) ? [{ artist, slot }] : []))
}

/** Liste des choix mise à jour sans repeindre les survivants (la couleur suit l'entité). */
export function togglePicked(picked: Picked, artist: number): (number | null)[] {
  const slot = picked.indexOf(artist)
  if (slot >= 0) return picked.map((a, i) => (i === slot ? null : a))
  const free = picked.indexOf(null)
  if (free < 0) return [...picked]
  return picked.map((a, i) => (i === free ? artist : a))
}
