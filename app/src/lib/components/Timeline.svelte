<script lang="ts">
  import { area, brushX, curveMonotoneX, pointer, scaleLinear, select, type D3BrushEvent } from 'd3'
  import type { Journey, Range } from '../data/types'
  import { dayIndex, dayToDate, formatDay, formatDuration, isoDayToMinute } from '../data/time'
  import { formatDays } from '../labels'
  import { coverageGaps, journeyRange, movingAverage } from '../viz/timeline'

  interface Props {
    dayCount: number
    firstDayMinute: number
    dailyHours: Float32Array
    coverage: number[]
    journeys: Journey[]
    range: Range
    isFull: boolean
    onRange: (range: Range) => void
    onDay: (day: number) => void
    onReset: () => void
    onJourney: (journey: Journey) => void
    onHover: (title: string | null, lines: string[], x: number, y: number) => void
  }

  let { dayCount, firstDayMinute, dailyHours, coverage, journeys, range, isFull, onRange, onDay, onReset, onJourney, onHover }: Props = $props()

  const HEIGHT = 112
  const LANE_Y = 0
  const LANE_H = 9
  const TOP = 16
  const BOTTOM = 72
  const COV_Y = 78
  const COV_H = 7
  const AXIS_Y = 100
  const SMOOTH_DAYS = 7

  let width = $state(800)
  let brushG: SVGGElement

  const x = $derived(scaleLinear().domain([0, dayCount]).range([0, width]))
  const smooth = $derived(movingAverage(dailyHours, SMOOTH_DAYS))
  const y = $derived(scaleLinear().domain([0, Math.max(...smooth) || 1]).range([BOTTOM, TOP]))
  const areaPath = $derived(
    area<number>()
      .x((_, i) => x(i + 0.5))
      .y0(BOTTOM)
      .y1((v) => y(v))
      .curve(curveMonotoneX)(smooth) ?? '',
  )

  const years = $derived.by(() => {
    const first = dayToDate(0, firstDayMinute).getUTCFullYear()
    const last = dayToDate(dayCount - 1, firstDayMinute).getUTCFullYear()
    const ticks = []
    for (let year = first + 1; year <= last; year++) ticks.push({ year, day: dayIndex(isoDayToMinute(`${year}-01-01`), firstDayMinute) })
    return ticks
  })

  /** couverture Timeline agrégée par colonne de 2 px */
  const coverageCells = $derived.by(() => {
    const columns = Math.max(1, Math.floor(width / 2))
    return Array.from({ length: columns }, (_, c) => {
      const from = Math.floor((c / columns) * dayCount)
      const to = Math.max(from + 1, Math.floor(((c + 1) / columns) * dayCount))
      let sum = 0
      for (let d = from; d < to; d++) sum += coverage[d] ?? 0
      return { x: (c / columns) * width, w: width / columns, value: sum / (to - from) / 24 }
    })
  })

  const gaps = $derived(coverageGaps(coverage))

  const journeyMarks = $derived(
    journeys.map((j) => {
      const days = journeyRange(j, firstDayMinute)
      return { journey: j, x: x(days.from), w: Math.max(3, x(days.to + 1) - x(days.from)) }
    }),
  )

  const brush = brushX<unknown>().on('end', ended)

  function ended(event: D3BrushEvent<unknown>) {
    if (!event.sourceEvent) return
    if (!event.selection) {
      const [px] = pointer(event.sourceEvent, brushG)
      onDay(Math.max(0, Math.min(dayCount - 1, Math.floor(x.invert(px)))))
      return
    }
    const [a, b] = event.selection as [number, number]
    const from = Math.floor(x.invert(a))
    const to = Math.max(from, Math.ceil(x.invert(b)) - 1)
    onRange({ from, to })
  }

  $effect(() => {
    brush.extent([
      [0, TOP - 4],
      [width, COV_Y + COV_H + 2],
    ])
    const g = select(brushG)
    g.call(brush)
    g.on('dblclick.reset', () => onReset())
    g.on('pointermove.hover', (event: PointerEvent) => {
      const day = Math.floor(x.invert(pointer(event, brushG)[0]))
      if (day < 0 || day >= dayCount) return
      onHover(formatDay(dayToDate(day, firstDayMinute)), [
        `${formatDuration(dailyHours[day])} écoutées`,
        coverage[day] > 0 ? `Timeline : ${Math.round(coverage[day])} h couvertes` : 'Timeline : aucune donnée',
      ], event.clientX, event.clientY)
    })
    g.on('pointerleave.hover', () => onHover(null, [], 0, 0))
  })

  $effect(() => {
    const showBrush = !isFull && range.to > range.from
    brush.move(select(brushG), showBrush ? [x(range.from), x(range.to + 1)] : null)
  })
