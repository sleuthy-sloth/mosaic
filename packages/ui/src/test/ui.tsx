import axe from 'axe-core';
import { cleanup, render, type RenderResult } from '@testing-library/react';
import { afterEach } from 'vitest';
import type { ReactElement } from 'react';

let main: HTMLElement | null = null;

/**
 * One <main> landmark per document, reused across tests: fixtures need a
 * page context for axe's landmark rules, and duplicate mains in the body
 * would themselves be violations. Globals are off, so cleanup is registered
 * here explicitly — never render into a container React still owns.
 */
afterEach(() => cleanup());

function landmark(): HTMLElement {
  const body = document.body;
  if (!main || main.ownerDocument !== document || !body.contains(main)) {
    main = document.createElement('main');
    body.appendChild(main);
  }
  for (const el of Array.from(body.children)) {
    if (el !== main && el.tagName === 'MAIN') el.remove();
  }
  return main;
}

/** Render a fixture inside the shared <main> landmark. */
export function renderFixture(ui: ReactElement): RenderResult {
  return render(ui, { container: landmark() });
}

/**
 * axe scan with zero violations at every level, not just serious/critical —
 * docs/04 §13 requires a clean scan on every screen, and the fixtures here
 * are the module states.
 */
export async function expectAccessible(container: HTMLElement): Promise<void> {
  const results = await axe.run(container);
  const summary = results.violations.map((v) => `${v.id} (${v.impact ?? 'unknown'}): ${v.nodes.length} node(s)`);
  if (summary.length > 0) {
    throw new Error(`axe violations:\n${summary.join('\n')}`);
  }
}
