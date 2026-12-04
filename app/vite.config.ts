/// <reference types="vitest/config" />
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [svelte()],
  // le worker de MapLibre 6 est un module ES (il importe le code partagé)
  worker: { format: 'es' },
  test: {
    include: ['src/**/*.test.ts'],
  },
})
