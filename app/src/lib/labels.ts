/** Libellés français : catégories du pipeline, nombres, période et filtres actifs. */

import { STILL, type PlaceStat } from './data/aggregate'
import { dayToDate, formatClock, formatDay, formatDuration, formatMonthYear } from './data/time'
import type { Place, Range } from './data/types'

const MODE_LABELS: Record<string, string> = {
  walk: 'Marche',
  bike: 'Vélo',
  car: 'Voiture',
  bus: 'Bus',
  train: 'Train',
  moto: 'Moto',
  metro: 'Métro / tram',
  plane: 'Avion',
  ferry: 'Ferry',
  unknown: 'Indéterminé',
}

export function contextLabel(context: number, modes: string[]): string {
  if (context === STILL) return "À l'arrêt"
  return MODE_LABELS[modes[context]] ?? modes[context] ?? '—'
}

export function placeLabel(label: string, id: number): string {
  return label || `Lieu nº ${id + 1}`
}

export function percent(value: number): string {
  return `${Math.round(value * 100)} %`
}

export function formatSeconds(seconds: number): string {
  const s = Math.round(seconds)
  if (s < 60) return `${s} s`
  return `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')}`
}

export function formatInt(value: number): string {
  return Math.round(value).toLocaleString('fr-CH')
}

/** Période affichée : mois pour la période entière, jours pour un extrait, replay pour un jour. */
export function periodLabel(range: Range, full: Range, firstDayMinute: number): string {
  const from = dayToDate(range.from, firstDayMinute)
  if (range.from === range.to) return `replay du ${formatDay(from)}`
  const to = dayToDate(range.to, firstDayMinute)
  if (range.from === full.from && range.to === full.to) return `${formatMonthYear(from)} – ${formatMonthYear(to)}`
  return `${formatDay(from)} → ${formatDay(to)} (${range.to - range.from + 1} j)`
}

/** Détail d'un lieu au survol : totaux, heure moyenne, morceaux passés, artistes en tête. */
export function placeHoverLines(stat: PlaceStat, names: string[]): string[] {
  return [
    `${formatDuration(stat.seconds / 3600)} écoutées · ${formatInt(stat.plays)} écoutes`,
    `heure moyenne ${formatClock(stat.meanHour * 3600)} · ${percent(stat.plays ? stat.skips / stat.plays : 0)} passés`,
    ...stat.top.map((t, i) => `${i + 1}. ${names[t.artist] ?? '—'} · ${formatDuration(t.seconds / 3600)}`),
  ]
}

export type ChipFacet = 'place' | 'context' | 'range'

export interface Chip {
  facet: ChipFacet
  label: string
}

export interface ActiveFilters {
  place: number | null
  context: number | null
  isFullRange: boolean
}

/** Une puce par filtre actif ; un clic sur la puce retire ce filtre. */
export function filterChips(filters: ActiveFilters, places: Place[], modes: string[]): Chip[] {
  const chips: Chip[] = []
  if (filters.place !== null) {
    const label = places.find((p) => p.id === filters.place)?.label ?? ''
    chips.push({ facet: 'place', label: placeLabel(label, filters.place) })
  }
  if (filters.context !== null) chips.push({ facet: 'context', label: contextLabel(filters.context, modes) })
  if (!filters.isFullRange) chips.push({ facet: 'range', label: 'période' })
  return chips
}
