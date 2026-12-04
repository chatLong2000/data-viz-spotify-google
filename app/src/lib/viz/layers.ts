/** Construction des calques deck.gl de la carte (fonctions pures, sans état). */

import { PathLayer, ScatterplotLayer } from '@deck.gl/layers'
import type { Layer, PickingInfo } from '@deck.gl/core'
import type { PlaceStat } from '../data/aggregate'
import type { Place, Trip } from '../data/types'
import type { Comet } from './comets'
import type { RGB } from './palette'

/** Mélange additif : les superpositions s'éclairent (densité lumineuse des trajets). */
export const ADDITIVE = {
  blend: true,
  blendColorOperation: 'add',
  blendColorSrcFactor: 'src-alpha',
  blendColorDstFactor: 'one',
  blendAlphaOperation: 'add',
  blendAlphaSrcFactor: 'one',
  blendAlphaDstFactor: 'one-minus-src-alpha',
  depthWriteEnabled: false,
  depthCompare: 'always',
} as const

export const MAX_HALO_RADIUS_PX = 34
const MIN_HALO_RADIUS_PX = 2.5
const GLOW_SCALE = 2.6
const TRAIL_RGB: [number, number, number] = [150, 168, 255]

export interface Halo {
  place: Place
  stat: PlaceStat
  color: RGB
  radius: number
}

/** Rayon ∝ √heures : l'aire du disque encode le temps d'écoute. */
export function haloData(places: Place[], stats: Map<number, PlaceStat>, colorOf: (stat: PlaceStat) => RGB): Halo[] {
  let max = 0
  for (const stat of stats.values()) max = Math.max(max, stat.seconds)
  if (max === 0) return []
  const k = MAX_HALO_RADIUS_PX / Math.sqrt(max)
  const halos: Halo[] = []
  for (const place of places) {
    const stat = stats.get(place.id)
    if (!stat) continue
    halos.push({ place, stat, color: colorOf(stat), radius: Math.max(MIN_HALO_RADIUS_PX, Math.sqrt(stat.seconds) * k) })
  }
  // les grands disques d'abord : les petits restent visibles par-dessus
  return halos.sort((a, b) => b.radius - a.radius)
}

export interface LayerInput {
  halos: Halo[]
  selectedPlace: number | null
  trails: Trip[]
  pathOf: (trip: Trip) => [number, number][]
  comets: Comet[]
  colorKey: string
  /** opacité des traces statiques (plus forte en replay : l'itinéraire du jour se devine) */
  trailAlpha: number
  cometWidth: number
  onHaloHover: (info: PickingInfo<Halo>) => void
  onHaloClick: (info: PickingInfo<Halo>) => void
}

export function buildLayers(input: LayerInput): Layer[] {
  const { halos, selectedPlace, trails, pathOf, comets, colorKey } = input
  const heads = comets.filter((c) => c.head !== null)
  return [
    new PathLayer<Trip>({
      id: 'trails',
      data: trails,
      getPath: pathOf,
      getColor: [...TRAIL_RGB, input.trailAlpha],
      updateTriggers: { getColor: input.trailAlpha },
      widthUnits: 'pixels',
      getWidth: 1,
      widthMinPixels: 1,
      jointRounded: true,
      parameters: ADDITIVE,
    }),
    new ScatterplotLayer<Halo>({
      id: 'halo-glow',
      data: halos,
      getPosition: (d) => [d.place.lng, d.place.lat],
      getRadius: (d) => d.radius * GLOW_SCALE,
      getFillColor: (d) => [...d.color, 26],
      radiusUnits: 'pixels',
      parameters: ADDITIVE,
      updateTriggers: { getFillColor: colorKey },
    }),
    new ScatterplotLayer<Halo>({
      id: 'halo-core',
      data: halos,
      getPosition: (d) => [d.place.lng, d.place.lat],
      getRadius: (d) => d.radius,
      getFillColor: (d) => [...d.color, d.place.id === selectedPlace ? 255 : 190],
      getLineColor: (d) => (d.place.id === selectedPlace ? [243, 231, 196, 255] : [7, 8, 15, 200]),
      getLineWidth: (d) => (d.place.id === selectedPlace ? 2 : 1),
      lineWidthUnits: 'pixels',
      stroked: true,
      radiusUnits: 'pixels',
      pickable: true,
      autoHighlight: true,
      highlightColor: [243, 231, 196, 90],
      onHover: input.onHaloHover,
      onClick: input.onHaloClick,
      updateTriggers: { getFillColor: [colorKey, selectedPlace], getLineColor: selectedPlace, getLineWidth: selectedPlace },
    }),
    new PathLayer<Comet>({
      id: 'comets',
      data: comets,
      getPath: (d) => d.path,
      getColor: (d) => d.colors,
      widthUnits: 'pixels',
      getWidth: input.cometWidth,
      capRounded: true,
      jointRounded: true,
      parameters: ADDITIVE,
    }),
    new ScatterplotLayer<Comet>({
      id: 'comet-glow',
      data: heads,
      getPosition: (d) => d.head!,
      getFillColor: (d) => [...d.headColor, 70],
      getRadius: 9,
      radiusUnits: 'pixels',
      parameters: ADDITIVE,
    }),
    new ScatterplotLayer<Comet>({
      id: 'comet-head',
      data: heads,
      getPosition: (d) => d.head!,
      getFillColor: [255, 250, 235, 235],
      getRadius: 2.2,
      radiusUnits: 'pixels',
    }),
  ]
}
