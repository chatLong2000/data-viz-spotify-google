/** Calculs de la frise : lissage, lacunes de Timeline, voyages et départ d'un replay. */

import { dayIndex, isoDayToMinute } from '../data/time'
import type { Journey, Range, Trip } from '../data/types'

/** une lacune compte à partir d'un mois sans donnée */
export const GAP_MIN_DAYS = 30
/** deux lacunes séparées par moins de trois semaines n'en font qu'une */
export const GAP_MERGE_DAYS = 21
/** le replay commence dix minutes avant le premier trajet */
const REPLAY_LEAD_SECONDS = 600

/** Moyenne glissante centrée ; aux bords, la fenêtre ne compte que les jours existants. */
export function movingAverage(values: Float32Array, window: number): number[] {
  const half = Math.floor(window / 2)
  return Array.from(values, (_, i) => {
    const from = Math.max(0, i - half)
    const to = Math.min(values.length - 1, i + half)
    let sum = 0
    for (let j = from; j <= to; j++) sum += values[j]
    return sum / (to - from + 1)
  })
}

export interface DayGap {
  from: number
  to: number
}

/** Périodes sans couverture Timeline (heures couvertes par jour). */
export function coverageGaps(coverage: number[], minDays = GAP_MIN_DAYS, mergeDays = GAP_MERGE_DAYS): DayGap[] {
  let gaps: DayGap[] = []
  let start = -1
  coverage.forEach((hours, day) => {
    if (hours === 0 && start < 0) start = day
    const closes = hours > 0 || day === coverage.length - 1
    if (!closes || start < 0) return
    const previous = gaps.at(-1)
    if (previous && start - previous.to <= mergeDays) gaps = [...gaps.slice(0, -1), { from: previous.from, to: day }]
    else if (day - start >= minDays) gaps = [...gaps, { from: start, to: day }]
    start = -1
  })
  return gaps
}

/** Jours (indices inclusifs) couverts par un voyage. */
export function journeyRange(journey: Journey, firstDayMinute: number): Range {
  return {
    from: dayIndex(isoDayToMinute(journey.from), firstDayMinute),
    to: dayIndex(isoDayToMinute(journey.to), firstDayMinute),
  }
}

/** Heure de départ du replay d'un jour, ou null si le jour n'a aucun trajet. */
export function replayClock(dayTrips: Trip[]): number | null {
  if (!dayTrips.length) return null
  return Math.max(0, Math.min(...dayTrips.map((t) => t.startSec)) - REPLAY_LEAD_SECONDS)
}