</script>

<div class="timeline" bind:clientWidth={width}>
  <svg {width} height={HEIGHT} role="group" aria-label="Frise : heures d'écoute par jour (moyenne glissante 7 jours), voyages et couverture de Google Timeline. Glisser pour sélectionner une période, cliquer pour rejouer un jour, double-cliquer pour tout réafficher.">
    <defs>
      <linearGradient id="listen-fill" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0%" style="stop-color: var(--area-top)" stop-opacity="0.55" />
        <stop offset="100%" style="stop-color: var(--area-bottom)" stop-opacity="0.05" />
      </linearGradient>
      <pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <line y2="5" style="stroke: var(--hatch)" stroke-width="1.2" />
      </pattern>
    </defs>

    {#each journeyMarks as mark (mark.journey.from)}
      <rect
        class="journey"
        x={mark.x}
        y={LANE_Y}
        width={mark.w}
        height={LANE_H}
        rx="2"
        role="button"
        tabindex="0"
        aria-label="Voyage : {mark.journey.places.join(', ') || 'destination inconnue'}, {formatDays(mark.journey.days)}"
        onclick={() => onJourney(mark.journey)}
        onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && onJourney(mark.journey)}
        onpointerenter={(e) => onHover(mark.journey.places.join(' · ') || 'Voyage', [`${formatDay(new Date(mark.journey.from))} · ${mark.journey.days} j`, `${mark.journey.km.toLocaleString('fr-CH')} km du domicile`], e.clientX, e.clientY)}
        onpointerleave={() => onHover(null, [], 0, 0)}
      />
    {/each}

    {#each gaps as gap (gap.from)}
      <rect x={x(gap.from)} y={TOP} width={x(gap.to) - x(gap.from)} height={COV_Y + COV_H - TOP} fill="url(#hatch)" opacity="0.5" />
      <text class="gap-label" x={(x(gap.from) + x(gap.to)) / 2} y={TOP + 12} text-anchor="middle">Timeline perdue</text>
    {/each}

    <path d={areaPath} fill="url(#listen-fill)" />
    <path d={areaPath} fill="none" style="stroke: var(--area-line)" stroke-opacity="0.8" stroke-width="1" />

    {#each coverageCells as cell, i (i)}
      <rect x={cell.x} y={COV_Y} width={cell.w + 0.5} height={COV_H} style:fill={cell.value > 0 ? 'var(--moon)' : 'url(#hatch)'} fill-opacity={cell.value > 0 ? 0.12 + cell.value * 0.6 : 1} />
    {/each}

    {#if isFull === false && range.from === range.to}
      <line class="day-marker" x1={x(range.from + 0.5)} x2={x(range.from + 0.5)} y1={TOP - 4} y2={COV_Y + COV_H + 2} />
    {/if}

    <g bind:this={brushG} class="brush"></g>

    {#each years as tick (tick.year)}
      <line class="year-tick" x1={x(tick.day)} x2={x(tick.day)} y1={COV_Y + COV_H + 3} y2={AXIS_Y - 6} />
      <text class="year" x={x(tick.day) + 4} y={AXIS_Y + 4}>{tick.year}</text>
    {/each}
    <text class="axis-label" x={width} y={AXIS_Y + 4} text-anchor="end">couverture Timeline ▮</text>
  </svg>
</div>

<style>
  .timeline {
    width: 100%;
    min-width: 0;
    overflow: hidden;
  }

  svg {
    display: block;
    overflow: visible;
  }

  .journey {
    fill: var(--moon);
    fill-opacity: 0.45;
    cursor: pointer;
    transition: fill-opacity var(--duration-fast);
  }

  .journey:hover,
  .journey:focus-visible {
    fill-opacity: 1;
    outline: none;
  }

  .gap-label {
    font-size: 10px;
    fill: var(--ink-3);
    font-style: italic;
  }

  .day-marker {
    stroke: var(--moon);
    stroke-width: 2;
  }

  .year-tick {
    stroke: var(--hairline-strong);
  }

  .year,
  .axis-label {
    font-size: 10px;
    fill: var(--ink-3);
  }

  .brush :global(.selection) {
    fill: var(--moon);
    fill-opacity: 0.12;
    stroke: var(--moon);
    stroke-opacity: 0.7;
  }

  .brush :global(.overlay) {
    cursor: crosshair;
  }
</style>
