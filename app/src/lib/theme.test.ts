import { expect, test } from 'vitest'
import { DEFAULT_THEME, THEME_STORAGE_KEY, otherTheme, parseTheme, saveTheme, storedTheme } from './theme'

test('parseTheme accepts only the two known themes', () => {
  expect(parseTheme('dark')).toBe('dark')
  expect(parseTheme('light')).toBe('light')
  expect(parseTheme('sepia')).toBeNull()
  expect(parseTheme(null)).toBeNull()
})

test('storedTheme reads the saved choice and falls back to the default', () => {
  expect(storedTheme({ getItem: (key) => (key === THEME_STORAGE_KEY ? 'light' : null) })).toBe('light')
  expect(storedTheme({ getItem: () => 'garbage' })).toBe(DEFAULT_THEME)
  expect(storedTheme(undefined)).toBe(DEFAULT_THEME)
})

test('an unreadable or unwritable storage never throws', () => {
  const broken = {
    getItem: () => {
      throw new Error('denied')
    },
    setItem: () => {
      throw new Error('denied')
    },
  }
  expect(storedTheme(broken)).toBe(DEFAULT_THEME)
  expect(() => saveTheme(broken, 'light')).not.toThrow()
})

test('saveTheme writes under the shared key', () => {
  const saved = new Map<string, string>()
  saveTheme({ setItem: (key, value) => saved.set(key, value) }, 'light')
  expect(saved.get(THEME_STORAGE_KEY)).toBe('light')
})

test('otherTheme flips between dark and light', () => {
  expect(otherTheme('dark')).toBe('light')
  expect(otherTheme('light')).toBe('dark')
})
