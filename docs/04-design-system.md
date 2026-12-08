# 04 — Visual Identity and Design System

Deliverable 5 (visual half). This document is the source of truth for tokens and module visual standards. The implementation lives in `packages/tokens` and `packages/ui` ([05 §9](05-architecture.md#9-repository-layout)).

---

## 1. Identity

**Idea:** a mosaic is many small, separately coloured pieces that together compose a picture. Each module is a tile; the canvas is the ground they sit on; the workspace is the picture. The brand should feel like a well-made physical object: matte paper, a hairline edge, one warm accent per workspace.

**Words:** composed, quiet, precise, warm, unhurried.
**Not:** neon, glassmorphism, gradients on tiles, skeuomorphic cards, AI sparkles, playful mascots, emoji in chrome.

### 1.1 Mark
A 2 × 2 grid of rounded squares (radius 22% of the square), three filled in the current accent, one outlined. The outlined tile is the "open slot": the user's next module. At 16 px the mark collapses to a single filled tile with a hairline outline. Clear space = one tile width.

### 1.2 Wordmark
"Mosaic" set in the UI sans at weight 600, tracking −1%. No custom lettering in v1.

### 1.3 Fonts
- **UI and content:** Geist (SIL Open Font Licence). Fallback: system-ui.
- **Monospace** (config raw view, bundle preview, code blocks in notes): Geist Mono (OFL).
- Both are self-hosted (no third-party font CDN requests; a privacy and self-host requirement). Subset to Latin + Latin-1 + Greek in v1.

Licence check: confirm Geist's current OFL status before the first public release; if it changes, the fallback is Inter (OFL). This is recorded in [12](12-risks-decisions.md).

---

## 2. Token architecture

Three tiers, one source file, generated CSS.

| Tier | Example | Who may use it |
|---|---|---|
| **Primitive** | `neutral-900`, `glaze-clay-500` | Only the token build and theme definitions. Never in components. |
| **Semantic** | `--surface-canvas`, `--text-primary`, `--accent`, `--status-error` | Host UI and module code. |
| **Component** | `--frame-header-height`, `--tile-radius` | Host UI only. Modules get a subset. |

Source: `packages/tokens/tokens.json` (W3C DTCG-shaped JSON, which is plain data and needs no build dependency to read). A small generator script emits `tokens.css` with one block per theme (`[data-theme="paper"]`, etc.). No token build library is required; if one becomes necessary, it needs an ADR.

Tailwind v4 consumes the generated variables through `@theme`, so utility classes reference semantic tokens (`bg-surface-tile`), never primitives. A lint rule forbids primitive token names in components, and a rule forbids raw hex, rgb, or hsl values in component files.

---

## 3. Colour

### 3.1 Neutrals
Twelve steps in OKLCH with a slight warm hue (h ≈ 80, chroma ≤ 0.012) so the canvas reads as paper, not screen-grey.

| Step | Light (Paper) | Dark (Ink) | Use |
|---|---|---|---|
| 0 | `oklch(99% 0.004 80)` | `oklch(14% 0.006 80)` | canvas ground |
| 1 | `oklch(97% 0.005 80)` | `oklch(17% 0.007 80)` | tile surface |
| 2 | `oklch(94% 0.006 80)` | `oklch(21% 0.008 80)` | raised surface, hover |
| 3 | `oklch(90% 0.007 80)` | `oklch(26% 0.009 80)` | borders (strong), inputs |
| 4 | `oklch(84% 0.008 80)` | `oklch(32% 0.010 80)` | hairline borders |
| 5 | `oklch(72% 0.009 80)` | `oklch(42% 0.010 80)` | disabled text, placeholders |
| 6 | `oklch(54% 0.009 80)` | `oklch(59% 0.009 80)` | secondary text (min 4.5:1 on step 1; verified at build — 58% measured 3.93:1 in Paper and 4.46:1 in Ink, so the steps moved to 54%/59%, which measure 4.64:1 and 4.65:1) |
| 7 | `oklch(46% 0.008 80)` | `oklch(68% 0.008 80)` | |
| 8 | `oklch(36% 0.007 80)` | `oklch(78% 0.007 80)` | |
| 9 | `oklch(27% 0.006 80)` | `oklch(86% 0.006 80)` | |
| 10 | `oklch(20% 0.005 80)` | `oklch(92% 0.005 80)` | primary text |
| 11 | `oklch(14% 0.004 80)` | `oklch(97% 0.004 80)` | high-emphasis text, inverted surfaces |

Exact values are verified against the contrast requirements at build time; the table is the intent. Where a value fails, the build fails and the step is adjusted, not the requirement. Step 6 is the pair to check first.

### 3.2 Glazes (accent families)
Six accent families, the only saturated colours in the product. A workspace chooses one; modules may use the same family on their own tile header stripe and icon tint, and nothing else.

| Glaze | Hue (≈) | Accent in Paper (500) | Accent in Ink (400) | Character |
|---|---|---|---|---|
| Clay | 40 | `oklch(62% 0.13 40)` | `oklch(72% 0.13 40)` | default |
| Moss | 150 | `oklch(60% 0.11 150)` | `oklch(72% 0.11 150)` | |
| Lake | 235 | `oklch(58% 0.12 235)` | `oklch(70% 0.12 235)` | |
| Plum | 320 | `oklch(56% 0.14 320)` | `oklch(70% 0.14 320)` | |
| Amber | 85 | `oklch(70% 0.14 85)` | `oklch(80% 0.14 85)` | text on amber uses neutral-11, never white |
| Graphite | 0 (chroma 0) | `oklch(42% 0 0)` | `oklch(78% 0 0)` | for users who want no colour |

Accent text (links, selected states) must reach 4.5:1 on tile surfaces; the per-theme build check enforces this. It is carried by a **dedicated `accent-text` step per glaze**, not by the 500/400 fills: fills keep the family voice for surfaces, chips and icons; anything a user must read or see as an indicator — links, selected states, the focus ring — uses the text step. (This generalises the earlier amber-only exception; with correct WCAG math the Paper 500s of clay, moss, lake and amber measure 3.52 / 3.45 / 3.84 / 2.47 on tiles, and darkening the 500s would break dark chip text instead.)

Per-glaze text steps (verified by the build-time check, `packages/tools`):

| Glaze | Paper `text-paper` | On tile | Ink `text-ink` | On tile |
|---|---|---|---|---|
| Clay | `oklch(54.5% 0.13 40)` | 4.6:1 | = 400 step | 7.35:1 |
| Moss | `oklch(52% 0.11 150)` | 4.6:1 | = 400 step | 8.06:1 |
| Lake | `oklch(52.5% 0.12 235)` | 4.6:1 | = 400 step | 7.31:1 |
| Plum | `oklch(55% 0.14 320)` | 4.6:1 | = 400 step | 6.73:1 |
| Amber | `oklch(53.5% 0.14 85)` | 4.6:1 | = 400 step | 10.15:1 |
| Graphite | = 500 step | 7.76:1 | = 400 step | 9.55:1 |

The focus ring (`--focus-ring`) is bound to `--accent-text`, so the 3:1 UI floor on canvas and tile holds for every glaze by construction.

### 3.3 Status
Status is shown with colour **and** shape:

| Status | Colour | Shape / icon | Text (tooltip) |
|---|---|---|---|
| ok | none | (no dot) | — |
| loading | accent | pulsing ring | "Loading" |
| stale | amber | half-filled dot | "As of 14:20" |
| degraded | amber | dot with dash | "Partial data" |
| error | red (`oklch(58% 0.16 25)`) | filled dot with exclamation | the error summary |
| destructive (control fill, not a status) | error-strong: Paper `oklch(57% 0.16 25)`, Ink `oklch(56% 0.16 25)` | filled control | — |

The 58% red (`--status-error`) is reserved for status indicators; destructive controls use the darker `--status-error-strong` fill (`error-strong-paper`/`error-strong-ink` in tokens.json) with the theme's light extreme neutral as the label (`--on-status-error`), enforced at ≥ 4.5:1 by the build-time check ([§3.4](#34-contrast-rules-enforced)).

### 3.4 Contrast rules (enforced)
- Body text ≥ 4.5:1; large text ≥ 3:1; UI boundaries and focus rings ≥ 3:1 against adjacent colours.
- The focus ring is 2 px solid `--focus-ring` (bound to the per-glaze `accent-text` step, ≥ 3:1 on every surface by construction) with a 2 px offset in `--surface-canvas`.
- High-contrast theme: neutrals move to 0 and 11 extremes; borders become 2 px; glaze accent is replaced by full-contrast foreground.
- The status colours are indicators shown with shape (§3.3), not text, so the build checks them at the 3:1 UI boundary rather than 4.5:1.

---

## 4. Themes and personalisation

### 4.1 Themes (chrome and canvas)
| Theme | Base | Default for |
|---|---|---|
| **Paper** | Light, warm | Light system preference |
| **Ink** | Dark, warm-neutral (not pure black) | Dark system preference |
| **Graphite** | Light, cooler, denser | Users who choose density-first |
| **High contrast** | Light or dark variant, 2 px borders | Users who select it; also follows `prefers-contrast: more` |

### 4.2 Workspace personalisation
Per workspace, the user chooses from a bounded set. Bounded is the point: every combination must still look like Mosaic.

| Setting | Options |
|---|---|
| Glaze (accent family) | 6 |
| Canvas ground | Plain · Dot grid · Line grid · Paper texture (static, 3% noise) |
| Tile corner radius | Soft (10) · Square (4) |
| Density | Comfortable · Compact (header 28px, content padding −25%) |
| Module header stripe | On (glaze-tinted) · Off |

These are the whole list. Custom colours, custom fonts, custom CSS, and per-module themes are not offered, and that is a deliberate product decision: custom CSS is how dashboards become unrelated collections of tiles. The glaze gives every workspace a voice without breaking coherence.

### 4.3 Module theming rules
- Module content uses semantic tokens only. First-party modules receive the same tokens as the host at mount time and on theme change. Third-party modules receive a token subset through the `theme` message; their view tree is rendered by the host with the host's components ([06 §9](06-modules-plugins.md#9-sandbox-protocol-third-party-modules)), so they never inject a stylesheet and their CSS cannot leak out of their frame — they have no CSS of their own at all.
- A module cannot set the canvas ground, the top bar, or any host chrome.
- A module may request the `accent-stripe` treatment; it does not get a free-form colour.

**Terminology for "use the host's components":** first-party modules import host components from `packages/ui`; third-party modules *request* the same visual states by emitting the view-tree nodes `Empty`, `Error`, `Progress` and the status vocabulary, which the host renders with those components. Modules of either class do not invent new visual states.

---

## 5. Motion

### 5.1 Durations and easing (tokens)

| Token | Value | Use |
|---|---|---|
| `--motion-instant` | 0 ms | Snap, guide lines |
| `--motion-fast` | 90 ms | Hover, press, focus |
| `--motion-base` | 160 ms | Frame drop settle, state change |
| `--motion-layout` | 240 ms | Connection draw, reordering in stack |
| `--motion-sheet` | 200 ms | Sheets, palette |
| `--motion-scene` | 320 ms | Zoom-to-fit, canvas switch |
| `--ease-standard` | cubic-bezier(0.2, 0, 0, 1) | Default |
| `--ease-settle` | cubic-bezier(0.3, 0, 0.1, 1) | Drops, snaps |
| `--ease-exit` | cubic-bezier(0.4, 0, 1, 1) | Removal |

No spring overshoot is used anywhere in the UI. The "playful" option is deliberately absent.

### 5.2 Rules
1. Pointer-driven motion is 1:1. The canvas, the dragged frame and the resize handles follow the pointer with no easing; easing applies only on release.
2. Programmatic motion (zoom-to-fit, canvas switch) uses `--motion-scene`, interruptible by any input.
3. Entrance and exit of frames use opacity and a 4 px translate, never scale from 0.
4. Staggering is not used for lists of frames on load. Frames appear together.
5. Animation requires a user cause. Nothing animates on idle.
6. `prefers-reduced-motion: reduce` sets all durations to ≤ 100 ms and removes translates; movement becomes opacity change.
7. Performance: only `transform` and `opacity` are animated. Layout-affecting properties are never animated on the canvas.

---

## 6. Typography

### 6.1 Scale
The scale is a minor-third (1.2) ladder at its upper steps, refined downward to keep 14 px as the UI base and 15 px as the reading size for module content — the ratio description governs the ladder; the values below are the source of truth:

| Token | Size / line | Weight | Use |
|---|---|---|---|
| `text-display` | 28 / 34 | 600 | Empty-state and first-run headings |
| `text-title` | 18 / 24 | 600 | Sheet titles, workspace name |
| `text-heading` | 15 / 20 | 600 | Module titles in headers |
| `text-body` | 14 / 20 | 400 | UI default |
| `text-content` | 15 / 22 | 400 | Note and article body (inside modules) |
| `text-small` | 12 / 16 | 500 | Labels, metadata, tab names |
| `text-micro` | 11 / 14 | 500 | Badges, keyboard hints (uppercase not used) |
| `text-data` | 14 / 20, tabular | 500 | Numbers in modules (`font-variant-numeric: tabular-nums`) |

The tokens file is generated from the values in this table. Modules may use `text-content` and `text-data`; they may not define their own sizes outside a scale step.

### 6.2 Rules
- Sentence case everywhere. No all-caps labels.
- Measure: 60–72 characters for prose; sheets cap at 560 px.
- Numbers in data modules are tabular and right-aligned in tables.
- Mono is used for IDs, paths, JSON and keyboard hints, never for prose.

---

## 7. Space, shape, elevation

- **Spacing:** 4 px base; steps 4, 8, 12, 16, 24, 32, 48, 64.
- **Radius:** controls 6 px; tiles 10 px (or 4 in Square); sheets and palette 14 px; badges 999 px.
- **Borders:** hairline 1 px in neutral-4; strong 1 px in neutral-3 for inputs. No double borders.
- **Elevation:** three levels only.
  - E0: canvas tiles at rest — 1 px border, no shadow.
  - E1: hovered or selected tile — 1 px accent-tinted border + `0 1px 2px` ambient shadow at 6% opacity.
  - E2: dragged frame, menus, palette — `0 8px 24px` at 12% opacity in Paper; in Ink, use a 1 px lighter top border instead of shadow (shadows are unreadable on dark surfaces).
- No glass, no blur, no gradient fills on tiles. There are no translucent *surfaces* in v1; the alpha values above are shadow opacities only.

---

## 8. Iconography

- **Library:** Lucide (ISC licence). Stroke 1.5 px at 16 px and 20 px sizes. No mixing of icon libraries in host UI.
- **Module icons:** each module type supplies one 24 px icon in the same stroke style, or uses a Lucide name from an allowlist. Third-party modules may supply an SVG, which is sanitised (no scripts, no external references, max 8 KB) at install.
- Icons are decorative unless they carry state; state icons always have text labels available to assistive technology.

---

## 9. Module design standards

Every module (first- or third-party) must meet this standard to pass review.

### 9.1 Anatomy
- **Header** (in host chrome): icon, title (`text-heading`, truncated with tooltip), status dot, menu.
- **Body:** module content. Default padding 12 px (Compact 9 px), 16 px in Comfortable for text-heavy modules (Notes, Reading panel).
- **Footer** (optional, 28 px): "as of" time, connection chips, counts. Always the same height across modules.
- **Summary render** (for zoom 25–59%): one headline figure and one line of context, using `text-title` for the figure. Optional: modules that declare none get the host default ([06 §2.3](06-modules-plugins.md#23-level-of-detail)).
- **Glyph render** (below 25%): no module code; host draws the icon and title.

### 9.2 Required components
Every module renders its empty, loading, stale, error and read-only states through the host's components: first-party via `<EmptyState>`, `<LoadingSkeleton>`, `<StaleBanner>`, `<ErrorState>`, `<ReadOnlyNotice>` from `packages/ui`; third-party by emitting the matching view-tree nodes (`Empty`, `Error`, `Progress`, status vocabulary) that the host renders with those components ([04 §4.3](#43-module-theming-rules)). Modules may add copy, not new visual treatments.

### 9.3 Density and interaction
- Lists: 36 px rows comfortable, 28 px compact; hover reveals row actions; keyboard focus shows the same row focus ring.
- Buttons inside modules use the host button component. A module cannot define a button style.
- Destructive actions inside modules go through the host confirm sheet.

### 9.4 Empty states (all modules)
Pattern: a 24 px icon in neutral-7, one sentence of what this module shows, one primary action. Examples:
- Tasks: "No tasks yet. Add one, or drop a task here from another module." [Add task]
- Feed reader: "Add a feed to start reading." [Add feed]
- Server status: "Nothing is being watched. Add an address to check." [Add check]

### 9.5 Loading states
Skeleton at final geometry, pulse at 1.2 s, shown after 150 ms. Text skeletons use neutral-2 bars. A module that has cached data renders the cache immediately and shows the stale dot while refreshing; it never blanks.

### 9.6 Error states
Pattern: status icon, "This module couldn't load its data." or the module's own plain message, the last-good data if any, [Retry], [View details]. Details show the error category, time, and an ID for the logs. No stack traces in the default view.

---

## 10. Workspace templates (visual)

Built-in templates are designed as compositions, not as tiles dropped on a grid. Each has a stated composition and a reason.

| Template | Composition | Purpose |
|---|---|---|
| **Start here** (default) | Calendar large left; Tasks and Feed stacked right; Reading panel bottom-right; Server status small top-left; Project hub bottom-left | A weekday overview that demonstrates a binding with no explanation. **Canonical composition** — [03 S1](03-ux-interaction.md#7-screens) describes the same six modules, and this table is the layout reference |
| **Project** | Project hub centre; Tasks left; Notes right; Calendar bottom | Shows `scopes` and `drops-to` in one place |
| **Reading** | Feed list narrow left; Reading panel wide right; Notes below Reading panel | Shows `feeds` and "Add to note" |
| **Home lab** | Server status large; Chart of uptime right; Notes for runbooks below | The self-hoster's first screen |
| **Blank** | Empty canvas with a single hint card | For users who know what they want |

Templates ship as `.mosaic.json` files without data, and carry thumbnails generated by the app. Thumbnails are rendered with the same tokens, and are regenerated when a theme changes.

---

## 11. Empty canvas, loading canvas, error canvas

- **Empty canvas:** a centred card (surface-raised, E1) with a short sentence, two actions ("Add module", "Start from template"), and a keyboard hint. Its geometry is the same as a frame so that adding a first module does not jump the view.
- **Loading canvas:** a neutral ground with skeleton frames at stored geometry. Never a full-page spinner.
- **Error canvas:** the ground stays; a banner appears at the top with the cause, and the canvas remains usable. A full-page error is reserved for failures before any workspace has loaded.

---

## 12. Accessibility in the visual system

- Focus ring tokens are defined per theme, not computed per component.
- There are no translucent surfaces in v1 (§7); `prefers-reduced-transparency` therefore has nothing to change, and the rule is kept for future surfaces.
- Forced colours mode (Windows High Contrast): the status shapes and borders must remain visible. Components use `border` for structure and do not rely on `box-shadow`.
- The palette and sheets support `forced-colors` as a test case.

---

## 13. Build-time design checks

Part of CI ([10 §4](10-testing-performance.md#4-ui-and-accessibility-tests)):
1. Contrast check for every semantic token pair, across all themes and glazes.
2. A lint rule forbidding raw colour literals and primitive token references in components.
3. A visual regression snapshot of the Start here template, of each module in each state, and of the mobile stack, across Paper and Ink.
4. axe-core scan on every screen in each theme.
5. A check that every module state in §9 has a rendered fixture.

---

## 14. Design deliverables before Milestone 1

1. Tokens file with all themes and glazes, generated CSS, contrast report.
2. Icon set: 9 first-party module icons and the mark, drawn to the stroke spec.
3. Component inventory for `packages/ui`: Button, IconButton, Menu, Sheet, Palette, Tabs, Toggle, Field, Select, SegmentedControl, Tooltip, Toast, Badge, StatusDot, Skeleton, EmptyState, ErrorState, Frame chrome. Built on Radix UI primitives (MIT), styled with tokens. Batch 1 landed: Button, IconButton, Badge, StatusDot, Skeleton, EmptyState, ErrorState, StaleBanner, ReadOnlyNotice (week 2). Batch 2 landed: Toggle, Field, TextInput, Select, SegmentedControl, Tabs, Tooltip, Menu, Sheet, ToastStack (week 3) — Palette and Frame chrome are host-specific and land with apps/web. Tabs use automatic activation (arrows activate in one keystroke; panels are client-state-only); Sheet returns focus itself because Radix's restore targets its trigger, which a controlled sheet does not render. Each of these libraries is recorded in ADR-0015 ([05 §11](05-architecture.md#11-architecture-decision-records-adrs-to-write-first)).
4. A one-page "Module visual checklist" for module authors, derived from §9.
5. Clickable prototype of S1, S3 (Use and Edit), S4, and the mobile stack, for usability test in Milestone 2.
