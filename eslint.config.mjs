// @ts-check
import withNuxt from './.nuxt/eslint.config.mjs'

export default withNuxt(
  {
    rules: {
      'vue/html-self-closing': ['warn', { html: { void: 'always' } }],
    },
  },
  {
    files: ['engine/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['#*', 'nuxt', 'nuxt/*', '@nuxt/*', 'nitropack', 'h3', 'vue', '~/*', '@/*'],
              message: 'engine/ must not depend on Nuxt/Nitro/Vue.',
            },
            {
              group: ['node:*', 'fs', 'path', 'http', 'https', 'net', 'child_process'],
              message: 'engine/ must not do I/O.',
            },
            { group: ['@livekit/*', 'livekit-*'], message: 'engine/ must not touch the network.' },
            {
              group: [
                '~database',
                '~database/*',
                '**/database/*',
                'better-sqlite3',
                'drizzle-orm',
                'drizzle-orm/*',
              ],
              message: 'engine/ must not touch the database.',
            },
          ],
        },
      ],
    },
  },
)
