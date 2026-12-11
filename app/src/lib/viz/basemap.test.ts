import { expect, test } from 'vitest'
import { BASEMAPS, tuneBasemap } from './basemap'

test('restyles background, water, roads and labels and tolerates missing properties', () => {
  const calls: string[] = []
  const map = {
    getStyle: () => ({
      layers: [
        { id: 'background', type: 'background' },
        { id: 'water', type: 'fill' },
        { id: 'landcover', type: 'fill' },
        { id: 'road_major', type: 'line' },
        { id: 'boundary', type: 'line' },
        { id: 'place_city', type: 'symbol' },
        { id: 'poi', type: 'symbol' },
      ],
    }),
    setPaintProperty: (layer: string, property: string) => {
      if (layer === 'poi' && property === 'text-halo-color') throw new Error('absent')
      calls.push(`${layer}:${property}`)
    },
  }
  tuneBasemap(map as never)
  expect(calls).toContain('background:background-color')
  expect(calls).toContain('water:fill-color')
  expect(calls).toContain('landcover:fill-color')
  expect(calls).toContain('road_major:line-color')
  expect(calls).toContain('place_city:text-opacity')
  expect(calls).toContain('poi:text-opacity')
  expect(calls.some((c) => c.startsWith('boundary'))).toBe(false)
})

test('a style without layers is left alone', () => {
  const map = { getStyle: () => ({}), setPaintProperty: () => expect.unreachable() }
  expect(() => tuneBasemap(map as never)).not.toThrow()
})

test('the light theme paints the Positron palette', () => {
  const painted = new Map<string, unknown>()
  const map = {
    getStyle: () => ({ layers: [{ id: 'background', type: 'background' }, { id: 'water', type: 'fill' }] }),
    setPaintProperty: (layer: string, _property: string, value: unknown) => painted.set(layer, value),
  }
  tuneBasemap(map as never, 'light')
  expect(painted.get('background')).toBe(BASEMAPS.light.background)
  expect(painted.get('water')).toBe(BASEMAPS.light.water)
})

test('each theme has its own CARTO style', () => {
  expect(BASEMAPS.dark.style).toContain('dark-matter')
  expect(BASEMAPS.light.style).toContain('positron')
})
