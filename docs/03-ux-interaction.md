# 03 — UX and Interaction Specification

Deliverables 5 and 6: UX and interaction specification, and screen-by-screen interface descriptions. Visual tokens are in [04](04-design-system.md); this document is binding on behaviour.

---

## 1. The interaction model

Mosaic has three layers of interoperation. Designers and agents must not add a fourth without an ADR.

| Layer | What it is | How the user experiences it | Needs wiring? |
|---|---|---|---|
| **1. Shared entities** | Projects, tasks, events, notes, articles, sources live in one workspace store. Any module can show them. | A task appears in the Tasks module, the Project hub, and the Calendar if it has a due date. Drag a task onto a project hub to link it. | No |
| **2. Ambient context** | Selection, a time window, and an active project are workspace-level context that modules can read. | Select a day in the Calendar; the Tasks module (if it is set to follow context) filters to that day. | No, but the module must opt in, and a visible chip shows the context it follows. |
| **3. Typed bindings** | Explicit, drawn edges between ports, from a closed set of five kinds. | Drag from the Feed's article port to the Reading panel's input port; an edge appears; the panel shows the selected article. | Yes, and it is the last resort. |

Ambient context is a first-class layer with its own requirements: publishing it requires the `context.write` capability on a context port; reading it requires the module to declare which context keys it honours; the read side is covered by MOD-REQ-CTX (below). It is not an undocumented side channel.

### 1.1 The rules that make it coherent

- **R1 — Most interop needs no edge.** If two modules can share something through entities or context, that is preferred to a binding. The UI suggests this: dragging an article onto a Notes frame creates a reference, not an edge.
- **R2 — An edge always says what it does.** Each edge has a kind, a label chip on hover (e.g. "shows article"), and an inspector entry that says in one sentence what changes when the source changes.
- **R3 — Edges are hidden until relevant.** They are drawn at 35% opacity when idle, 100% when either end is selected or hovered, and never drawn between frames more than 2 viewports apart.
- **R4 — No arbitrary wires.** A port only accepts a connection when the value type and kind are compatible. Incompatible targets show a dashed "won't accept" outline and the reason in a tooltip.
- **R5 — Every connection has a non-drag equivalent.** "Link to…" in the frame's context menu, and "Send to…" for entities.

### 1.2 The five connection kinds

