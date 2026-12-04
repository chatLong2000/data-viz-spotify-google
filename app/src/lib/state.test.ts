import { describe, expect, test } from 'vitest'
import { STILL } from './data/aggregate'
import { AppState } from './state.svelte'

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
