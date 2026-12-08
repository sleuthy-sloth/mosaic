import { defineWorkspace } from 'vitest/config';

// Packages with their own vitest setup run as separate projects so each keeps
// its own environment and config. Packages without tests stay covered by
// `--passWithNoTests` at the root.
export default defineWorkspace(['packages/ui/vitest.config.ts']);