| Kind | Source → target | Meaning | Example |
|---|---|---|---|
| `feeds` | output → input | Target displays or processes the source's current value. | Feed list → Reading panel |
| `scopes` | context → input | Target restricts its content to the source's context. | Project hub (context) → Tasks (input): show this project's tasks |
| `drops-to` | entity drag → action port | Dropping an entity of a given kind performs the action. | Task → Project hub: "add to project" |
| `reveals` | output (EntityRef) → target focus | Selecting in source brings target to focus or scrolls it. Non-destructive. | Calendar event click → Notes: open the event's note |
| `shares-time` | TimeRange → TimeRange | Two modules show the same time window, and moving one moves the other. | Calendar week → Chart x-axis (the Chart module declares a `TimeRange` input for its x-axis window; see [06 §8.1](06-modules-plugins.md#81-compatibility) — without that port the example does not build) |

Connections are not a flow language. There are no transforms except *projecting a field* (e.g. `article.title`), chosen from the value's schema, and no conditions.

---

## 2. The canvas

### 2.1 Modes

Mosaic has two modes per canvas. This is the most important protection against accidental edits.

| Mode | Frames | Pointer on frame body | Pointer on empty space | Use |
|---|---|---|---|---|
| **Use** (default) | Locked to geometry; modules are fully interactive | Interacts with the module | Pan | Living in the workspace |
| **Edit** | Movable, resizable, groupable; module body is inert until double-click or Enter | Selects and drags the frame | Marquee select | Arranging |

Toggle: `E`, or the Edit button in the top bar. Entering Edit shows a 2 px accent outline on every frame and the grid. Leaving Edit removes both. Keyboard focus inside a module keeps Use semantics regardless of mode.

### 2.2 Gestures

| Gesture | Mode | Result |
|---|---|---|
| Drag empty space | Use | Pan |
| Drag empty space | Edit | Marquee select; Shift adds, Alt subtracts |
| Space + drag | Any | Pan (works over frames) |
| Two-finger drag / trackpad scroll | Any | Pan |
| Pinch / Ctrl + wheel | Any | Zoom anchored at pointer |
| Drag frame header | Edit | Move (snaps; Alt disables snapping) |
| Drag frame edge or corner | Edit | Resize (8 handles; Shift keeps aspect ratio) |
| Double-click frame | Edit | Enter Use mode on that frame (focus module) |
| Drag an entity from a module | Any | Drag ghost; valid targets highlight; drop performs `drops-to` or creates a reference |
| Drag from a port dot | Edit or Use | Rubber-band a connection; valid targets highlight |
| Right-click / long-press | Any | Context menu for the target |

### 2.3 Snapping

- Grid: 8 world units (Edit mode, default on). Grid density changes with zoom: below 50% zoom, the grid is 64 units.
- Edges and centres: snap to other frames' edges and centres within 6 screen pixels.
- Equal spacing: when a frame lands between two neighbours with equal gaps, a short guide shows the gap; snapping to the gap is allowed.
- Snap guides are drawn on the SVG overlay layer, not in the frames.
- Alt/Option held during a gesture disables all snapping for that gesture.

### 2.4 Groups, layering and lock

- **Group** (Cmd/Ctrl-G): a persistent group. Selecting any member selects the group; moving moves all members. Ungroup with Shift-Cmd/Ctrl-G. Groups are flat in v1.
- **Layering**: Bring to front `]` (Cmd/Ctrl-`]` to top), send to back `[`. Stacking order is visible in the Outline view.
- **Lock** (Cmd/Ctrl-Shift-K): locked frames cannot be moved, resized, or deleted without unlocking; modules remain interactive. A lock glyph shows in the header in Edit mode only.

### 2.5 Zoom levels and level of detail

Zoom changes how a module presents, not only its size. Each module declares up to three LOD renders; the host supplies defaults when it does not ([06 §2.3](06-modules-plugins.md#23-level-of-detail)):

| Zoom | Level | Presentation |
|---|---|---|
| ≥ 60% | Full | Module renders normally |
| 25%–59% | Summary | Module renders its declared summary, or the host default: frame title, status, one key figure (e.g. "3 due today"). Summary-level instances are throttled (subscriptions at most 1 Hz) |
| < 25% | Glyph | Frame is a tinted tile with icon and title only; no module code is mounted |

Below 25% the module is not mounted at all. This is the main performance lever for large canvases, and it is also what makes an overview readable.

---

## 3. Keyboard and commands

### 3.1 Principles
- Every command is in the palette with its shortcut shown.
- Shortcuts use Cmd on macOS and Ctrl elsewhere. Single-key shortcuts only work when focus is on the canvas, not in an input.
- Focus is always visible. Focus moves in a predictable order: top bar → canvas tabs → canvas → frames (in stack order) → sheets.

### 3.2 Canvas focus model
The canvas is a focusable region. Arrow keys move a selection of frames by one grid step in Edit mode (Shift: 8 steps). `Tab` cycles through frames in stack order; `Enter` enters Use mode on the focused frame; `Esc` exits the module back to the frame, then to the canvas.

### 3.3 Module focus model
Inside a module, the module owns the keyboard. `Esc` returns focus to the frame. Modules must not trap focus; they must declare their keyboard map so the palette can list their commands.

### 3.4 Command palette (Cmd/Ctrl-K)
Lists: host commands, the focused module's commands, module commands for all instances on the canvas (grouped by frame name), and entities by name (Projects, Tasks, Notes, Articles). Typing `>` restricts to commands; `#` to entities; `@` to frames. Results rank by recency and by proximity to the focused frame.

### 3.5 Outline view
Opened with Cmd/Ctrl-Shift-O or from the top bar. A side sheet showing a tree: workspace → canvases → frames (stack order) → entities of each frame. Arrow keys navigate, Enter focuses the frame on the canvas, Space selects, F2 renames. Outline is the accessible equivalent of the canvas (see §9).

### 3.6 Keyboard map

| Action | Keys |
|---|---|
| Toggle Edit / Use | `E` |
| Command palette | Cmd/Ctrl-K |
| Outline | Cmd/Ctrl-Shift-O |
| Undo / Redo | Cmd/Ctrl-Z / Cmd/Ctrl-Shift-Z |
| Select all | Cmd/Ctrl-A (canvas focus; yields to the browser only inside inputs) |
| Duplicate | Cmd/Ctrl-Shift-D (Cmd/Ctrl-D is the browser bookmark; not used) |
| Paste (frames, entities) | Cmd/Ctrl-V, after Copy (Cmd/Ctrl-C on a selection copies) |
| Delete (to trash) | Delete / Backspace |
| Group / ungroup | Cmd/Ctrl-G / Cmd/Ctrl-Shift-G |
| Lock / unlock | Cmd/Ctrl-Shift-K (Cmd/Ctrl-L is the browser address bar; not used) |
| Bring to front / send to back | Cmd/Ctrl-] / Cmd/Ctrl-[ |
| Forward / backward one | `]` / `[` |
| Zoom in / out / to fit / 100% | Cmd/Ctrl-= / Cmd/Ctrl-- / Shift-1 / Cmd/Ctrl-0 |
| Zoom to selection | Shift-2 |
| Next / previous canvas | Cmd/Ctrl-Shift-] / Cmd/Ctrl-Shift-[ |
| Open module config | Cmd/Ctrl-, when a frame is selected |
| Link to… | Cmd/Ctrl-Shift-L |

Shortcut rule: the map avoids every browser-reserved chord it can (Cmd-T, Cmd-W, Cmd-N, Cmd-R, Cmd-L, Cmd-D), and where a host shortcut shares a browser chord it takes precedence only when the canvas has focus. Shortcuts are remappable in P1.

### 3.7 Ambient context requirement (MOD-REQ-CTX)
A module that reads ambient context must:
1. Declare which context keys it honours in its manifest (`honoursContext: ['timeWindow']`).
2. Show a chip in its footer naming the context it follows ("Following: week of 9 Dec"), with a "Stop following" action.
3. Work correctly with no context set (it shows everything or its own default; context is a filter, never a requirement).

The validator rejects a module that reads context without declaring honours it; the host never delivers a context key the module has not declared.

---

## 4. Context menus

Context menus are short, consistent, and never exceed 9 items before a submenu.

| Target | Items (in order) |
|---|---|
| Empty canvas | Add module… · Paste · Select all · Zoom to fit · Canvas settings |
| Frame | Open · Configure… · Duplicate · Lock · Bring forward · Send backward · Group · Link to… · Send to… · Copy as bundle fragment · Remove from canvas · Move to trash |
| Multi-selection | Group · Align (submenu) · Distribute (submenu) · Duplicate · Lock · Delete |
| Port | Connect… (shows compatible targets) · Disconnect · What does this do? |
| Edge | Inspect connection · Change kind (compatible only) · Remove |
| Entity (in a module) | Open · Send to… · Copy link · Move to trash |

"Send to…" is the non-drag alternative for entity drops. It lists frames whose modules accept the entity kind, with the action name ("Add to project").

---

## 5. Module chrome

Every frame has the same chrome regardless of module:

```
┌ ● Tasks — Q1 launch              ⋯  ⤢ ┐   header 32px: status dot, title, menu, expand
│                                        │
│   module content                       │   content: module-owned
│                                        │
└ ⟷ port● (input)    output● (feeds) ⟶  ┘   port dots appear in Edit mode or when linking
```

- **Status dot**: ok (none, no dot), loading (pulse, 1.2 s), stale (amber, tooltip "as of 14:20"), degraded (amber, partial), error (red).
- **Header menu** (⋯): Configure, Refresh, Send to…, Lock, Remove. Module-specific commands sit below a divider.
- **Expand** (⤢): Use mode full-canvas focus, `Esc` returns.
- Headers are hidden in Use mode unless the module is focused, to keep modules visually clean. Status dots are never hidden.

### 5.1 Configuration panel
Configuration opens in a right-hand inspector (a sheet on touch and narrow viewports). The panel is generated from the module's config schema:

- Sections from schema groups; field types map to controls: string → text field, enum → segmented control (≤ 4 options) or select, boolean → switch, number → stepper with unit, entity reference → entity picker, colour → swatch set of six glazes.
- Changes apply live (no Save button); each change is one undoable command, coalesced after 500 ms of inactivity.
- A "Reset to defaults" link per section; a "Show raw config" disclosure for developers.
- Validation is inline, next to the field. An invalid value keeps the previous valid value in the module until corrected.

### 5.2 Connection inspector
Shown when an edge is selected. Contents: source and target (with frame names), the kind, a one-sentence description of its effect, the projected field if any, "Disconnect", and "Test" which shows the current value flowing across it.

---

## 6. Workspace navigation

### 6.1 Top bar
Left to right: workspace menu (name, switch, new, duplicate, settings) · canvas tabs (scroll horizontally, overflow menu) · mode toggle (Use / Edit) · Outline · Palette · Share · account. Height 44 px. The top bar can be hidden with `Ctrl/Cmd-.` for a full-bleed canvas; a thin 4 px strip reveals it on hover or focus.

### 6.2 Canvas tabs
Tabs are compact, show the canvas name, and reveal a menu on right-click (Rename, Duplicate, Move to trash, Make mobile order from here). Maximum 12 visible tabs; more go to the overflow menu.

### 6.3 Workspace switcher
A sheet listing workspaces with a small mosaic thumbnail (a rendered miniature of the first canvas, generated at save and cached). Actions: switch, new from template, duplicate, import, export, delete.

### 6.4 Navigation without a mouse
The top bar is reachable by `Tab` from the canvas. Canvas tabs are a `tablist` with arrow-key navigation. The palette is the universal fallback.

---

## 7. Screens

Each screen lists its purpose, its primary elements, its states, and its exit. Layouts are described for desktop (≥ 1024 px) and adapted in §8 for phones.

### S1 — First run
**Purpose:** create an account and reach a working workspace in under 60 seconds.
- Step 1: "Create your workspace" with one field (name, default "My Mosaic") and a password field. Password requirements shown as a live checklist, not a blocking modal.
- Step 2: "Pick a starting point": three cards with thumbnails: **Start here** (recommended: Calendar, Tasks, Feed, Reading panel, Project hub, Server status placeholder), **Blank**, **Import file**. Hovering shows a 3-second looping preview of the template.
- Step 3: the workspace opens on the chosen template with a single, dismissible hint: "Drag a module to move it. Press E to arrange." No tour.
- Exit: S3 in Use mode.

The Start here composition above is the **canonical** one; [04 §10](04-design-system.md#10-workspace-templates-visual) restates it and the template's `.mosaic.json` is generated from this description.

### S2 — Template gallery
**Purpose:** choose a starting point at any time.
- Grid of template cards: thumbnail, name, one-line description, module chips (icons), author, version. Filters: Built-in, Mine, Community (P1).
- Preview pane: the template rendered read-only at fit zoom. "Use template" creates a new workspace; "Add canvas from template" appends a canvas.
- States: loading (skeleton cards with the same aspect ratio), empty ("No templates yet. Save a workspace as a template from its menu."), error (inline, retry).

### S3 — Canvas (Use and Edit)
**Purpose:** the product. Described in §2–§5.
- Default frame placement for a new module: centre of the viewport, at the module's declared default size in world units (`defaultSize`, e.g. 360 × 420), offset to avoid overlap.
- Empty canvas (new canvas): centred card "This canvas is empty. Add a module, or start from a template" with two buttons, and a keyboard hint `⌘K`. Disappears on first frame.
- Loading: skeleton frames at the stored geometry, with a 150 ms delay before showing anything (no flash for fast loads).

### S4 — Module library (Add module…)
**Purpose:** place a module.
- A sheet with a search field and a grid of module types: icon, name, one-line description, data source hint ("Local" / "Needs connection"), trust badge for third-party ("Third-party · sandboxed").
- Selecting a module places it at the viewport centre and focuses its configuration if it has required config (e.g. a Feed reader needs a feed).
- States: no results ("No module matches 'x'. Install a plugin from a URL?"); plugin installing (progress row in the list).

### S5 — Module configuration
Described in §5.1.

### S6 — Connection inspector and "Link to…"
- "Link to…" opens a list of the frame's ports (output), then compatible targets (inputs) with their frame names; choose kind (only the kinds valid for this port pair are offered, with one recommended and labelled).
- Incompatible targets appear disabled with the reason ("Reading panel accepts articles, not events").

### S7 — Outline view
Described in §3.5. Has a search field that filters the tree and keeps ancestors visible.

### S8 — Command palette
Described in §3.4. Shows the last five commands on open. Empty result state: "No match. Try a frame name, an entity, or '>' for commands."

### S9 — Workspace manager
A full page listing all workspaces: name, last opened, size on disk, canvases, modules, shared status. Bulk actions: export, delete (to trash), duplicate. Trash list shows deleted workspaces and canvases with restore for 30 days.

### S10 — Import and export
- Export: choose workspace, choose scope: **Structure only** (default; canvases, frames, instances, configs, bindings, templates references) or **Structure and data** (adds entities and module state; with an explicit warning that the file contains personal data). Output: a `.mosaic.json` file. Plugin references list the versions required.
- Import: file picker or drop. Runs a validation pass and shows a dry-run summary: "3 canvases, 14 modules (2 require plugin 'dev.x.y' ≥ 1.2, not installed), 9 bindings, 0 errors". Options: import as new workspace (default), or merge into an existing one (P1). Missing plugins import as placeholders.
- States: validating (progress with count), invalid (line-level errors from the validator, with "Copy error report"), success.

### S11 — Settings and plugins
- Account: change password, sessions list, sign out everywhere.
- Appearance: theme, density, motion (system / reduce), canvas texture.
- Plugins: installed list with version, publisher, granted capabilities, status (active / disabled / error), and actions: Configure grants, Update, Disable, Uninstall. "Install plugin" offers URL, file, and (P1) index.
- Data: backups (instructions and last backup time from the server), trash retention, crash log export.

### S12 — Share
- Private (default). "Create read-only link" generates an unguessable token; the viewer sees the canvases at fit zoom with modules rendered as **static summaries** ("shared summary" label). Module state and entity bodies are never included ([08 §13.4](08-security.md#134-shares)).
- Revoke link. Links show last viewed time. No analytics.

### S13 — Mobile stack
See §8.

### S14 — Recovery and error screens
- Server unreachable: a top banner, "Working offline. 3 changes waiting to sync." Canvas remains fully usable.
- Sync conflict: sheet, "This layout changed on another device. Keep mine / Keep theirs / Review" with a side-by-side outline diff.
- Corrupted workspace document (validation failed on load): the app opens the Outline view in read-only recovery mode, lists the offending records, and offers "Restore from last good revision".
- Unknown route: short page with link to workspace list.

---

## 8. Mobile

Phones (≤ 600 px) and small tablets in portrait use a **stack projection** of the same canvas. The projection is a function of the document and the canvas's `mobileOrder`; it is not a separate document.

| Element | Behaviour |
|---|---|
| Layout | Frames stacked vertically in `mobileOrder`, full width, natural height capped at 80vh (scrollable within). |
| Navigation | Bottom bar: canvas switcher (tabs become a segmented control if ≤ 4 canvases), Outline, Palette, More. |
| Interaction | Each module is fully interactive. Pinch-zoom is disabled on the stack. |
| Reorder | Long-press a frame header, then drag up or down, or use "Move up / Move down" in the frame menu. Reorder is the only geometry change allowed on phones. |
| Entity movement | Long-press an entity → "Send to…" sheet. No drag-and-drop required. |
| Bindings | Shown as a "Connected to" line in the frame footer. Create and remove via "Link to…". |
| Configuration | Full-screen sheet, not the right inspector. |
| Edit mode | Not available. Spatial layout is edited on tablet or desktop. |
| Landscape tablets (≥ 900 px) | Desktop canvas, but touch targets follow the 44 px rule. |

Touch targets: 44 × 44 px minimum on touch devices, 24 × 24 px with pointer. Port dots on touch are 44 px hit areas even though they draw at 10 px.

Mobile rationale: the stack is the honest answer to "infinite canvas on a phone" (see [01 §5 D](01-vision-market.md#5-attacking-the-concept)). Phones receive every module and every entity action; they do not receive spatial authoring.

---

## 9. Accessibility

Target: WCAG 2.2 AA for host UI and first-party modules. Third-party modules are required to meet the same standard for their own content; because third-party content is rendered by the host from the view tree, the host's components carry most of the burden, and the validator checks what it can (contrast of declared tokens, presence of accessible names on declared controls). The rest is the author's responsibility, disclosed in the plugin listing.

### 9.1 Structure
- **Outline is the accessible canvas.** Every frame, entity, and binding is reachable through the Outline view with a tree role (`role="tree"`) and full keyboard support. Screen-reader users are directed to it in the first-run hint.
- Each frame is a `section` with `aria-labelledby` pointing to its title. The canvas is `role="application"` only while in Edit mode, to avoid hijacking browse-mode navigation otherwise.
- Landmarks: `header` (top bar), `main` (canvas), `complementary` (inspector), `navigation` (canvas tabs).

### 9.2 Operation
- Every mouse gesture has a keyboard or menu equivalent (§2.2, §3, §4). Drag-and-drop always has "Send to…" or "Link to…".
- Drag operations announce through an `aria-live="assertive"` region: "Moved Tasks to column 3 of 5", "Dropped task on Project hub. Added to project Q1 launch."
- Focus is not obscured by sheets or the header (WCAG 2.4.11): scroll-into-view on focus with a 16 px margin.
- Target size: 24 px minimum (2.5.8); 44 px on touch.
- Dragging is never the only path (2.5.7).
- Keyboard shortcuts can be turned off in settings (2.1.4 requires a way to disable single-key shortcuts; Mosaic's single keys only act when the canvas has focus, and can be disabled entirely).

### 9.3 Perception
- Contrast: text 4.5:1, UI components and focus indicators 3:1 against adjacent colours, in all four themes (tokens are verified by a build-time check, [04 §3](04-design-system.md#3-colour)).
- Colour is never the only signal: the status dot has a shape and an icon, not just hue; bindings have text labels in the inspector.
- Reduced motion: all non-essential motion is removed; state changes become opacity changes of ≤ 100 ms ([04 §5](04-design-system.md#5-motion)).
- Text can be resized to 200% without loss of content: frame content reflows; the canvas zoom is independent of text size.

### 9.4 Cognitive
- One concept per screen; progressive disclosure for config.
- Every destructive action names what will be lost ("Move Tasks — Q1 launch to trash? You can restore it for 30 days.").
- Error messages state what happened, what the user can do, and whether data was lost.

---

## 10. Copy and voice

- Short, concrete, sentence case. "Move to trash", not "Delete permanently". "Couldn't reach the feed. Showing the copy from 14:20." not "Error 502".
- Module errors are plain: "This module stopped working. Your other modules are fine." Then Retry, Reset module, View details.
- No exclamation marks. No "Oops". No marketing in the product.
- Explain the binding system in the inspector sentence, not in a tutorial: "Shows the article you select in Feed reader."

---

## 11. Motion (summary; tokens in 04)

- Motion explains a change. It never plays on load unless a user action caused it.
- Frame drop settles with a 160 ms ease-out; snap is instant on the guide line and 90 ms on the frame.
- Connections draw in over 240 ms when created; removal fades over 120 ms.
- Sheets and the palette open in 200 ms; the canvas never animates when panning or zooming with a pointer (it follows the pointer 1:1). Programmatic zoom-to-fit animates over 320 ms.
- Entity "Send to…" success: the target frame's header flashes the accent once for 300 ms.

---

## 12. Interaction states checklist

Every screen and every module must define all of these before it ships:

| State | Required |
|---|---|
| Empty | Yes: explains what goes here and offers one action. |
| Loading | Yes: skeleton at final geometry; no spinner-only states; delayed 150 ms. |
| Stale | For any module with external data: "as of" time. |
| Partial / degraded | Yes: what works and what does not. |
| Error | Yes: cause in plain words, retry, and data-loss statement. |
| Offline | Yes: local data usable, remote labelled. |
| Disabled / missing plugin | Yes: placeholder with install / re-enable action and preserved config. |
| Read-only (shared link, recovery) | Yes: no edit affordances; a single clear label. |
