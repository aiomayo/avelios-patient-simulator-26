import { fileURLToPath } from 'node:url'
import { VOICE_SAMPLE } from './engine/config/voiceSample'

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
      link: [{ rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' }],
    },
  },
  experimental: { viewTransition: true },
  nitro: {
    storage: {
      avatars: { driver: 'fs', base: './.data/avatars' },
      voices: { driver: 'fs', base: `./${VOICE_SAMPLE.dir}` },
    },
  },
  alias: {
    '~engine': fileURLToPath(new URL('./engine', import.meta.url)),
    '~shared': fileURLToPath(new URL('./shared', import.meta.url)),
    '~database': fileURLToPath(new URL('./database', import.meta.url)),
  },
  vite: {
    resolve: { dedupe: ['three'] },
    optimizeDeps: {
      include: [
        'three',
        'three/addons/loaders/GLTFLoader.js',
        'three/addons/libs/meshopt_decoder.module.js',
        'three/addons/environments/RoomEnvironment.js',
        '@met4citizen/talkinghead',
        '@met4citizen/headaudio/dist/headaudio.min.mjs',
      ],
    },
  },
  typescript: {
    strict: true,
    sharedTsConfig: {
      include: ['../engine/**/*', '../database/**/*'],
    },
  },
})
