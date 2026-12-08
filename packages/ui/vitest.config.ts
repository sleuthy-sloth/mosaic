import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    setupFiles: ['@testing-library/jest-dom/vitest'],
    onConsoleLog(message) {
      // axe probes rendering features jsdom does not implement; the scan
      // result is unaffected and the warning is noise.
      if (message.includes('Not implemented: HTMLCanvasElement.prototype.getContext')) return false;
    },
    // The Pi runs 4 cores with 2 GB of swap: one worker keeps the suite lean.
    pool: 'forks',
    poolOptions: { forks: { singleFork: true } },
  },
});
