<script lang="ts">
  import type { ArtistTotal } from '../data/aggregate'
  import { formatDuration } from '../data/time'
  import { MAX_PICKED, OTHER_COLOR, SLOT_COLORS, pickedOutside, type Picked } from '../viz/palette'

  interface Props {
    top: ArtistTotal[]
    names: string[]
    picked: Picked
    onToggle: (artist: number) => void
  }

  let { top, names, picked, onToggle }: Props = $props()

  const max = $derived(top[0]?.seconds ?? 1)
  const full = $derived(picked.every((a) => a !== null))
  const absentPicked = $derived(pickedOutside(picked, top))
</script>

<ol class="artists">
  {#each top as row (row.artist)}
    {@const slot = picked.indexOf(row.artist)}
    {@const color = slot >= 0 ? SLOT_COLORS[slot] : OTHER_COLOR}
    <li>
      <button
        class="row"
        class:picked={slot >= 0}
        aria-pressed={slot >= 0}
        disabled={slot < 0 && full}
        title={slot < 0 && full ? `Retirez un artiste suivi pour en choisir un autre (max. ${MAX_PICKED})` : ''}
        onclick={() => onToggle(row.artist)}
      >
        <span class="swatch" style="--c: {color}" aria-hidden="true"></span>
        <span class="name">{names[row.artist]}</span>
        <span class="bar" aria-hidden="true"><span style="width: {(row.seconds / max) * 100}%; --c: {slot >= 0 ? color : 'var(--ink-4)'}"></span></span>
        <span class="value num">{formatDuration(row.seconds / 3600)}</span>
      </button>
    </li>
  {/each}
</ol>
{#if absentPicked.length}
  <p class="hint">
    Suivis mais absents de ce top :
    {#each absentPicked as { artist, slot } (artist)}
      <button class="chip" onclick={() => onToggle(artist)} style="--c: {SLOT_COLORS[slot]}">{names[artist]} ×</button>
    {/each}
  </p>
{/if}
<p class="hint">Choisissez jusqu'à {MAX_PICKED} artistes : ils prennent une couleur fixe sur la carte et dans les comètes.</p>

<style>
  .artists {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 2px;
  }

  .row {
    width: 100%;
    display: grid;
    grid-template-columns: 12px minmax(0, 1fr) 72px 52px;
    align-items: center;
    gap: 8px;
    padding: 5px 6px;
    border: 0;
    border-radius: var(--radius-sm);
    background: transparent;
    text-align: left;
    cursor: pointer;
    transition: background var(--duration-fast);
  }

  .row:hover:not(:disabled) {
    background: rgba(255, 255, 255, 0.05);
  }

  .row:disabled {
    cursor: not-allowed;
  }

  .swatch {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    border: 1.5px solid var(--c);
  }

  .picked .swatch {
    background: var(--c);
    box-shadow: 0 0 10px var(--c);
  }

  .name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: var(--text-sm);
    color: var(--ink);
  }

  .bar {
    height: 4px;
    border-radius: 2px;
    background: rgba(255, 255, 255, 0.04);
    overflow: hidden;
  }

  .bar span {
    display: block;
    height: 100%;
    border-radius: 2px;
    background: var(--c);
  }

  .value {
    font-size: var(--text-xs);
    color: var(--ink-2);
    text-align: right;
  }

  .chip {
    margin-left: 4px;
    padding: 1px 8px;
    border: 1px solid var(--c);
    border-radius: 999px;
    background: transparent;
    font-size: var(--text-xs);
    cursor: pointer;
  }

  .hint {
    margin-top: 8px;
  }
</style>
