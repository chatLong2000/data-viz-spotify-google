<script lang="ts">
  import { onDestroy, onMount, untrack } from 'svelte'
  import * as maplibregl from 'maplibre-gl'
  // MapLibre 6 charge son worker depuis un fichier séparé : Vite le bundle et fournit son URL
  import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
  import 'maplibre-gl/dist/maplibre-gl.css'
  import { MapboxOverlay } from '@deck.gl/mapbox'
  import type { PickingInfo } from '@deck.gl/core'
  import type { PlaceStat } from '../data/aggregate'
  import type { Place, Trip } from '../data/types'
  import { BASEMAPS, tuneBasemap } from '../viz/basemap'
  import type { Bbox } from '../viz/bounds'
  import { cometsAt, fullPath, type VertexColor } from '../viz/comets'
  import { buildLayers, haloData, type Halo } from '../viz/layers'
  import type { FlyTarget, Lens } from '../state.svelte'
  import type { Theme } from '../theme'
  import type { RGB } from '../viz/palette'

  interface Props {
    places: Place[]
    stats: Map<number, PlaceStat>
    trips: Trip[]
    clock: number
    trail: number
    replay: boolean
    selectedPlace: number | null
    colorKey: string
    lens: Lens
    haloColor: (stat: PlaceStat) => RGB
    vertexColor: VertexColor
    flyTo: FlyTarget | null
    initialBounds: Bbox
    theme: Theme
    onHover: (halo: Halo | null, x: number, y: number) => void
    onSelect: (place: number) => void
  }

  let { places, stats, trips, clock, trail, replay, selectedPlace, colorKey, lens, haloColor, vertexColor, flyTo, initialBounds, theme, onHover, onSelect }: Props = $props()

  let container: HTMLDivElement
  let map: maplibregl.Map | null = null
  let overlay: MapboxOverlay | null = null
  let ready = $state(false)
  let mapError = $state<string | null>(null)
  /** thème du fond de carte chargé (le style se recharge quand il diffère du thème demandé) */
  let basemapTheme: Theme = untrack(() => theme)

  // zone libre entre l'en-tête (haut gauche), le panneau (droite) et la frise (bas) ; sur mobile, la carte est seule
  const DESKTOP_PADDING = { top: 300, bottom: 230, left: 120, right: 440 }
  const MOBILE_PADDING = { top: 230, bottom: 24, left: 24, right: 24 }
  const MOBILE_BREAKPOINT = 960
  const padding = () => (window.innerWidth <= MOBILE_BREAKPOINT ? MOBILE_PADDING : DESKTOP_PADDING)
  const pathCache = new Map<number, [number, number][]>()
  const pathOf = (trip: Trip) => {
    let path = pathCache.get(trip.id)
    if (!path) {
      path = fullPath(trip)
      pathCache.set(trip.id, path)
    }
    return path
  }

  const halos = $derived(haloData(places, stats, haloColor))
  const REPLAY_WAKE_ALPHA = 130
  const comets = $derived(replay ? cometsAt(trips, clock, 86_400, vertexColor, REPLAY_WAKE_ALPHA) : cometsAt(trips, clock, trail, vertexColor))

  onMount(() => {
    try {
      maplibregl.setWorkerUrl(maplibreWorkerUrl)
      map = new maplibregl.Map({
        container,
        style: BASEMAPS[basemapTheme].style,
        bounds: initialBounds,
        fitBoundsOptions: { padding: padding() },
        attributionControl: { compact: true },
        dragRotate: false,
        pitchWithRotate: false,
      })
    } catch (error) {
      mapError = error instanceof Error ? error.message : 'WebGL indisponible'
      return
    }
    map.on('style.load', () => map && tuneBasemap(map, basemapTheme))
    map.on('error', (event: { error?: { message?: string } }) => {
      if (!ready) mapError = event.error?.message ?? 'Fond de carte indisponible'
    })
    overlay = new MapboxOverlay({ interleaved: false, layers: [] })
    map.addControl(overlay)
    map.on('load', () => {
      ready = true
      mapError = null
    })
  })

  onDestroy(() => {
    overlay?.finalize()
    map?.remove()
  })

  $effect(() => {
    if (!overlay) return
    overlay.setProps({
      layers: buildLayers({
        halos,
        selectedPlace,
        trails: trips,
        pathOf,
        comets,
        colorKey: `${colorKey}|${lens}`,
        theme,
        trailAlpha: replay ? 55 : 20,
        cometWidth: replay ? 3.5 : 2.5,
        onHaloHover: (info: PickingInfo<Halo>) => onHover(info.object ?? null, info.x, info.y),
        onHaloClick: (info: PickingInfo<Halo>) => info.object && onSelect(info.object.place.id),
      }),
    })
  })

  // changement de thème : nouveau style complet (diff: false garantit un « style.load » pour le retoucher)
  $effect(() => {
    if (!map || theme === basemapTheme) return
    basemapTheme = theme
    map.setStyle(BASEMAPS[theme].style, { diff: false })
  })

  $effect(() => {
    if (!map || !flyTo) return
    const [w, s, e, n] = flyTo.bbox
    map.fitBounds([[w, s], [e, n]], { padding: padding(), maxZoom: 12, duration: 1800, essential: true })
  })
</script>

<div class="map" bind:this={container} role="application" aria-label="Carte des lieux et trajets en musique"></div>
{#if mapError}
  <p class="map-error" role="alert">La carte n'a pas pu s'afficher ({mapError}). Les autres vues restent utilisables.</p>
{/if}

<style>
  .map {
    position: fixed;
    inset: 0;
    background: var(--night);
  }

  .map-error {
    position: fixed;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    max-width: 360px;
    padding: 12px 16px;
    border-radius: var(--radius-md);
    background: var(--surface-raised);
    color: var(--ink-2);
    font-size: var(--text-sm);
  }
</style>
