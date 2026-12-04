<script lang="ts">
  import { formatClock } from '../data/time'
  import type { NowInfo } from '../labels'
  import { SPEEDS } from '../state.svelte'

  interface Props {
    playing: boolean
    speed: number
    clock: number
    now: NowInfo
    isFullRange: boolean
    onToggle: () => void
    onSpeed: (speed: number) => void
    onReset: () => void
  }

  let { playing, speed, clock, now, isFullRange, onToggle, onSpeed, onReset }: Props = $props()
</script>

<div class="transport">
  <button class="play" onclick={onToggle} aria-label={playing ? 'Pause' : 'Lecture'}>
    <span aria-hidden="true">{playing ? '❚❚' : '▶'}</span>
  </button>
  <div class="speeds" role="group" aria-label="Vitesse">
    {#each SPEEDS as option (option)}
      <button aria-pressed={speed === option} class:on={speed === option} onclick={() => onSpeed(option)}>
        ×{option.toString().replace('.', ',')}
      </button>
    {/each}
  </div>
  <p class="now" aria-live="off">
    <span class="clock num">{formatClock(clock)}</span>
    {#if now.kind === 'track'}
      <span class="note" aria-hidden="true">♪</span>
      <span class="track">{now.track}</span>
      <span class="by">· {now.artist}</span>
    {:else if now.kind === 'silence'}
      <span class="by">silence</span>
    {:else if now.kind === 'hour'}
      <span class="by">à cette heure, le plus souvent :</span>
      <span class="track">{now.artist}</span>
    {/if}
  </p>
  {#if !isFullRange}
    <button class="reset" onclick={onReset}>Tout afficher</button>
  {/if}
</div>

<style>
  .transport {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 34px;
  }

  .play {
    width: 34px;
    height: 34px;
    flex: none;
    border: 0;
    border-radius: 50%;
    background: var(--moon);
    color: var(--night);
    font-size: 11px;
    cursor: pointer;
    box-shadow: 0 0 24px rgba(243, 231, 196, 0.35);
  }

  .speeds {
    display: inline-flex;
    gap: 2px;
  }

  .speeds button,
  .reset {
    padding: 3px 8px;
    border: 1px solid transparent;
    border-radius: 999px;
    background: transparent;
    color: var(--ink-3);
    font-size: var(--text-xs);
    cursor: pointer;
  }

  .speeds button.on {
    border-color: var(--hairline-strong);
    color: var(--ink);
  }

  .reset {
    margin-left: auto;
    border-color: var(--hairline-strong);
    color: var(--ink-2);
  }

  .now {
    display: flex;
    align-items: baseline;
    gap: 8px;
    min-width: 0;
    margin: 0;
    overflow: hidden;
    white-space: nowrap;
    font-size: var(--text-sm);
  }

  .now .clock {
    font-family: var(--font-display);
    font-size: 1.35rem;
    color: var(--moon);
  }

  .note {
    color: var(--moon);
  }

  .track {
    overflow: hidden;
    text-overflow: ellipsis;
    color: var(--ink);
  }

  .by {
    color: var(--ink-3);
  }

  @media (max-width: 960px) {
    .transport {
      flex-wrap: wrap;
    }
  }
</style>
