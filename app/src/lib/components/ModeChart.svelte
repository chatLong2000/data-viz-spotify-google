<script lang="ts">
  import { scaleLinear } from 'd3'
  import { RAREFACTION_SAMPLE, STILL, type ContextStat } from '../data/aggregate'
  import { contextLabel, formatInt, formatSeconds, percent } from '../labels'
  import { metricDomain, orderContexts } from '../viz/contexts'

  interface Props {
    stats: ContextStat[]
    modes: string[]
    selected: number | null
    onSelect: (context: number) => void
  }

  let { stats, modes, selected, onSelect }: Props = $props()

  const WIDTH = 340
  const LABEL_W = 100
  const ROW_H = 24
  const HEAD_H = 30
  const COL_GAP = 10
  const LOW_N = 100

  type Metric = { key: 'skipRate' | 'medianSeconds' | 'diversity'; label: string; format: (v: number) => string }
  const METRICS: Metric[] = [
    { key: 'skipRate', label: 'Passés', format: percent },
    { key: 'medianSeconds', label: 'Écoute médiane', format: formatSeconds },
    { key: 'diversity', label: 'Diversité', format: (v) => v.toFixed(1).replace('.', ',') },
  ]
  const colW = (WIDTH - LABEL_W - COL_GAP * (METRICS.length - 1)) / METRICS.length

  const rows = $derived(orderContexts(stats))
  const reference = $derived(stats.find((s) => s.context === STILL) ?? null)
  // points alignés : la position encode la valeur, l'axe n'a pas besoin de partir de zéro
  const scales = $derived(
    METRICS.map((m) =>
      scaleLinear()
        .domain(metricDomain(stats.map((s) => s[m.key])))
        .nice(3)
        .range([6, colW - 6]),
    ),
  )
  const height = $derived(HEAD_H + rows.length * ROW_H + 6)
  let hovered = $state<number | null>(null)

  function onKey(event: KeyboardEvent, context: number) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onSelect(context)
    }
  }
</script>

{#if rows.length === 0}
  <p class="hint">Pas assez d'écoutes localisées dans cette sélection (≥ 30 par contexte).</p>
{:else}
  <svg viewBox="0 0 {WIDTH} {height}" role="group" aria-label="Comparaison des habitudes d'écoute selon le contexte de déplacement">
    {#each METRICS as metric, c (metric.key)}
      {@const x0 = LABEL_W + c * (colW + COL_GAP)}
      <g transform="translate({x0} 0)">
        <text class="head" x={colW / 2} y="9" text-anchor="middle">{metric.label}</text>
        <line class="axis" x1="0" x2={colW} y1={HEAD_H - 6} y2={HEAD_H - 6} />
        {#each scales[c].domain() as tick, t (t)}
          <text class="tick num" x={scales[c](tick)} y={HEAD_H - 9} text-anchor={t === 0 ? 'start' : 'end'}>{metric.format(tick)}</text>
        {/each}
        {#if reference}
          <line class="ref" x1={scales[c](reference[metric.key])} x2={scales[c](reference[metric.key])} y1={HEAD_H - 6} y2={height - 4} />
        {/if}
      </g>
    {/each}
    {#each rows as row, r (row.context)}
      {@const y = HEAD_H + r * ROW_H + ROW_H / 2}
      {@const active = selected === row.context}
      <g
        class="row"
        class:active
        class:dim={selected !== null && !active}
        role="button"
        tabindex="0"
        aria-pressed={active}
        aria-label="{contextLabel(row.context, modes)} : {formatInt(row.plays)} écoutes, {percent(row.skipRate)} passées, écoute médiane {formatSeconds(row.medianSeconds)}, diversité {row.diversity.toFixed(1)}"
        onclick={() => onSelect(row.context)}
        onkeydown={(e) => onKey(e, row.context)}
        onpointerenter={() => (hovered = row.context)}
        onpointerleave={() => (hovered = null)}
      >
        <rect class="band" class:show={hovered === row.context || active} x="0" y={y - ROW_H / 2 + 1} width={WIDTH} height={ROW_H - 2} rx="5" />
        <text class="label" x="6" {y} dy="0.35em">{contextLabel(row.context, modes)}</text>
        <text class="n num" x={LABEL_W - 6} {y} dy="0.35em" text-anchor="end">{formatInt(row.plays)}</text>
        {#each METRICS as metric, c (metric.key)}
          {@const cx = LABEL_W + c * (colW + COL_GAP) + scales[c](row[metric.key])}
          <circle class="dot" class:hollow={row.plays < LOW_N} {cx} cy={y} r="4.5" />
          {#if hovered === row.context || active}
            <text class="value num" x={cx} y={y - 8} text-anchor="middle">{metric.format(row[metric.key])}</text>
          {/if}
        {/each}
      </g>
    {/each}
  </svg>
  <p class="hint">
    Ligne pointillée : valeur « à l'arrêt ». Diversité : artistes distincts attendus sur {RAREFACTION_SAMPLE} écoutes
    (raréfaction). ○ moins de {LOW_N} écoutes. Cliquer une ligne filtre toutes les vues.
  </p>
{/if}

<style>
  svg {
    display: block;
    width: 100%;
    height: auto;
    overflow: visible;
  }

  .head {
    font-size: 10px;
    font-weight: 600;
    fill: var(--ink-3);
    letter-spacing: 0.04em;
  }

  .tick {
    font-size: 8px;
    fill: var(--ink-4);
  }

  .axis {
    stroke: var(--hairline-strong);
  }

  .ref {
    stroke: var(--ink-4);
    stroke-dasharray: 2 3;
  }

  .row {
    cursor: pointer;
    outline: none;
  }

  .row.dim {
    opacity: 0.4;
  }

  .row:focus-visible .band {
    opacity: 1;
    stroke: var(--moon);
  }

  .band {
    fill: rgba(255, 255, 255, 0.05);
    opacity: 0;
    transition: opacity var(--duration-fast);
  }

  .band.show {
    opacity: 1;
  }

  .label {
    font-size: 11.5px;
    fill: var(--ink);
  }

  .n {
    font-size: 9.5px;
    fill: var(--ink-3);
  }

  .dot {
    fill: var(--ink);
    stroke: var(--surface-solid);
    stroke-width: 2;
  }

  .dot.hollow {
    fill: var(--surface-solid);
    stroke: var(--ink-2);
    stroke-width: 1.5;
  }

  .row.active .dot:not(.hollow) {
    fill: var(--moon);
  }

  .value {
    font-size: 9.5px;
    fill: var(--ink);
    paint-order: stroke;
    stroke: var(--surface-solid);
    stroke-width: 3px;
  }

  .hint {
    margin-top: 6px;
    line-height: 1.4;
  }
</style>
