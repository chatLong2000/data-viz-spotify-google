<script lang="ts">
  import { onMount } from 'svelte'
  import { loadDataset } from './lib/data/decode'
  import type { Dataset } from './lib/data/types'

  let ds = $state.raw<Dataset | null>(null)
  let loadError = $state<string | null>(null)

  onMount(() => {
    loadDataset()
      .then((data) => (ds = data))
      .catch((error: unknown) => {
        loadError = error instanceof Error ? error.message : 'Erreur inconnue au chargement des données'
      })
  })
</script>

<main class="shell">
  <h1 class="title">Nocturne</h1>
  {#if loadError}
    <p role="alert">{loadError}</p>
  {:else if ds}
    <p class="num">
      {ds.plays.length.toLocaleString('fr-CH')} écoutes, {ds.places.length} lieux, {ds.trips.length} trajets
      du {ds.meta.firstDay} au {ds.meta.lastDay}.
    </p>
  {:else}
    <p aria-live="polite">Chargement des données…</p>
  {/if}
</main>

<style>
  .shell {
    padding: var(--gutter);
  }

  .title {
    margin: 0 0 8px;
    font-family: var(--font-display);
    font-weight: 400;
    font-size: var(--text-hero);
  }
</style>
