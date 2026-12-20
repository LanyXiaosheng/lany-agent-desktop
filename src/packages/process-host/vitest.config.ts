import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: { conditions: ['lany-source'] },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    pool: 'forks',
    maxWorkers: 2,
    testTimeout: 30_000
  }
})
