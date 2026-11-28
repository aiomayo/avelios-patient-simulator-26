import { fileURLToPath } from 'node:url'

export default defineNuxtConfig({
  compatibilityDate: '2026-11-27',
  devtools: { enabled: true },
  modules: ['@nuxt/ui', '@pinia/nuxt', '@nuxt/eslint'],
  css: ['~/assets/css/main.css'],
  alias: {
    '~engine': fileURLToPath(new URL('./engine', import.meta.url)),
    '~shared': fileURLToPath(new URL('./shared', import.meta.url)),
  },
  typescript: {
    strict: true,
    sharedTsConfig: {
      include: ['../engine/**/*'],
    },
  },
})
