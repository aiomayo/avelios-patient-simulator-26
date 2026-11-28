import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: {
      '~engine': fileURLToPath(new URL('./engine', import.meta.url)),
      '~shared': fileURLToPath(new URL('./shared', import.meta.url)),
    },
  },
  test: {
    include: ['engine/**/*.test.ts', 'server/**/*.test.ts', 'shared/**/*.test.ts'],
    environment: 'node',
  },
})
