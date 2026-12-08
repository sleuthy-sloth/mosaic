import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// import.meta.url is file- or path-shaped depending on the runtime; normalise.
const raw = import.meta.url;
const here = raw.startsWith('file:') ? fileURLToPath(raw) : resolve(raw);
const dir = dirname(here);

const cssPath = resolve(dir, '../dist/mosaic-ui.css');
const css = readFileSync(cssPath, 'utf-8');

const sources = readdirSync(dir)
  .filter((f) => /\.tsx?$/.test(f) && f !== 'styles.test.ts')
  .map((f) => readFileSync(resolve(dir, f), 'utf-8'));

/**
 * Two build-level checks. jsdom cannot evaluate focus or computed colours
 * visually, so:
 *  1. the compiled stylesheet is asserted to wire utilities to the semantic
 *     tokens (docs/04 §13 item 2, AGENTS.md "tokens only"); and
 *  2. the component source is asserted to contain no raw colour literal.
 * Tailwind preflight and its --tw-* internals in dist do contain raw values
 * by construction, so the literal check runs against authored source, where
 * the rule applies. Numeric contrast is enforced separately by
 * packages/tools/src/contrast-check.ts.
 */
describe('compiled stylesheet', () => {
  it('focus-visible rule is bound to the focus-ring token at 2px/2px', () => {
    expect(css).toMatch(
      /:where\([^)]*\):focus-visible\{[^}]*outline:2px solid var\(--focus-ring\);outline-offset:2px/,
    );
  });

  it('tokens.css is bundled: theme blocks and on-accent present', () => {
    // The minifier drops the attribute selector quotes.
    expect(css).toMatch(/\[data-theme=.?paper.?\]/);
    expect(css).toMatch(/\[data-theme=.?ink.?\]/);
    expect(css).toContain('--on-accent');
  });

  it('utilities reference the semantic tokens, not raw values', () => {
    expect(css).toMatch(/\.bg-accent\{background-color:var\(--accent\)\}/);
    expect(css).toMatch(/\.text-on-accent\{color:var\(--on-accent\)\}/);
  });
});

describe('component source (AGENTS.md: tokens only)', () => {
  it('contains no raw colour literals (hex, rgb, hsl)', () => {
    for (const [i, source] of sources.entries()) {
      expect(source, `source file ${i}`).not.toMatch(/#[0-9a-f]{3,8}\b|\brgb\(|\bhsl\(/);
    }
  });

  it('contains no primitive token references (--color-neutral-*, --glaze-*)', () => {
    for (const [i, source] of sources.entries()) {
      expect(source, `source file ${i}`).not.toMatch(/--color-neutral-|--glaze-/);
    }
  });
});
