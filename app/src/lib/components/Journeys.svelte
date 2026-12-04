<script lang="ts">
  import type { Journey } from '../data/types'
  import { formatMonthYear } from '../data/time'

  interface Props {
    journeys: Journey[]
    activeFrom: string | null
    onSelect: (journey: Journey) => void
  }

  let { journeys, activeFrom, onSelect }: Props = $props()
  const ordered = $derived([...journeys].sort((a, b) => b.from.localeCompare(a.from)))
</script>

<ul class="journeys">
  {#each ordered as journey (journey.from)}
    <li>
      <button class:active={activeFrom === journey.from} onclick={() => onSelect(journey)}>
        <span class="where">{journey.places.join(' · ') || 'Ailleurs'}</span>
        <span class="when num">{formatMonthYear(new Date(journey.from))} · {journey.days} j</span>
      </button>
    </li>
  {/each}
</ul>

<style>
  .journeys {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  button {
    display: grid;
    gap: 1px;
    padding: 6px 10px;
    border: 1px solid var(--hairline);
    border-radius: var(--radius-md);
    background: rgba(255, 255, 255, 0.02);
    text-align: left;
    cursor: pointer;
    transition: border-color var(--duration-fast), background var(--duration-fast);
  }

  button:hover {
    border-color: var(--hairline-strong);
    background: rgba(255, 255, 255, 0.05);
  }

  button.active {
    border-color: var(--moon);
    background: var(--moon-dim);
  }

  .where {
    font-size: var(--text-sm);
    color: var(--ink);
  }

  .when {
    font-size: var(--text-xs);
    color: var(--ink-3);
  }
</style>
