import { defineConfig } from 'vitest/config';

// Separate from vite.config.ts (which sets `root: './examples'` for the
// demo app) so `vitest` discovers src/**/*.test.ts from the repo root.
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
  },
});
