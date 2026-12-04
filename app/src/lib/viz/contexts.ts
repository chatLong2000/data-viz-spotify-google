/** Mise en forme des petits multiples par contexte (points alignés). */

import { STILL, type ContextStat } from '../data/aggregate'

const SINGLE_VALUE_SPREAD = 0.2

/** « À l'arrêt » en premier (c'est la référence), puis les contextes par nombre d'écoutes. */
export function orderContexts(stats: ContextStat[]): ContextStat[] {
  return [...stats].sort((a, b) => (a.context === STILL ? -1 : b.context === STILL ? 1 : b.plays - a.plays))
}

/** Domaine d'une mesure : les valeurs observées, sans partir de zéro ; une valeur seule est encadrée. */
export function metricDomain(values: number[]): [number, number] {
  const lo = Math.min(...values)
  const hi = Math.max(...values)
  if (hi > lo) return [lo, hi]
  return [lo * (1 - SINGLE_VALUE_SPREAD), hi * (1 + SINGLE_VALUE_SPREAD) || 1]
}
