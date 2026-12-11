<script lang="ts">
  import { onMount } from 'svelte'
  import type MapViewType from './lib/components/MapView.svelte'
  import ArtistList from './lib/components/ArtistList.svelte'
  import Header from './lib/components/Header.svelte'
  import Journeys from './lib/components/Journeys.svelte'
  import MethodPanel from './lib/components/MethodPanel.svelte'
  import ModeChart from './lib/components/ModeChart.svelte'
  import Timeline from './lib/components/Timeline.svelte'
  import Tooltip from './lib/components/Tooltip.svelte'
  import Transport from './lib/components/Transport.svelte'
  import Vinyl from './lib/components/Vinyl.svelte'
  import {
    artistTotals,
    clockMatrix,
    contextStats,
    filterIndices,
    kpis,
    placeStats,
    playAt,
    topArtistAtHour,
    topArtists,
    tripsInRange,
    type PlaceStat,
  } from './lib/data/aggregate'
  import { loadDataset } from './lib/data/decode'
  import type { Dataset, Journey, Range, Trip } from './lib/data/types'
  import { describeNow, filterChips, periodLabel, placeHoverLines, placeLabel } from './lib/labels'
  import { app } from './lib/state.svelte'
  import { applyTheme, browserStorage, saveTheme } from './lib/theme'
  import { homeBounds, padBbox, tripsBounds } from './lib/viz/bounds'
  import type { Halo } from './lib/viz/layers'
  import { SILENCE_COLOR, artistColor, cachedRgb, nightDayRgb, type RGB } from './lib/viz/palette'
  import { journeyRange, replayClock } from './lib/viz/timeline'

  const EMPTY = new Uint32Array()
  /** durée de la traîne des comètes, en secondes du jour */
  const TRAIL_SECONDS = 25 * 60
  /** pas maximal de l'horloge, pour ne pas sauter après un onglet en arrière-plan */
  const MAX_FRAME_SECONDS = 0.1
  const TOP_ARTISTS = 10
  /** marge autour d'un jour rejoué ou d'un voyage, en degrés */
  const FLY_PADDING_DEG = 0.15
  const SECONDS_PER_HOUR = 3600

  let ds = $state.raw<Dataset | null>(null)
  let loadError = $state<string | null>(null)
  // la carte (MapLibre et deck.gl, ~450 ko) se charge en parallèle des données, hors du bundle initial
  let MapView = $state.raw<typeof MapViewType | null>(null)
  let mapLoadError = $state(false)
  let activeJourney = $state<string | null>(null)
  let methodOpen = $state(false)

  onMount(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) app.playing = false
    import('./lib/components/MapView.svelte')
      .then((module) => (MapView = module.default))
      .catch(() => (mapLoadError = true))
    loadDataset()
      .then((data) => {
        app.init(data.dayCount)
        ds = data
      })
      .catch((error: unknown) => {
        loadError = error instanceof Error ? error.message : 'Erreur inconnue au chargement des données'
      })

    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(MAX_FRAME_SECONDS, (now - last) / 1000)
      last = now
      if (ds) app.advance(dt)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  })

  // thème : jetons CSS du document et choix mémorisé pour la prochaine visite
  $effect(() => {
    applyTheme(document, app.theme)
    saveTheme(browserStorage(), app.theme)
  })

  // agrégats croisés : chaque vue ignore sa propre facette
  const idx = $derived(ds ? filterIndices(ds.plays, app.filter) : EMPTY)
  const idxPlaces = $derived(ds ? filterIndices(ds.plays, app.filter, 'place') : EMPTY)
  const idxContexts = $derived(ds ? filterIndices(ds.plays, app.filter, 'context') : EMPTY)
  const summary = $derived(ds ? kpis(ds.plays, idx) : null)
  const clockData = $derived(ds ? clockMatrix(ds.plays, idx) : null)
  const contexts = $derived(ds ? contextStats(ds.plays, idxContexts) : [])
  const top = $derived(ds ? topArtists(artistTotals(ds.plays, idx, ds.meta.artists.length), TOP_ARTISTS) : [])
  const stats = $derived(ds ? placeStats(ds.plays, idxPlaces) : new Map<number, PlaceStat>())
  const trips = $derived(ds ? tripsInRange(ds.trips, app.filter) : [])
  const period = $derived(ds ? periodLabel(app.range, app.fullRange, ds.firstDayMinute) : '')
  const chips = $derived(
    ds ? filterChips({ place: app.place, context: app.context, isFullRange: app.isFullRange }, ds.places, ds.meta.modes) : [],
  )
  const initialBounds = $derived(homeBounds(ds?.places ?? []))
  const hour = $derived(Math.floor(app.clock / SECONDS_PER_HOUR))
  const nowPlaying = $derived(ds && app.isReplay ? playAt(ds.plays, idx, app.range.from, app.clock) : -1)
  const hourTop = $derived(ds && !app.isReplay ? topArtistAtHour(ds.plays, idx, hour * SECONDS_PER_HOUR) : null)
  const now = $derived(ds ? describeNow(app.isReplay, nowPlaying, hourTop?.artist ?? null, ds.plays, ds.meta) : { kind: 'none' as const })

  // couleurs : la couleur suit l'artiste, ou l'heure avec la lentille nuit ↔ jour
  const SILENCE = cachedRgb(SILENCE_COLOR)
  const haloColor = $derived((stat: PlaceStat): RGB =>
    app.lens === 'artists' ? cachedRgb(artistColor(stat.top[0]?.artist ?? -1, app.picked)) : nightDayRgb(stat.meanHour * 3600),
  )
  const vertexColor = $derived((trip: Trip, vertex: number, absSec: number): RGB => {
    if (trip.artist[vertex] < 0) return SILENCE
    return app.lens === 'artists' ? cachedRgb(artistColor(trip.artist[vertex], app.picked)) : nightDayRgb(absSec)
  })
  const colorKey = $derived(app.picked.join(','))

  function hover(title: string | null, lines: string[], x: number, y: number) {
    app.hover = title ? { title, lines, x, y } : null
  }

  function hoverHalo(halo: Halo | null, x: number, y: number) {
    if (!halo || !ds) return hover(null, [], 0, 0)
    hover(placeLabel(halo.place.label, halo.place.id), placeHoverLines(halo.stat, ds.meta.artists), x, y)
  }

  function selectJourney(journey: Journey) {
    if (!ds) return
    activeJourney = journey.from
    app.setRange(journeyRange(journey, ds.firstDayMinute))
    app.fly(padBbox(journey.bbox, FLY_PADDING_DEG))
  }

  function selectRange(range: Range) {
    activeJourney = null
    app.setRange(range)
  }

  /** Rejoue un jour : la carte cadre ses trajets et l'horloge part juste avant le premier. */
  function replayDay(day: number) {
    if (!ds) return
    activeJourney = null
    app.setRange({ from: day, to: day })
    const dayTrips = ds.trips.filter((t) => t.day === day)
    const bounds = tripsBounds(dayTrips)
    if (bounds) app.fly(padBbox(bounds, FLY_PADDING_DEG))
    const start = replayClock(dayTrips)
    if (start !== null) app.clock = start
    app.playing = true
  }

  function resetView() {
    activeJourney = null
    app.resetRange()
    app.fly(initialBounds)
  }

  function onKeydown(event: KeyboardEvent) {
    if (event.key === ' ' && event.target === document.body) {
      event.preventDefault()
      app.togglePlaying()
    }
    if (event.key === 'Escape') app.hover = null
  }
