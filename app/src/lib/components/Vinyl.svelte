<script lang="ts">
  import { arc } from 'd3'
  import type { ClockData } from '../data/aggregate'
  import { WEEKDAYS, formatClock, formatDuration } from '../data/time'
  import { motionDomain as domainOf, peakCell, secondsAt, stepClock } from '../viz/clock'
  import { MOTION_RAMP, listenColor } from '../viz/palette'
  import { percent } from '../labels'

  interface Props {
    data: ClockData
    clock: number
    caption: string
    onScrub: (seconds: number) => void
    onHover: (title: string | null, lines: string[], x: number, y: number) => void
  }

  let { data, clock, caption, onScrub, onHover }: Props = $props()

  const SIZE = 360
  const C = SIZE / 2
  const LABEL_R = 46
  const RING_IN = 54
  const RING_OUT = 124
  const RING_GAP = 1.4
  const SECTOR_GAP = 0.012
  const MOTION_BASE = 131
  const MOTION_MAX = 26
  const TICK_R = 168
  const HOUR = (2 * Math.PI) / 24
  const ringWidth = (RING_OUT - RING_IN) / 7

  const max = $derived(Math.max(1, ...data.listen))
  /** domaine des barres « en mouvement », rappelé par le cercle pointillé */
  const motionDomain = $derived(domainOf(data.motionShare))
  const cellArc = arc()
  const cells = $derived(
    Array.from({ length: 7 * 24 }, (_, i) => {
      const weekday = Math.floor(i / 24)
      const hour = i % 24
      const value = data.listen[i]
      const inner = RING_IN + weekday * ringWidth
      return {
        weekday,
        hour,
        value,
        // échelle linéaire : la luminosité suit directement le temps d'écoute
        fill: value > 0 ? listenColor(value / max) : 'transparent',
        d: cellArc({
          innerRadius: inner + RING_GAP / 2,
          outerRadius: inner + ringWidth - RING_GAP / 2,
          startAngle: hour * HOUR + SECTOR_GAP,
          endAngle: (hour + 1) * HOUR - SECTOR_GAP,
        }) ?? '',
      }
    }),
  )
  const motionBars = $derived(
    Array.from(data.motionShare, (share, hour) => ({
      hour,
      share,
      d: Number.isNaN(share)
        ? ''
        : cellArc({
            innerRadius: MOTION_BASE,
            outerRadius: MOTION_BASE + Math.max(1, (share / motionDomain) * MOTION_MAX),
            startAngle: hour * HOUR + 0.05,
            endAngle: (hour + 1) * HOUR - 0.05,
          }) ?? '',
    })),
  )
  const needleAngle = $derived((clock / 86_400) * 360)

  const peak = $derived(peakCell(data.listen))

  let svg: SVGSVGElement
  let dragging = false

  function angleToSeconds(event: PointerEvent): number {
    const rect = svg.getBoundingClientRect()
    return secondsAt(event.clientX - rect.left - rect.width / 2, event.clientY - rect.top - rect.height / 2)
  }

  function scrubStart(event: PointerEvent) {
    dragging = true
    svg.setPointerCapture(event.pointerId)
    onScrub(angleToSeconds(event))
  }

  function scrubMove(event: PointerEvent) {
    if (dragging) onScrub(angleToSeconds(event))
    else hoverAt(event)
  }

  /** Survol en coordonnées polaires : un seul écouteur pour les 168 cellules et 24 barres. */
  function hoverAt(event: PointerEvent) {
    const rect = svg.getBoundingClientRect()
    const scale = SIZE / rect.width
    const dx = (event.clientX - rect.left) * scale - C
    const dy = (event.clientY - rect.top) * scale - C
    const r = Math.hypot(dx, dy)
    const hour = Math.floor(((Math.atan2(dx, -dy) / (2 * Math.PI) + 1) % 1) * 24)
    if (r >= RING_IN && r < RING_OUT) {
      const weekday = Math.floor((r - RING_IN) / ringWidth)
      hoverCell(event, cells[weekday * 24 + hour])
    } else if (r >= MOTION_BASE && r <= MOTION_BASE + MOTION_MAX && !Number.isNaN(data.motionShare[hour])) {
      hoverMotion(event, motionBars[hour])
    } else {
      onHover(null, [], 0, 0)
    }
  }

  function scrubEnd(event: PointerEvent) {
    dragging = false
    svg.releasePointerCapture(event.pointerId)
  }

  function onKey(event: KeyboardEvent) {
    const step = event.shiftKey ? 3600 : 900
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') onScrub(stepClock(clock, step))
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') onScrub(stepClock(clock, -step))
    else return
    event.preventDefault()
  }

  function hoverCell(event: PointerEvent, cell: (typeof cells)[number]) {
    onHover(`${WEEKDAYS[cell.weekday]} · ${cell.hour} h – ${cell.hour + 1} h`, [`${formatDuration(cell.value / 3600)} d'écoute`], event.clientX, event.clientY)
  }

  function hoverMotion(event: PointerEvent, bar: (typeof motionBars)[number]) {
    onHover(`${bar.hour} h – ${bar.hour + 1} h`, [`${percent(bar.share)} de l'écoute localisée en mouvement`], event.clientX, event.clientY)
  }
