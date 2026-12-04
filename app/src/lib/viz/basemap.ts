/**
 * Fond de carte : CARTO Dark Matter (gratuit, sans clé, attribution OSM/CARTO),
 * assombri et désaturé pour laisser les données au premier plan.
 */

import type { Map as MapLibreMap } from 'maplibre-gl'

type PaintProperty = Parameters<MapLibreMap['setPaintProperty']>[1]
type PaintValue = Parameters<MapLibreMap['setPaintProperty']>[2]

export const BASEMAP_STYLE = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json'

const BACKGROUND = '#07080f'
const WATER = '#0a0f1f'
const LAND_DETAIL = '#0c0e18'
const ROAD = '#171a2b'
const LABEL = '#5d627a'

function setPaint(map: MapLibreMap, layer: string, property: PaintProperty, value: PaintValue): void {
  try {
    map.setPaintProperty(layer, property, value)
  } catch {
    // propriété absente pour ce calque : on ignore, le style reste valide
  }
}

export function tuneBasemap(map: MapLibreMap): void {
  for (const layer of map.getStyle().layers ?? []) {
    const id = layer.id
    if (layer.type === 'background') setPaint(map, id, 'background-color', BACKGROUND)
    else if (layer.type === 'fill' && /water/.test(id)) setPaint(map, id, 'fill-color', WATER)
    else if (layer.type === 'fill') setPaint(map, id, 'fill-color', LAND_DETAIL)
    else if (layer.type === 'line' && /road|bridge|tunnel|rail/.test(id)) setPaint(map, id, 'line-color', ROAD)
    else if (layer.type === 'symbol') {
      setPaint(map, id, 'text-color', LABEL)
      setPaint(map, id, 'text-halo-color', BACKGROUND)
      setPaint(map, id, 'text-opacity', /place_(city|capital)/.test(id) ? 0.6 : 0.32)
    }
  }
}
