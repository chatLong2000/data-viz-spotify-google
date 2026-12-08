<script lang="ts">
  import type { Kpis } from '../data/aggregate'
  import { formatDuration } from '../data/time'
  import { formatInt, percent, type Chip, type ChipFacet } from '../labels'
  import type { Lens } from '../state.svelte'
  import { DAY_COLOR, NIGHT_COLOR, OTHER_COLOR, SILENCE_COLOR, SLOT_COLORS, TWILIGHT_COLOR, type Picked } from '../viz/palette'

  interface Props {
    kpis: Kpis
    period: string
    lens: Lens
    picked: Picked
    names: string[]
    chips: Chip[]
    onLens: (lens: Lens) => void
    onClearChip: (facet: ChipFacet) => void
    onMethod: () => void
  }

  let { kpis, period, lens, picked, names, chips, onLens, onClearChip, onMethod }: Props = $props()

  const LENSES: { id: Lens; label: string }[] = [
    { id: 'artists', label: 'Artistes' },
    { id: 'daynight', label: 'Nuit ↔ jour' },
  ]
</script>

<header class="header">
  <p class="eyebrow">Spotify × Google Maps Timeline</p>
  <h1>Nocturne</h1>
  <p class="lede">La bande-son de ma géographie · <span class="period">{period}</span></p>

  <dl class="kpis">
    <div><dt>écoutées</dt><dd class="num">{formatDuration(kpis.hours)}</dd></div>
    <div><dt>écoutes</dt><dd class="num">{formatInt(kpis.plays)}</dd></div>
    <div><dt>en mouvement</dt><dd class="num">{percent(kpis.motionShare)}</dd></div>
    <div><dt>morceaux passés</dt><dd class="num">{percent(kpis.skipRate)}</dd></div>
    <div><dt>artistes</dt><dd class="num">{formatInt(kpis.artists)}</dd></div>
  </dl>

  <div class="controls">
    <div class="lens" role="group" aria-label="Lentille de couleur">
      {#each LENSES as option (option.id)}
        <button aria-pressed={lens === option.id} class:on={lens === option.id} onclick={() => onLens(option.id)}>{option.label}</button>
      {/each}
    </div>
    <button class="method" onclick={onMethod} aria-haspopup="dialog">Méthode</button>
  </div>

  <ul class="legend" aria-label="Légende des couleurs">
    {#if lens === 'artists'}
      {#each picked as artist, slot (slot)}
        {#if artist !== null}
          <li><span class="dot" style="--c: {SLOT_COLORS[slot]}"></span>{names[artist] ?? '—'}</li>
        {/if}
      {/each}
      <li><span class="dot" style="--c: {OTHER_COLOR}"></span>autres artistes</li>
      <li><span class="line" style="--c: {SILENCE_COLOR}"></span>trajet sans musique</li>
    {:else}
      <li class="ramp-item">
        <span class="ramp" style="--a: {NIGHT_COLOR}; --b: {TWILIGHT_COLOR}; --c: {DAY_COLOR}"></span>
        <span class="ramp-labels"><span>minuit</span><span>6 h · 18 h</span><span>midi</span></span>
      </li>
    {/if}
  </ul>

  {#if chips.length}
    <ul class="chips" aria-label="Filtres actifs">
      {#each chips as chip (chip.facet)}
        <li>
          <button onclick={() => onClearChip(chip.facet)} aria-label="Retirer le filtre {chip.label}">
            {chip.label} <span aria-hidden="true">×</span>
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</header>

<style>
  .header {
    display: grid;
    gap: 10px;
    justify-items: start;
  }

  h1 {
    margin: -4px 0 0;
    font-family: var(--font-display);
    font-weight: 400;
    font-size: var(--text-hero);
    line-height: 0.95;
    letter-spacing: -0.01em;
    color: var(--moon);
    text-shadow: 0 0 40px rgba(243, 231, 196, 0.25);
  }

  .lede {
    margin: 0;
    font-family: var(--font-display);
    font-style: italic;
    font-size: 1.15rem;
    color: var(--ink-2);
  }

  .period {
    font-style: normal;
    font-family: var(--font-ui);
    font-size: var(--text-sm);
    color: var(--ink);
  }

  .kpis {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 18px;
    margin: 4px 0 0;
  }

  .kpis div {
    display: grid;
  }

  .kpis dt {
    order: 2;
    font-size: var(--text-xs);
    color: var(--ink-3);
  }

  .kpis dd {
    margin: 0;
    font-size: 1.15rem;
    font-weight: 500;
    color: var(--ink);
  }

  .controls {
    display: flex;
    gap: 8px;
    align-items: center;
  }

  .lens {
    display: inline-flex;
    padding: 3px;
    border: 1px solid var(--hairline);
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.03);
  }

  .lens button,
  .method {
    padding: 5px 12px;
    border: 0;
    border-radius: 999px;
    background: transparent;
    color: var(--ink-2);
    font-size: var(--text-sm);
    cursor: pointer;
    transition:
      background var(--duration-fast),
      color var(--duration-fast);
  }

  .lens button.on {
    background: var(--moon);
    color: var(--night);
  }

  .method {
    border: 1px solid var(--hairline);
  }

  .lens button:not(.on):hover,
  .method:hover {
    color: var(--ink);
    background: rgba(255, 255, 255, 0.06);
  }

  .legend,
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 14px;
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: var(--text-xs);
    color: var(--ink-2);
  }

  .legend li {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  .dot {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: var(--c);
    box-shadow: 0 0 8px var(--c);
  }

  .line {
    width: 16px;
    height: 2px;
    border-radius: 1px;
    background: var(--c);
  }

  .legend .ramp-item {
    display: grid;
    gap: 3px;
  }

  .ramp {
    width: 200px;
    height: 6px;
    border-radius: 3px;
    background: linear-gradient(90deg, var(--a), var(--b) 50%, var(--c));
  }

  .ramp-labels {
    display: flex;
    justify-content: space-between;
    width: 200px;
    color: var(--ink-3);
  }

  .chips button {
    padding: 3px 10px;
    border: 1px solid var(--moon);
    border-radius: 999px;
    background: var(--moon-dim);
    color: var(--moon);
    font-size: var(--text-xs);
    cursor: pointer;
  }
</style>
