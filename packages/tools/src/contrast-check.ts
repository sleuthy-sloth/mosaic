#!/usr/bin/env node
/**
 * Contrast check for the Mosaic design tokens (docs/04 §3.4).
 *
 * Parses packages/tokens/tokens.json for the light ramp, the glaze families and
 * the status colours. The dark (Ink) ramp lives in docs/04 §3.1 and is mirrored
 * in packages/tokens/scripts/generate-tokens.ts — keep the three in sync.
 *
 * OKLCH → linear sRGB via the standard OKLab pipeline (Ottosson), WCAG 2.x
 * relative luminance and contrast ratios. Exits 1 when any pair misses its
 * documented minimum; thresholds are never adjusted to make a value pass.
 */
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const tokensPath = resolve(scriptDir, '../../tokens/tokens.json');

interface Tokens {
  color: {
    neutral: Record<string, { value: string }>;
    glaze: Record<string, Record<string, { value: string }>>;
    status: Record<string, { value: string }>;
  };
}

const tokens: Tokens = JSON.parse(readFileSync(tokensPath, 'utf-8'));
const neutral = (step: number): string => {
  const v = tokens.color.neutral[String(step)];
  if (!v) throw new Error(`tokens.json: missing neutral step ${step}`);
  return v.value;
};

// Ink (dark) ramp from docs/04 §3.1 — not in tokens.json yet.
const inkNeutrals = [
  'oklch(14% 0.006 80)',
  'oklch(17% 0.007 80)',
  'oklch(21% 0.008 80)',
  'oklch(26% 0.009 80)',
  'oklch(32% 0.010 80)',
  'oklch(42% 0.010 80)',
  'oklch(59% 0.009 80)',
  'oklch(68% 0.008 80)',
  'oklch(78% 0.007 80)',
  'oklch(86% 0.006 80)',
  'oklch(92% 0.005 80)',
  'oklch(97% 0.004 80)',
];
const ink = (step: number): string => {
  const v = inkNeutrals[step]!;
  return v;
};

// --- OKLCH → linear sRGB (OKLab pipeline) ---

function oklchToLinearSrgb(l: number, c: number, hDeg: number): [number, number, number] {
  const h = (hDeg * Math.PI) / 180;
  const a = c * Math.cos(h);
  const b = c * Math.sin(h);
  const l_ = l + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = l - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = l - 0.0894841775 * a - 1.291485548 * b;
  const li = l_ ** 3;
  const mi = m_ ** 3;
  const si = s_ ** 3;
  const clamp = (x: number): number => Math.min(1, Math.max(0, x));
  return [
    clamp(4.0767416621 * li - 3.3077115913 * mi + 0.2309699292 * si),
    clamp(-1.2684380046 * li + 2.6097574011 * mi - 0.3413193965 * si),
    clamp(-0.0041960863 * li - 0.7034186147 * mi + 1.707614701 * si),
  ];
}

function parseOklch(value: string): [number, number, number] {
  const m = value.match(/oklch\(([\d.]+)%\s+([\d.]+)\s+([\d.]+)\)/);
  if (!m) throw new Error(`not an oklch() value: ${value}`);
  return [parseFloat(m[1]!) / 100, parseFloat(m[2]!), parseFloat(m[3]!)];
}

