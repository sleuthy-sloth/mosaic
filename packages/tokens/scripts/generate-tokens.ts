#!/usr/bin/env node
/**
 * Token generator for Mosaic
 * Reads tokens.json and generates tokens.css with theme blocks
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const tokensPath = resolve(scriptDir, '../tokens.json');
const outputPath = resolve(scriptDir, '../tokens.css');

// Load tokens.json
const json = JSON.parse(readFileSync(tokensPath, 'utf-8'));

// Ink theme neutral values (dark theme uses inverted neutrals)
const inkNeutrals = {
  "0": "oklch(14% 0.006 80)",
  "1": "oklch(17% 0.007 80)",
  "2": "oklch(21% 0.008 80)",
  "3": "oklch(26% 0.009 80)",
  "4": "oklch(32% 0.010 80)",
  "5": "oklch(42% 0.010 80)",
  "6": "oklch(59% 0.009 80)",
  "7": "oklch(68% 0.008 80)",
  "8": "oklch(78% 0.007 80)",
  "9": "oklch(86% 0.006 80)",
  "10": "oklch(92% 0.005 80)",
  "11": "oklch(97% 0.004 80)"
};

// Winning label extreme on an accent fill, per theme family and glaze: the
// neutral step that passes 4.5:1 against the fill, as computed by the
// label-on-fill pairs in packages/tools/src/contrast-check.ts. Keep in sync
// with that checker. In Ink every fill needs the dark extreme (step 0); in
// Paper the dark extreme wins except for plum and graphite, where only the
// light extreme reaches 4.5:1.
const onAccentTable: Record<string, Record<string, number>> = {
  paper: { clay: 11, moss: 11, lake: 11, plum: 0, amber: 11, graphite: 0 },
  ink: { clay: 0, moss: 0, lake: 0, plum: 0, amber: 0, graphite: 0 },
};

// Define ink 400 values for each glaze (lighter than 500 in dark theme)
const inkGlazes = {
  clay: "oklch(72% 0.13 40)",
  moss: "oklch(72% 0.11 150)",
  lake: "oklch(70% 0.12 235)",
  plum: "oklch(70% 0.14 320)",
  amber: "oklch(80% 0.14 85)",
  graphite: "oklch(78% 0 0)"
};

function generateTheme(themeName, glazeName, useInkNeutrals = false) {
  const lines = [];
  lines.push(`[data-theme="${themeName}"] {`);
  
  // Add neutral tokens
  lines.push(`  /* Neutrals */`);
  for (let i = 0; i <= 11; i++) {
    const value = useInkNeutrals ? inkNeutrals[String(i)] : json.color.neutral[String(i)].value;
    lines.push(`  --color-neutral-${i}: ${value};`);
  }
  
  // Add surface tokens based on theme
  if (useInkNeutrals) {
    lines.push(`  /* Surfaces - dark theme uses reversed neutrals */`);
    lines.push(`  --surface-canvas: var(--color-neutral-0);`);
    lines.push(`  --surface-tile: var(--color-neutral-1);`);
    lines.push(`  --surface-tile-raised: var(--color-neutral-2);`);
    lines.push(`  --surface-border: var(--color-neutral-3);`);
    lines.push(`  --surface-border-hairline: var(--color-neutral-4);`);
    lines.push(`  --surface-disabled: var(--color-neutral-5);`);
    lines.push(`  /* Text colors - note: neutrals are inverted for dark text */`);
    lines.push(`  --text-secondary: var(--color-neutral-6);`);
    lines.push(`  --text-primary: var(--color-neutral-11);`);
  } else {
    lines.push(`  /* Surfaces */`);
    lines.push(`  --surface-canvas: var(--color-neutral-0);`);
    lines.push(`  --surface-tile: var(--color-neutral-1);`);
    lines.push(`  --surface-tile-raised: var(--color-neutral-2);`);
    lines.push(`  --surface-border: var(--color-neutral-3);`);
    lines.push(`  --surface-border-hairline: var(--color-neutral-4);`);
    lines.push(`  --surface-disabled: var(--color-neutral-5);`);
    lines.push(`  /* Text colors */`);
    lines.push(`  --text-secondary: var(--color-neutral-6);`);
    lines.push(`  --text-primary: var(--color-neutral-11);`);
  }
  
  // Add glaze accent tokens
  const glaze = json.color.glaze[glazeName];
  lines.push(`  /* Accent (glaze) — fills keep the family voice */`);
  lines.push(`  --glaze-accent-500: ${glaze['500'].value};`);
  
  // For Ink theme, use the ink 400 value
  if (useInkNeutrals) {
    lines.push(`  --glaze-accent-400: ${inkGlazes[glazeName]};`);
    lines.push(`  --accent: var(--glaze-accent-400);`);
  } else {
    lines.push(`  --glaze-accent-400: ${glaze['400'].value};`);
    lines.push(`  --accent: var(--glaze-accent-500);`);
  }
  
  // Accent text: the step a user must read or see (links, selected states,
  // focus ring). Verified >= 4.5:1 on tile by the build-time contrast check
  // (docs/04 §3.2). Fills and text are deliberately different steps.
  lines.push(`  /* Accent text and focus ring — the accessibility-safe accent */`);
  lines.push(`  --accent-text: ${useInkNeutrals ? glaze['text-ink'].value : glaze['text-paper'].value};`);
  lines.push(`  --focus-ring: var(--accent-text);`);

  // Label on the accent fill (primary Button, accent Badge, chip on amber):
  // the extreme neutral that passes 4.5:1 against the fill, as chosen by the
  // label-on-fill pairs in packages/tools/src/contrast-check.ts.
  const onAccentStep = onAccentTable[useInkNeutrals ? 'ink' : 'paper']![glazeName]!;
  lines.push(`  --on-accent: var(--color-neutral-${onAccentStep});`);
  
  // Add status colors
  const statusError = json.color.status.error;
  lines.push(`  /* Status */`);
  lines.push(`  --status-error: ${statusError.value};`);
  // Destructive-control fill: darker than the 58% status red so the theme's
  // light extreme neutral passes >= 4.6:1 as the label. The value and the
  // enforced pair live in packages/tools/src/contrast-check.ts.
  const errorStrong = useInkNeutrals ? json.color.status['error-strong-ink'] : json.color.status['error-strong-paper'];
  lines.push(`  --status-error-strong: ${errorStrong.value};`);
  lines.push(`  --on-status-error: var(--color-neutral-${useInkNeutrals ? 11 : 0});`);
  lines.push(`  --status-loading: var(--accent);`);
  lines.push(`  --status-stale: oklch(70% 0.14 85);`);
  lines.push(`  --status-degraded: oklch(70% 0.14 85);`);
  
  lines.push('}');
  
  return lines.join('\n');
}

// Generate CSS for each theme
const themes = [];

// Paper theme (light, default) - with clay glaze
themes.push(generateTheme('paper', 'clay', false));

// Ink theme (dark, warm-neutral) - with clay glaze
themes.push(generateTheme('ink', 'clay', true));

// Graphite theme (light, cooler) - with graphite glaze
themes.push(generateTheme('graphite', 'graphite', false));

// High contrast theme
themes.push(generateTheme('high-contrast', 'graphite', false));

// Write output
const css = `/* Mosaic Design Tokens - Generated CSS */
/* W3C DTCG format source: packages/tokens/tokens.json */

${themes.join('\n\n')}

/* Motion tokens */
:root {
  --motion-instant: 0ms;
  --motion-fast: 90ms;
  --motion-base: 160ms;
  --motion-layout: 240ms;
  --motion-sheet: 200ms;
  --motion-scene: 320ms;
  --ease-standard: cubic-bezier(0.2, 0, 0, 1);
  --ease-settle: cubic-bezier(0.3, 0, 0.1, 1);
  --ease-exit: cubic-bezier(0.4, 0, 1, 1);
}

/* Typography tokens */
:root {
  --font-family-ui: Geist, system-ui;
  --font-family-mono: Geist Mono, monospace;
}`;

writeFileSync(outputPath, css + '\n');
console.log(`Generated ${outputPath}`);