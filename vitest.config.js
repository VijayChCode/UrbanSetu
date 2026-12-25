import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    setupFiles: ['./api/tests/setup.js'],
    include: ['api/tests/**/*.test.js'],
    globals: false,
    testTimeout: 10000,
  },
});
