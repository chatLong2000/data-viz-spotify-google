<script lang="ts">
  import type { HoverInfo } from '../state.svelte'

  interface Props {
    info: HoverInfo
  }

  let { info }: Props = $props()

  // l'infobulle reste dans la fenêtre, même près des bords
  const OFFSET = 14
  const MAX_WIDTH = 280
  const MAX_HEIGHT = 140
  const left = $derived(Math.min(info.x + OFFSET, window.innerWidth - MAX_WIDTH))
  const top = $derived(Math.min(info.y + OFFSET, window.innerHeight - MAX_HEIGHT))
</script>

<div class="tooltip" role="tooltip" style="left: {left}px; top: {top}px">
  <strong>{info.title}</strong>
  {#each info.lines as line, i (i)}
    <span>{line}</span>
  {/each}
</div>

<style>
  .tooltip {
    position: fixed;
    z-index: 60;
    display: grid;
    gap: 2px;
    max-width: 268px;
    padding: 10px 12px;
    border: 1px solid var(--hairline-strong);
    border-radius: var(--radius-md);
    background: var(--surface-raised);
    box-shadow: 0 12px 30px -10px rgba(0, 0, 0, 0.8);
    font-size: var(--text-xs);
    color: var(--ink-2);
    pointer-events: none;
  }

  .tooltip strong {
    margin-bottom: 2px;
    font-size: var(--text-sm);
    font-weight: 500;
    color: var(--ink);
  }
</style>
