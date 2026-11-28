import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: {
      '~engine': fileURLToPath(new URL('./engine', import.meta.url)),
      '~shared': fileURLToPath(new URL('./shared', import.meta.url)),
      '~database': fileURLToPath(new URL('./database', import.meta.url)),
    },
  },
  test: {
    include: ['engine/**/*.test.ts', 'shared/**/*.test.ts', 'database/**/*.test.ts'],
    environment: 'node',
  },
})
