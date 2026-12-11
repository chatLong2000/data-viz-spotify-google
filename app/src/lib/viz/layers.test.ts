import { describe, expect, test } from 'vitest'
import type { PlaceStat } from '../data/aggregate'
import type { Place } from '../data/types'
import { ADDITIVE, buildLayers, haloData, MAP_INKS, MAX_HALO_RADIUS_PX, NORMAL } from './layers'

const places: Place[] = [
  { id: 0, lat: 45, lng: 10, kind: 'home', label: 'Domicile', hours: 10, visits: 3 },
  { id: 1, lat: 44, lng: 9, kind: 'place', label: '', hours: 1, visits: 1 },
  { id: 2, lat: 43, lng: 8, kind: 'place', label: '', hours: 1, visits: 1 },
]
const stat = (seconds: number): PlaceStat => ({ seconds, plays: 1, skips: 0, meanHour: 12, top: [] })

describe('haloData', () => {
  test('halo area is proportional to listening time and places without plays are dropped', () => {
    const halos = haloData(places, new Map([[0, stat(400)], [1, stat(100)]]), () => [1, 2, 3])
    expect(halos.map((h) => h.place.id)).toEqual([0, 1])
    expect(halos[0].radius).toBe(MAX_HALO_RADIUS_PX)
    expect(halos[1].radius).toBeCloseTo(MAX_HALO_RADIUS_PX / 2)
  })

  test('no listening, no halo', () => {
    expect(haloData(places, new Map(), () => [0, 0, 0])).toEqual([])
  })

  test('tiny places keep a visible minimum radius and are drawn last', () => {
    const halos = haloData(places, new Map([[0, stat(1_000_000)], [2, stat(1)]]), () => [0, 0, 0])
    expect(halos.map((h) => h.place.id)).toEqual([0, 2])
    expect(halos[1].radius).toBeGreaterThan(2)
  })
})

const baseInput = {
  halos: [],
  selectedPlace: null,
  trails: [],
  pathOf: () => [],
  comets: [],
  colorKey: 'k',
  trailAlpha: 20,
  cometWidth: 2.5,
  onHaloHover: () => {},
  onHaloClick: () => {},
}

type Accessor = (d: unknown) => unknown

function accessor(layers: ReturnType<typeof buildLayers>, id: string, prop: string): Accessor {
  const layer = layers.find((l) => l.id === id)!
  return (layer.props as unknown as Record<string, Accessor>)[prop]
}

describe('buildLayers', () => {
  test('returns the ordered layer stack', () => {
    const layers = buildLayers(baseInput)
    expect(layers.map((l) => l.id)).toEqual(['trails', 'halo-glow', 'halo-core', 'comets', 'comet-glow', 'comet-head'])
  })

  test('halo accessors place, size and highlight the selected place', () => {
    const [selected, other] = haloData(places, new Map([[0, stat(400)], [1, stat(100)]]), () => [1, 2, 3])
    const layers = buildLayers({ ...baseInput, halos: [selected, other], selectedPlace: 0 })
    expect(accessor(layers, 'halo-core', 'getPosition')(selected)).toEqual([10, 45])
    expect(accessor(layers, 'halo-glow', 'getPosition')(selected)).toEqual([10, 45])
    expect(accessor(layers, 'halo-glow', 'getRadius')(selected)).toBeGreaterThan(selected.radius)
    expect(accessor(layers, 'halo-glow', 'getFillColor')(selected)).toEqual([1, 2, 3, 26])
    expect(accessor(layers, 'halo-core', 'getRadius')(other)).toBe(other.radius)
    expect(accessor(layers, 'halo-core', 'getFillColor')(selected)).toEqual([1, 2, 3, 255])
    expect(accessor(layers, 'halo-core', 'getFillColor')(other)).toEqual([1, 2, 3, 190])
    expect(accessor(layers, 'halo-core', 'getLineWidth')(selected)).toBe(2)
    expect(accessor(layers, 'halo-core', 'getLineWidth')(other)).toBe(1)
    expect(accessor(layers, 'halo-core', 'getLineColor')(other)).toEqual([7, 8, 15, 200])
  })

  test('only moving comets get a head', () => {
    const moving = { trip: 0, path: [[10, 45], [10.1, 45]] as [number, number][], colors: [], head: [10.1, 45] as [number, number], headColor: [9, 9, 9] as [number, number, number] }
    const arrived = { ...moving, trip: 1, head: null }
    const layers = buildLayers({ ...baseInput, comets: [moving, arrived] })
    const heads = layers.find((l) => l.id === 'comet-head')!.props.data as unknown[]
    expect(heads).toEqual([moving])
    expect(accessor(layers, 'comets', 'getPath')(moving)).toBe(moving.path)
    expect(accessor(layers, 'comets', 'getColor')(moving)).toBe(moving.colors)
    expect(accessor(layers, 'comet-glow', 'getPosition')(moving)).toEqual([10.1, 45])
    expect(accessor(layers, 'comet-glow', 'getFillColor')(moving)).toEqual([9, 9, 9, 70])
    expect(accessor(layers, 'comet-head', 'getPosition')(moving)).toEqual([10.1, 45])
  })

  test('the light theme switches to alpha blending and dark inks', () => {
    const [halo] = haloData(places, new Map([[0, stat(400)]]), () => [1, 2, 3])
    const dark = buildLayers({ ...baseInput, halos: [halo] })
    const light = buildLayers({ ...baseInput, halos: [halo], theme: 'light' })
    const params = (layers: typeof dark, id: string) => layers.find((l) => l.id === id)!.props.parameters
    expect(params(dark, 'halo-glow')).toBe(ADDITIVE)
    expect(params(light, 'halo-glow')).toBe(NORMAL)
    expect(params(light, 'trails')).toBe(NORMAL)
    expect(accessor(light, 'halo-core', 'getLineColor')(halo)).toEqual(MAP_INKS.light.outline)
    const head = light.find((l) => l.id === 'comet-head')!.props as unknown as { getFillColor: unknown }
    expect(head.getFillColor).toEqual(MAP_INKS.light.head)
  })
})