</script>

<figure class="vinyl">
  <svg
    bind:this={svg}
    viewBox="0 0 {SIZE} {SIZE}"
    role="slider"
    tabindex="0"
    aria-label="Horloge d'écoute : anneaux = jours de la semaine (lundi au centre), secteurs = heures. Pic : {WEEKDAYS[peak.weekday]} vers {peak.hour} h. Flèches pour déplacer l'aiguille."
    aria-valuemin={0}
    aria-valuemax={86400}
    aria-valuenow={Math.round(clock)}
    aria-valuetext={formatClock(clock)}
    onpointerdown={scrubStart}
    onpointermove={scrubMove}
    onpointerup={scrubEnd}
    onpointerleave={() => onHover(null, [], 0, 0)}
    onkeydown={onKey}
  >
    <defs>
      <radialGradient id="vinyl-sheen" cx="50%" cy="50%" r="50%">
        <stop offset="0%" style="stop-color: var(--vinyl-center)" />
        <stop offset="100%" style="stop-color: var(--vinyl-edge)" />
      </radialGradient>
    </defs>
    <circle cx={C} cy={C} r={RING_OUT + 2} fill="url(#vinyl-sheen)" />
    {#each Array.from({ length: 8 }, (_, i) => RING_IN + i * ringWidth) as r (r)}
      <circle cx={C} cy={C} {r} fill="none" style="stroke: var(--vinyl-groove)" />
    {/each}
    <g transform="translate({C} {C})">
      {#each cells as cell (cell.weekday * 24 + cell.hour)}
        <path class="cell" d={cell.d} fill={cell.fill} />
      {/each}
      <circle r={MOTION_BASE + MOTION_MAX} fill="none" style="stroke: var(--hairline-strong)" stroke-dasharray="2 3" />
      <text class="domain" x={Math.sin(1.5 * HOUR) * (MOTION_BASE + MOTION_MAX + 7)} y={-Math.cos(1.5 * HOUR) * (MOTION_BASE + MOTION_MAX + 7)} text-anchor="middle">{percent(motionDomain)}</text>
      {#each motionBars as bar (bar.hour)}
        {#if bar.d}
          <path class="cell" d={bar.d} fill={MOTION_RAMP[3]} />
        {/if}
      {/each}
      {#each [0, 3, 6, 9, 12, 15, 18, 21] as h (h)}
        <text
          class="tick"
          x={Math.sin(h * HOUR) * TICK_R}
          y={-Math.cos(h * HOUR) * TICK_R}
          dy="0.35em"
          text-anchor="middle">{h} h</text
        >
      {/each}
      <g style="transform: rotate({needleAngle}deg)" class="needle">
        <line y1={-LABEL_R} y2={-(MOTION_BASE + MOTION_MAX + 4)} />
        <circle cy={-(MOTION_BASE + MOTION_MAX + 4)} r="3.5" />
      </g>
      <circle class="label" r={LABEL_R} />
      <text class="clock num" y="2">{formatClock(clock)}</text>
      <text class="caption" y="22">{caption}</text>
    </g>
  </svg>
  <figcaption class="legend">
    <span class="ramp" aria-hidden="true"></span>
    <span>temps d'écoute</span>
    <span class="swatch" aria-hidden="true"></span>
    <span>part en mouvement (repère : {percent(motionDomain)})</span>
    <span class="rings">anneaux : lundi au centre → dimanche au bord</span>
  </figcaption>
</figure>

<style>
  .vinyl {
    margin: 0;
  }

  svg {
    display: block;
    width: 100%;
    height: auto;
    cursor: grab;
    touch-action: none;
  }

  svg:active {
    cursor: grabbing;
  }

  .cell {
    transition: opacity var(--duration-fast);
  }


  .tick {
    font-size: 10px;
    fill: var(--ink-3);
  }

  .domain {
    font-size: 8px;
    fill: var(--ink-3);
  }


  .needle line {
    stroke: var(--moon);
    stroke-width: 1.25;
  }

  .needle circle {
    fill: var(--moon);
  }

  /* étiquette centrale : nuit en thème sombre, papier en thème clair */
  .label {
    fill: var(--surface-solid);
    stroke: var(--moon-dim);
  }

  .clock {
    font-family: var(--font-display);
    font-size: 26px;
    fill: var(--ink);
    text-anchor: middle;
  }

  .caption {
    font-size: 8.5px;
    fill: var(--ink-3);
    text-anchor: middle;
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }

  .legend {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
    font-size: var(--text-xs);
    color: var(--ink-3);
  }

  .rings {
    flex-basis: 100%;
  }

  .ramp {
    width: 56px;
    height: 6px;
    border-radius: 3px;
    background: linear-gradient(90deg, #0d366b, #3987e5, #cde2fb);
  }

  .swatch {
    width: 10px;
    height: 10px;
    margin-left: 10px;
    border-radius: 2px;
    background: #d95926;
  }
</style>
