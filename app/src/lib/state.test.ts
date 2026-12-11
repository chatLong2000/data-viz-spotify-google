import { describe, expect, test } from 'vitest'
import { STILL } from './data/aggregate'
import { AppState, CLOCK_RATE } from './state.svelte'

describe('AppState clock', () => {
  test('the clock advances with the speed and wraps around midnight', () => {
    const state = new AppState()
    state.clock = 86_000
    state.speed = 2
    state.advance(1)
    expect(state.clock).toBeCloseTo((86_000 + 2 * CLOCK_RATE) % 86_400)
  })

  test('togglePlaying pauses and resumes', () => {
    const state = new AppState()
    state.togglePlaying()
    expect(state.playing).toBe(false)
    state.togglePlaying()
    expect(state.playing).toBe(true)
  })

  test('a paused clock does not move', () => {
    const state = new AppState()
    state.playing = false
    const before = state.clock
    state.advance(1)
    expect(state.clock).toBe(before)
  })
})

describe('AppState theme', () => {
  test('starts dark and toggleTheme flips between dark and light', () => {
    const state = new AppState()
    expect(state.theme).toBe('dark')
    state.toggleTheme()
    expect(state.theme).toBe('light')
    state.toggleTheme()
    expect(state.theme).toBe('dark')
  })
})

describe('AppState map framing', () => {
  test('each fly request gets a new sequence number, even for the same box', () => {
    const state = new AppState()
    state.fly([0, 0, 1, 1])
    state.fly([0, 0, 1, 1])
    expect(state.flyTo).toEqual({ bbox: [0, 0, 1, 1], seq: 2 })
  })
})

describe('AppState range', () => {
  test('range is clamped and ordered, reset restores the full period', () => {
    const state = new AppState()
    state.init(10)
    state.setRange({ from: 8, to: -3 })
    expect(state.range).toEqual({ from: 0, to: 8 })
    expect(state.isReplay).toBe(false)
    expect(state.isFullRange).toBe(false)
    state.setRange({ from: 4, to: 4 })
    expect(state.isReplay).toBe(true)
    state.resetRange()
    expect(state.range).toEqual({ from: 0, to: 9 })
    expect(state.isFullRange).toBe(true)
  })

  test('an empty dataset still gives a valid one-day range', () => {
    const state = new AppState()
    state.init(0)
    expect(state.fullRange).toEqual({ from: 0, to: 0 })
  })
})

describe('AppState filters', () => {
  test('place and context toggle on and off and feed the filter', () => {
    const state = new AppState()
    state.togglePlace(3)
    state.toggleContext(STILL)
    expect(state.filter).toEqual({ range: state.range, place: 3, context: STILL })
    state.togglePlace(3)
    state.toggleContext(STILL)
    expect(state.place).toBeNull()
    expect(state.context).toBeNull()
  })

  test('clearFilter removes one facet at a time', () => {
    const state = new AppState()
    state.init(10)
    state.togglePlace(1)
    state.toggleContext(0)
    state.setRange({ from: 2, to: 5 })
    state.clearFilter('place')
    expect(state.place).toBeNull()
    expect(state.context).toBe(0)
    state.clearFilter('context')
    expect(state.context).toBeNull()
    state.clearFilter('range')
    expect(state.isFullRange).toBe(true)
  })
})

describe('AppState colours', () => {
  test('artists are toggled without mutating the previous list', () => {
    const state = new AppState()
    const before = state.picked
    state.toggleArtist(1)
    expect(state.picked).toEqual([0, null, 2])
    expect(state.picked).not.toBe(before)
    expect(before).toEqual([0, 1, 2])
  })

  test('the lens starts on artists', () => {
    expect(new AppState().lens).toBe('artists')
  })
})
