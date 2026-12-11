import { mount } from 'svelte'
import './app.css'
import App from './App.svelte'
import { app as appState } from './lib/state.svelte'
import { applyTheme, browserStorage, storedTheme } from './lib/theme'

// thème appliqué avant le premier rendu : pas de flash du mauvais fond
appState.theme = storedTheme(browserStorage())
applyTheme(document, appState.theme)

const app = mount(App, {
  target: document.getElementById('app')!,
})

export default app
