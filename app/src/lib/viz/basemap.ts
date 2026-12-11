/**
 * Fonds de carte CARTO (gratuits, sans clé, attribution OSM/CARTO) : Dark Matter pour le thème
 * sombre, Positron pour le clair. Les deux sont désaturés pour laisser les données au premier plan.
 */

import type { Map as MapLibreMap } from 'maplibre-gl'
import type { Theme } from '../theme'

type PaintProperty = Parameters<MapLibreMap['setPaintProperty']>[1]
type PaintValue = Parameters<MapLibreMap['setPaintProperty']>[2]

export interface Basemap {
  style: string
  background: string
  water: string
  land: string
  road: string
  label: string
  /** opacité des noms de villes, puis des autres libellés */
  cityLabelOpacity: number
  labelOpacity: number
}

export const BASEMAPS: Record<Theme, Basemap> = {
  dark: {
    style: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
    background: '#07080f',
    water: '#0a0f1f',
    land: '#0c0e18',
    road: '#171a2b',
    label: '#5d627a',
    cityLabelOpacity: 0.6,
    labelOpacity: 0.32,
  },
  light: {
    style: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
    background: '#eef0f5',
    water: '#d6dceb',
    land: '#e7e9f0',
    road: '#fbfcfe',
    label: '#7b8095',
    cityLabelOpacity: 0.75,
    labelOpacity: 0.45,
  },
}

function setPaint(map: MapLibreMap, layer: string, property: PaintProperty, value: PaintValue): void {
  try {
    map.setPaintProperty(layer, property, value)
  } catch {
    // propriété absente pour ce calque : on ignore, le style reste valide
  }
}

export function tuneBasemap(map: MapLibreMap, theme: Theme = 'dark'): void {
  const palette = BASEMAPS[theme]
  for (const layer of map.getStyle().layers ?? []) {
    const id = layer.id
    if (layer.type === 'background') setPaint(map, id, 'background-color', palette.background)
    else if (layer.type === 'fill' && /water/.test(id)) setPaint(map, id, 'fill-color', palette.water)
    else if (layer.type === 'fill') setPaint(map, id, 'fill-color', palette.land)
    else if (layer.type === 'line' && /road|bridge|tunnel|rail/.test(id)) setPaint(map, id, 'line-color', palette.road)
    else if (layer.type === 'symbol') {
      setPaint(map, id, 'text-color', palette.label)
      setPaint(map, id, 'text-halo-color', palette.background)
      setPaint(map, id, 'text-opacity', /place_(city|capital)/.test(id) ? palette.cityLabelOpacity : palette.labelOpacity)
    }
  }
}
