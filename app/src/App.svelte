<script lang="ts">
  import { onMount } from 'svelte'
  import Header from './lib/components/Header.svelte'
  import { filterIndices, kpis } from './lib/data/aggregate'
  import { loadDataset } from './lib/data/decode'
  import type { Dataset } from './lib/data/types'
  import { filterChips, periodLabel } from './lib/labels'
  import { app } from './lib/state.svelte'

  let ds = $state.raw<Dataset | null>(null)
  let loadError = $state<string | null>(null)

  onMount(() => {
    loadDataset()
      .then((data) => {
        app.init(data.dayCount)
        ds = data
      })
      .catch((error: unknown) => {
        loadError = error instanceof Error ? error.message : 'Erreur inconnue au chargement des données'
      })
  })

  const idx = $derived(ds ? filterIndices(ds.plays, app.filter) : null)
  const summary = $derived(ds && idx ? kpis(ds.plays, idx) : null)
  const period = $derived(ds ? periodLabel(app.range, app.fullRange, ds.firstDayMinute) : '')
  const chips = $derived(
    ds ? filterChips({ place: app.place, context: app.context, isFullRange: app.isFullRange }, ds.places, ds.meta.modes) : [],
  )
</script>

{#if loadError}
  <main class="state">
    <h1>Nocturne</h1>
    <p role="alert">{loadError}</p>
  </main>
{:else if !ds || !summary}
  <main class="state" aria-busy="true">
    <h1>Nocturne</h1>
    <p>Chargement de 5 ans d'écoutes et de déplacements…</p>
  </main>
{:else}
  <main class="layout grain">
    <section class="intro" aria-label="Présentation et indicateurs">
      <Header
        kpis={summary}
        {period}
        lens={app.lens}
        picked={app.picked}
        names={ds.meta.artists}
        {chips}
        onLens={(lens) => (app.lens = lens)}
        onClearChip={(facet) => app.clearFilter(facet)}
      />
    </section>
  </main>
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
    background: radial-gradient(120% 120% at 0% 0%, rgba(7, 8, 15, 0.85), rgba(7, 8, 15, 0) 70%);
  }
</style>