</script>

<svelte:window onkeydown={onKeydown} />

{#if loadError}
  <main class="state">
    <h1>Bande-son</h1>
    <p role="alert">{loadError}</p>
  </main>
{:else if !ds || !summary || !clockData}
  <main class="state" aria-busy="true">
    <h1>Bande-son</h1>
    <p>Chargement de 5 ans d'écoutes et de déplacements…</p>
  </main>
{:else}
  {#if MapView}
    <MapView
      places={ds.places}
      {stats}
      {trips}
      clock={app.clock}
      trail={TRAIL_SECONDS}
      replay={app.isReplay}
      selectedPlace={app.place}
      {colorKey}
      lens={app.lens}
      {haloColor}
      {vertexColor}
      flyTo={app.flyTo}
      {initialBounds}
      theme={app.theme}
      onHover={hoverHalo}
      onSelect={(id) => app.togglePlace(id)}
    />
  {:else if mapLoadError}
    <p class="map-fallback" role="status">La carte n'a pas pu être chargée. Les autres vues restent utilisables.</p>
  {/if}

  <main class="layout grain">
    <section class="intro" aria-label="Présentation et indicateurs">
      <Header
        kpis={summary}
        {period}
        lens={app.lens}
        theme={app.theme}
        picked={app.picked}
        names={ds.meta.artists}
        {chips}
        onLens={(lens) => (app.lens = lens)}
        onTheme={() => app.toggleTheme()}
        onClearChip={(facet) => (facet === 'range' ? resetView() : app.clearFilter(facet))}
        onMethod={() => (methodOpen = true)}
      />
    </section>

    <aside class="rail glass" aria-label="Vues coordonnées">
      <section>
        <p class="eyebrow">Rythme</p>
        <h2 class="section-title">Horloge d'écoute</h2>
        <Vinyl data={clockData} clock={app.clock} caption={app.isReplay ? 'replay' : 'journée type'} onScrub={(s) => (app.clock = s)} onHover={hover} />
      </section>
      <section>
        <p class="eyebrow">Contextes</p>
        <h2 class="section-title">En mouvement ou à l'arrêt ?</h2>
        <ModeChart stats={contexts} modes={ds.meta.modes} selected={app.context} onSelect={(c) => app.toggleContext(c)} />
      </section>
      <section>
        <p class="eyebrow">Artistes</p>
        <h2 class="section-title">Les plus écoutés ici</h2>
        <ArtistList {top} names={ds.meta.artists} picked={app.picked} onToggle={(a) => app.toggleArtist(a)} />
      </section>
      <section>
        <p class="eyebrow">Voyages</p>
        <h2 class="section-title">Ailleurs</h2>
        <Journeys journeys={ds.meta.journeys} activeFrom={activeJourney} onSelect={selectJourney} />
      </section>
    </aside>

    <section class="bottom glass" aria-label="Frise temporelle et lecture">
      <Transport
        playing={app.playing}
        speed={app.speed}
        clock={app.clock}
        {now}
        isFullRange={app.isFullRange}
        onToggle={() => app.togglePlaying()}
        onSpeed={(speed) => (app.speed = speed)}
        onReset={resetView}
      />
      <Timeline
        dayCount={ds.dayCount}
        firstDayMinute={ds.firstDayMinute}
        dailyHours={ds.dailyHours}
        coverage={ds.meta.coverage}
        journeys={ds.meta.journeys}
        range={app.range}
        isFull={app.isFullRange}
        onRange={selectRange}
        onDay={replayDay}
        onReset={resetView}
        onJourney={selectJourney}
        onHover={hover}
      />
    </section>
  </main>

  {#if app.hover}
    <Tooltip info={app.hover} />
  {/if}
  <MethodPanel open={methodOpen} matchRate={ds.meta.matchRate} onClose={() => (methodOpen = false)} />
{/if}

<style>
  .state {
    display: grid;
    place-content: center;
    min-height: 100vh;
    text-align: center;
    color: var(--ink-2);
  }

  .state h1 {
    margin: 0;
    font-family: var(--font-display);
    font-weight: 400;
    font-size: var(--text-hero);
    color: var(--moon);
  }

  .map-fallback {
    position: fixed;
    top: 50%;
    left: 40%;
    margin: 0;
    color: var(--ink-3);
    font-size: var(--text-sm);
  }

  .layout {
    position: fixed;
    inset: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr) var(--rail-width);
    grid-template-rows: auto minmax(0, 1fr) auto;
    gap: var(--gutter);
    padding: var(--gutter);
    pointer-events: none;
  }

  .intro {
    grid-column: 1;
    grid-row: 1;
    max-width: 560px;
    padding: 8px 8px 24px;
    pointer-events: auto;
    background: radial-gradient(120% 120% at 0% 0%, var(--scrim), var(--scrim-clear) 70%);
  }

  .rail {
    grid-column: 2;
    grid-row: 1 / 3;
    display: grid;
    align-content: start;
    overflow-y: auto;
    padding: 6px 18px;
    pointer-events: auto;
    scrollbar-width: thin;
    scrollbar-color: var(--ink-4) transparent;
  }

  .rail section {
    display: grid;
    gap: 8px;
    padding: 16px 0;
    border-bottom: 1px solid var(--hairline);
  }

  .rail section:last-child {
    border-bottom: 0;
  }

  .bottom {
    min-width: 0;
    grid-column: 1 / 3;
    grid-row: 3;
    display: grid;
    gap: 6px;
    padding: 12px 18px 10px;
    pointer-events: auto;
  }

  @media (max-width: 960px) {
    :global(body) {
      overflow: auto;
    }

    :global(.map) {
      position: absolute !important;
      height: 64vh;
    }

    .layout {
      position: relative;
      display: block;
      padding: 0 var(--gutter) var(--gutter);
      margin-top: 64vh;
    }

    .intro {
      position: absolute;
      top: calc(-64vh + 8px);
      left: var(--gutter);
      right: var(--gutter);
    }

    .rail,
    .bottom {
      margin-top: var(--gutter);
      overflow: visible;
    }
  }
</style>
