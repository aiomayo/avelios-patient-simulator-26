import { fileURLToPath } from 'node:url'

export default defineNuxtConfig({
  compatibilityDate: '2026-11-27',
  devtools: { enabled: true },
  modules: ['@nuxt/eslint'],
  alias: {
    '~shared': fileURLToPath(new URL('./shared', import.meta.url)),
  },
  typescript: {
    strict: true,
  },
})
