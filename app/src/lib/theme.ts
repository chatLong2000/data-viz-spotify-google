/** Thème d'affichage (sombre par défaut : les données y ressortent comme de la lumière). */

export type Theme = 'dark' | 'light'

export const THEME_STORAGE_KEY = 'bande-son-theme'
export const DEFAULT_THEME: Theme = 'dark'

/** Couleur de la barre du navigateur, alignée sur le fond de page de chaque thème. */
export const THEME_COLOR: Record<Theme, string> = { dark: '#07080f', light: '#eef0f5' }

export function parseTheme(value: unknown): Theme | null {
  return value === 'dark' || value === 'light' ? value : null
}

/** Thème enregistré, sinon le thème par défaut ; un stockage inaccessible n'empêche pas l'affichage. */
export function storedTheme(storage: Pick<Storage, 'getItem'> | undefined): Theme {
  try {
    return parseTheme(storage?.getItem(THEME_STORAGE_KEY)) ?? DEFAULT_THEME
  } catch {
    return DEFAULT_THEME
  }
}

export function saveTheme(storage: Pick<Storage, 'setItem'> | undefined, theme: Theme): void {
  try {
    storage?.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // stockage refusé (navigation privée) : le choix vaut pour la session seulement
  }
}

/** Applique le thème au document : jetons CSS (data-theme) et couleur de la barre du navigateur. */
export function applyTheme(doc: Document, theme: Theme): void {
  doc.documentElement.dataset.theme = theme
  doc.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme])
}

export function otherTheme(theme: Theme): Theme {
  return theme === 'dark' ? 'light' : 'dark'
}

/** localStorage, ou undefined s'il est inaccessible (certains navigateurs lèvent une exception). */
export function browserStorage(): Storage | undefined {
  try {
    return window.localStorage
  } catch {
    return undefined
  }
}
