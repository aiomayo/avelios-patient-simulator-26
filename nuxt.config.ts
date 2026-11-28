import { fileURLToPath } from 'node:url'

export default defineNuxtConfig({
  compatibilityDate: '2026-11-27',
  devtools: { enabled: false },
  modules: ['@nuxt/ui', '@pinia/nuxt', '@nuxt/eslint'],
  css: ['~/assets/css/main.css'],
  ui: { fonts: false, colorMode: false },
  app: {
    head: {
      htmlAttrs: { lang: 'en' },
      meta: [{ name: 'viewport', content: 'width=device-width, initial-scale=1' }],
    },
  },
  experimental: { viewTransition: true },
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
