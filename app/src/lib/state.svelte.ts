/** État d'interface partagé (runes Svelte 5). Les agrégats sont dérivés, jamais stockés. */

import type { Filter } from './data/aggregate'
import { SECONDS_PER_DAY } from './data/time'
import type { Range } from './data/types'
import type { ChipFacet } from './labels'
import { DEFAULT_THEME, otherTheme, type Theme } from './theme'
import type { Bbox } from './viz/bounds'
import { togglePicked } from './viz/palette'

/** Lentille de couleur : artiste dominant ou heure (nuit ↔ jour). */
export type Lens = 'artists' | 'daynight'

export interface HoverInfo {
  x: number
  y: number
  title: string
  lines: string[]
}

export interface FlyTarget {
  bbox: Bbox
  /** incrémenté pour rejouer un même cadrage */
  seq: number
}

/** Les trois artistes les plus écoutés sont suivis au départ (meta.artists est trié). */
const DEFAULT_PICKED = [0, 1, 2]
/** Une journée défile en 45 s environ à vitesse 1. */
export const CLOCK_RATE = SECONDS_PER_DAY / 45
export const SPEEDS = [0.5, 1, 2] as const
const START_CLOCK = 7.5 * 3600

export class AppState {
  range = $state<Range>({ from: 0, to: 0 })
  fullRange = $state<Range>({ from: 0, to: 0 })
  place = $state<number | null>(null)
  context = $state<number | null>(null)
  picked = $state<(number | null)[]>(DEFAULT_PICKED)
  lens = $state<Lens>('artists')
  theme = $state<Theme>(DEFAULT_THEME)
  /** horloge commune : secondes depuis minuit */
  clock = $state(START_CLOCK)
  playing = $state(true)
  speed = $state<number>(1)
  hover = $state<HoverInfo | null>(null)
  flyTo = $state<FlyTarget | null>(null)

  readonly filter: Filter = $derived({ range: this.range, place: this.place, context: this.context })
  readonly isReplay = $derived(this.range.from === this.range.to)
  readonly isFullRange = $derived(this.range.from === this.fullRange.from && this.range.to === this.fullRange.to)

  init(dayCount: number): void {
    const full = { from: 0, to: Math.max(0, dayCount - 1) }
    this.fullRange = full
    this.range = full
  }

  setRange(range: Range): void {
    const from = Math.max(this.fullRange.from, Math.min(range.from, range.to))
    const to = Math.min(this.fullRange.to, Math.max(range.from, range.to))
    this.range = { from, to }
  }

  resetRange(): void {
    this.range = this.fullRange
  }

  togglePlace(place: number): void {
    this.place = this.place === place ? null : place
  }

  toggleContext(context: number): void {
    this.context = this.context === context ? null : context
  }

  clearFilter(facet: ChipFacet): void {
    if (facet === 'place') this.place = null
    else if (facet === 'context') this.context = null
    else this.resetRange()
  }

  toggleArtist(artist: number): void {
    this.picked = togglePicked(this.picked, artist)
  }

  toggleTheme(): void {
    this.theme = otherTheme(this.theme)
  }

  togglePlaying(): void {
    this.playing = !this.playing
  }

  /** Avance l'horloge de `realSeconds` secondes réelles, en boucle sur 24 h. */
  advance(realSeconds: number): void {
    if (!this.playing) return
    const next = this.clock + realSeconds * CLOCK_RATE * this.speed
    this.clock = ((next % SECONDS_PER_DAY) + SECONDS_PER_DAY) % SECONDS_PER_DAY
  }

  fly(bbox: Bbox): void {
    this.flyTo = { bbox, seq: (this.flyTo?.seq ?? 0) + 1 }
  }
}

export const app = new AppState()
