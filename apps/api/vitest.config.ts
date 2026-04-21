import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.spec.ts'],
    exclude: ['**/*.integration.spec.ts', 'node_modules', 'dist'],
    environment: 'node',
    globals: false,
  },
});
