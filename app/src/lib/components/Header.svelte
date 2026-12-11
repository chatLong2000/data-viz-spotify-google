<script lang="ts">
  import type { Kpis } from '../data/aggregate'
  import { formatDuration } from '../data/time'
  import { formatInt, percent, type Chip, type ChipFacet } from '../labels'
  import type { Lens } from '../state.svelte'
  import type { Theme } from '../theme'
  import { DAY_COLOR, NIGHT_COLOR, OTHER_COLOR, SILENCE_COLOR, SLOT_COLORS, TWILIGHT_COLOR, type Picked } from '../viz/palette'

  interface Props {
    kpis: Kpis
    period: string
    lens: Lens
    theme: Theme
    picked: Picked
    names: string[]
    chips: Chip[]
    onLens: (lens: Lens) => void
    onTheme: () => void
    onClearChip: (facet: ChipFacet) => void
    onMethod: () => void
  }

  let { kpis, period, lens, theme, picked, names, chips, onLens, onTheme, onClearChip, onMethod }: Props = $props()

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
    <button
      class="theme"
      role="switch"
      aria-checked={theme === 'light'}
      aria-label="Thème clair"
      title={theme === 'light' ? 'Passer en thème sombre' : 'Passer en thème clair'}
      onclick={onTheme}
    >
      <svg class="icon moon" viewBox="0 0 16 16" aria-hidden="true">
        <path d="M10.6 11.9A5.4 5.4 0 0 1 6.1 2.4a5.6 5.6 0 1 0 7.5 7.5 5.4 5.4 0 0 1-3 2Z" />
      </svg>
      <svg class="icon sun" viewBox="0 0 16 16" aria-hidden="true">
        <circle cx="8" cy="8" r="3" />
        <path d="M8 1v2M8 13v2M1 8h2M13 8h2M3 3l1.4 1.4M11.6 11.6 13 13M3 13l1.4-1.4M11.6 4.4 13 3" />
      </svg>
      <span class="knob" aria-hidden="true"></span>
    </button>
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
    text-shadow: 0 0 40px var(--moon-glow);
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
    background: var(--tint);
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

  /* interrupteur de thème : la pastille glisse de la lune (sombre) au soleil (clair) */
  .theme {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: space-between;
    width: 58px;
    height: 30px;
    padding: 0 8px;
    border: 1px solid var(--hairline);
    border-radius: 999px;
    background: var(--tint);
    cursor: pointer;
    transition: background var(--duration-fast);
  }

  .theme:hover {
    background: var(--tint-strong);
  }

  .icon {
    position: relative;
    z-index: 1;
    width: 13px;
    height: 13px;
    transition: color var(--duration-normal) var(--ease-out);
  }

  .moon {
    fill: currentColor;
  }

  .sun {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.5;
    stroke-linecap: round;
  }

  .sun circle {
    fill: currentColor;
    stroke: none;
  }

  /* l'icône sous la pastille prend la couleur du fond, l'autre reste discrète */
  .theme[aria-checked='false'] .moon,
  .theme[aria-checked='true'] .sun {
    color: var(--night);
  }

  .theme[aria-checked='false'] .sun,
  .theme[aria-checked='true'] .moon {
    color: var(--ink-3);
  }

  .knob {
    position: absolute;
    top: 3px;
    left: 3px;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    background: var(--moon);
    box-shadow: 0 0 12px var(--moon-glow);
    transition: transform var(--duration-normal) var(--ease-out);
  }

  .theme[aria-checked='true'] .knob {
    transform: translateX(28px);
  }

  .lens button:not(.on):hover,
  .method:hover {
    color: var(--ink);
    background: var(--tint-strong);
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