function relativeLuminance(value: string): number {
  const [r, g, b] = oklchToLinearSrgb(...parseOklch(value));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fg: string, bg: string): number {
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

// --- Checks (docs/04 §3.1–§3.4) ---

interface Pair {
  theme: string;
  glaze: string;
  pair: string;
  fg: string;
  bg: string;
  min: number;
}

interface Result extends Pair {
  ratio: number;
  passes: boolean;
}

const results: Result[] = [];

function check(p: Pair): void {
  const ratio = contrastRatio(p.fg, p.bg);
  results.push({ ...p, ratio: Math.round(ratio * 100) / 100, passes: ratio >= p.min });
}

const glazeNames = Object.keys(tokens.color.glaze);
const error = tokens.color.status.error!.value;
const TEXT = 4.5; // body text (docs/04 §3.4)
const UI = 3; // large text, boundaries, focus rings (docs/04 §3.4)

for (const theme of ['paper', 'ink'] as const) {
  const isDark = theme === 'ink';
  const n = isDark ? ink : neutral;
  const canvas = n(0);
  const tile = n(1);
  const textKey = isDark ? 'text-ink' : 'text-paper'; // accent text step (docs/04 §3.2)

  // Theme-wide text and status pairs.
  check({ theme, glaze: '-', pair: 'primary-text/canvas', fg: n(11), bg: canvas, min: TEXT });
  check({ theme, glaze: '-', pair: 'secondary-text/tile', fg: n(6), bg: tile, min: TEXT });
  check({ theme, glaze: '-', pair: 'status-error/canvas', fg: error, bg: canvas, min: UI });
  check({ theme, glaze: '-', pair: 'status-error/tile', fg: error, bg: tile, min: UI });

  // Per-glaze accent-text and focus-ring pairs. Fills (500/400) are not
  // required to pass as text; the dedicated text step is (docs/04 §3.2).
  for (const glaze of glazeNames) {
    const accentText = tokens.color.glaze[glaze]![textKey]!.value;
    check({ theme, glaze, pair: 'accent-text/tile', fg: accentText, bg: tile, min: TEXT });
    check({ theme, glaze, pair: 'accent-text/canvas', fg: accentText, bg: canvas, min: TEXT });
    check({ theme, glaze, pair: 'focus-ring/canvas', fg: accentText, bg: canvas, min: UI });
    check({ theme, glaze, pair: 'focus-ring/tile', fg: accentText, bg: tile, min: UI });
  }
}

// docs/04 §3.2: text on an amber accent in Paper uses neutral-11, never white.
const amberPaper = tokens.color.glaze.amber!['500']!.value;
check({ theme: 'paper', glaze: 'amber', pair: 'chip-text/amber', fg: neutral(11), bg: amberPaper, min: TEXT });

// --- Label-on-fill rule (docs/04 §3.2, enforced) ---
//
// Any text label placed on an accent fill (primary Button, Badge with accent
// fill, chip on amber) must reach 4.5:1 against that fill. The label colour is
// one of the theme's two extreme neutrals: the checker picks the extreme that
// passes and, when both pass, prefers the dark label in Paper and the light
// label in Ink. A fill that neither extreme can pass fails the build — the
// threshold is never relaxed and no third colour is invented here. The chosen
// extremes are emitted by the token generator as --on-accent; keep the two in
// sync.

type Ramp = (step: number) => string;

// Ink accent fills (the 400 step is the Ink accent) — mirrored from
// packages/tokens/scripts/generate-tokens.ts.
const inkFills: Record<string, string> = {
  clay: 'oklch(72% 0.13 40)',
  moss: 'oklch(72% 0.11 150)',
  lake: 'oklch(70% 0.12 235)',
  plum: 'oklch(70% 0.14 320)',
  amber: 'oklch(80% 0.14 85)',
  graphite: 'oklch(78% 0 0)',
};

interface LabelChoice {
  label: string;
  which: 'dark' | 'light';
}

function onFillLabel(theme: 'paper' | 'ink', n: Ramp, fill: string): LabelChoice {
  // Light and dark extreme of the theme's own ramp (the Ink ramp is inverted,
  // so its light extreme is step 11 and its dark extreme is step 0).
  const dark = theme === 'ink' ? n(0) : n(11);
  const light = theme === 'ink' ? n(11) : n(0);
  const darkRatio = contrastRatio(dark, fill);
  const lightRatio = contrastRatio(light, fill);
  const darkPasses = darkRatio >= TEXT;
  const lightPasses = lightRatio >= TEXT;
  if (darkPasses && lightPasses) {
    return theme === 'ink' ? { label: light, which: 'light' } : { label: dark, which: 'dark' };
  }
  if (darkPasses) return { label: dark, which: 'dark' };
  if (lightPasses) return { label: light, which: 'light' };
  // Neither extreme reaches 4.5:1 — record the failing choice so the report
  // names the fill, and let `check` fail the run.
  return { label: dark, which: 'dark' };
}

const onAccentChoices: Array<{ theme: string; glaze: string; which: string }> = [];

for (const theme of ['paper', 'ink'] as const) {
  const isDark = theme === 'ink';
  const n: Ramp = isDark ? ink : neutral;
  for (const glaze of glazeNames) {
    const fill = isDark ? inkFills[glaze]! : tokens.color.glaze[glaze]!['500']!.value;
    const choice = onFillLabel(theme, n, fill);
    check({ theme, glaze, pair: `button-label/accent-fill (${choice.which})`, fg: choice.label, bg: fill, min: TEXT });
    onAccentChoices.push({ theme, glaze, which: choice.which });
  }
}

// The graphite and high-contrast themes are generated on the Paper ramp with
// the graphite glaze (packages/tokens/scripts/generate-tokens.ts).
for (const theme of ['graphite', 'high-contrast'] as const) {
  const fill = tokens.color.glaze.graphite!['500']!.value;
  const choice = onFillLabel('paper', neutral, fill);
  check({ theme, glaze: 'graphite', pair: `button-label/accent-fill (${choice.which})`, fg: choice.label, bg: fill, min: TEXT });
  onAccentChoices.push({ theme, glaze: 'graphite', which: choice.which });
}

// Destructive Button: label on the error-strong fill (docs/04 §3.3). The
// fill is the dedicated darker step (error-strong-paper/ink); the label is
// the theme's light extreme neutral, chosen when the step was computed.
// Enforced at the 4.5:1 text floor.
for (const theme of ['paper', 'ink'] as const) {
  const n: Ramp = theme === 'ink' ? ink : neutral;
  const label = theme === 'ink' ? n(11) : n(0);
  const fill = theme === 'ink'
    ? tokens.color.status['error-strong-ink']!.value
    : tokens.color.status['error-strong-paper']!.value;
  check({ theme, glaze: '-', pair: 'destructive-label/error-strong-fill', fg: label, bg: fill, min: TEXT });
}

// The exclamation mark inside the error StatusDot is a non-text indicator on
// the error fill: it is checked at the 3:1 UI floor (WCAG 1.4.11), not 4.5:1.
for (const theme of ['paper', 'ink'] as const) {
  const n: Ramp = theme === 'ink' ? ink : neutral;
  const choice = onFillLabel(theme, n, error);
  check({ theme, glaze: '-', pair: `status-glyph/status-error-fill (${choice.which})`, fg: choice.label, bg: error, min: UI });
}

// High-contrast theme: neutrals at the 0/11 extremes (docs/04 §3.4).
check({ theme: 'high-contrast', glaze: '-', pair: 'primary-text/canvas (light variant)', fg: neutral(11), bg: neutral(0), min: TEXT });
check({ theme: 'high-contrast', glaze: '-', pair: 'primary-text/canvas (dark variant)', fg: ink(11), bg: ink(0), min: TEXT });

// --- Report ---

const failures = results.filter((r) => !r.passes);
const summary = {
  total: results.length,
  passed: results.length - failures.length,
  failed: failures.length,
};

console.log(JSON.stringify(summary));
for (const f of failures) {
  console.error(
    `FAIL ${f.theme} ${f.glaze === '-' ? '' : f.glaze + ' '}${f.pair}: ` +
      `${f.fg} on ${f.bg} = ${f.ratio}:1 (min ${f.min}:1)`
  );
}

const fmtGlazes = (theme: string): string =>
  onAccentChoices
    .filter((c) => c.theme === theme)
    .map((c) => `${c.glaze}=${c.which}`)
    .join(' ');

if (failures.length > 0) {
  console.error(`\n${failures.length} of ${results.length} contrast pairs failed (docs/04 §3.4).`);
  process.exit(1);
}
console.error('Label on accent fill (--on-accent):');
for (const theme of [...new Set(onAccentChoices.map((c) => c.theme))]) {
  console.error(`  ${theme}: ${fmtGlazes(theme)}`);
}
console.error(`\nAll ${results.length} contrast pairs pass (docs/04 §3.4).`);
