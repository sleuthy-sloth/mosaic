# 01 — Vision and Market

Deliverables 1 and 2: executive vision, and market/competitor analysis with sources.

---

## 1. Executive vision

### The problem

Knowledge workers keep their working life in six to ten tabs that never talk to each other. A calendar in one, tasks in another, a reading list in a third, a home-server dashboard in a fourth, a spreadsheet in a fifth. The information is related — the meeting references the project, the project has open tasks, the article explains the decision — and the software refuses to know that. Every existing answer picks one axis and abandons the others:

- **Dashboards** (Home Assistant Lovelace, Homepage, Glance, Dashy) give you *live data in a rigid grid*, configured in YAML, owned by nobody's design sense.
- **Canvases** (Miro, Freeform, Obsidian Canvas, Milanote, Heptabase) give you *free spatial arrangement of dead things* — notes, images, ink.
- **Databases** (Notion, Coda) give you *structure without space*: rows in views, pages in a tree, no geography.

Nobody ships live, interactive content on a free spatial arrangement, with the content able to affect the content beside it.

### The product

Mosaic is a workspace you build out of **modules** on a **canvas**. A module is a small, complete application — a month calendar, a task board, a Grafana-style chart, a feed reader — with a real address on the canvas. Modules share one workspace data space, so a `Project` is the same object whether a task board, a document panel, or a burndown chart is looking at it. Modules can also be **bound** to one another: select an article in a feed, and the reading panel beside it shows that article; drag a calendar event onto a day cell, and it lands there.

Three claims define it:

1. **A module is an application, not a widget.** It has state, commands, keyboard behaviour, and its own failure surface. It runs as a real DOM app in a sandboxed host, not as a rendered image.
2. **Interoperability is structural, not scripted.** Shared entities, ambient context, and typed ports. There is no scripting language, no expression builder, no flow graph.
3. **The workspace is a portable file.** One documented bundle format, versioned, human-inspectable, exportable, importable, self-hostable, and — this is a competitive feature, not a footnote — survivable if the project dies.

### Who it is for

Mosaic is for the person who currently maintains a self-hosted dashboard **and** a Miro board **and** a Notion workspace, and who has thought, at least once, "I could build this myself if I had a month." That is a small market by consumer standards and a very good market by open-source standards: they self-host, they file good bug reports, they write plugins, and they will pay for hosting rather than run a server.

It is **not** for the person who wants a pretty start page in five minutes (they should use Glance), nor for a team running enterprise workshops (Miro), nor for a writer with a Zettelkasten (Obsidian).

### The long-term shape

| Horizon | What exists |
|---|---|
| v1.0 (week ~22) | Self-hosted single-user product. 8–10 first-party modules. Canvas, bindings, templates, import/export, offline. Local plugin install, sandboxed. |
| v1.x (~6 months) | Public template gallery, curated static plugin index, sharing, read-only public workspaces, mobile layout, iCal/RSS/CalDAV/Home-Assistant integrations. |
| v2 (~12–18 months) | Hosted tier. Multi-user workspaces. Registry with signing and review. Agent surface (see §6). |

---

## 2. Product principles

These are tie-breakers when a design decision is ambiguous, in priority order.

1. **The module is the product; the canvas is the room.** A beautiful canvas with a broken calendar is a failure. Module quality is the primary axis of investment.
2. **Quiet by default, loud on demand.** Chrome fades when idle. Borders, handles, and labels appear on hover, focus, or selection. A workspace not being edited should look like a composed surface, not an editor.
3. **Direct manipulation beats configuration.** If a behaviour requires a settings form where a drag would do, the drag wins. There is no YAML. There is no config file for the workspace.
4. **Nothing you can build should require you to read documentation.** Progressive disclosure during first run; every advanced capability is discoverable from the thing it affects.
5. **Degrade, never collapse.** One module failing must never blank the workspace. One broken feed must never blank the module.
6. **Your data leaves in a form that still works.** Export is a first-class product surface. If the spatial arrangement is lost in export, the export is broken (this is exactly the failure Milanote/Miro/Heptabase users report).
7. **Escape hatches are designed, not tolerated.** Keyboard for everything. Outline view for every canvas. URL for every view. Local file for every workspace.
8. **No unearned cleverness.** No auto-arrangement that fights the user. No AI feature that cannot be undone by one undo.

---

## 3. Market and competitor analysis

### 3.1 The four adjacent categories

| Category | Representative products | What they own | Structural limit |
|---|---|---|---|
| Live dashboards | Home Assistant Lovelace, Homepage, Glance, Dashy, Homarr | Live, bidirectional data; deep integrations | Rigid grid; configuration as a second job; passive in practice |
| Infinite canvases | Miro, FigJam, Freeform, Obsidian Canvas, Milanote, Muse | Free spatial arrangement; collaboration; low friction | Content is dead (notes, images, ink); no data, no behaviour |
| Structured knowledge tools | Notion, Heptabase, Milanote, Capacities | Structure, relations, databases | No geography, or geography bolted on; performance ceiling |
| Node/flow tools | n8n, Node-RED, Retool, Home Assistant automations | Real behaviour and wiring | Authoring cost is programming; not a workspace |

Mosaic is the intersection of the top two rows, with the wiring rigor of the fourth constrained to a vocabulary a non-programmer can use.

### 3.2 What each does well — and the complaint that recurs

Quotes below were gathered from primary sources (vendor docs, Hacker News item pages, Reddit threads) during research for this document; URLs are given so each can be re-verified before publication.

**Home Assistant Lovelace** — the only mainstream product where a dashboard is genuinely live and bidirectional, with a huge card ecosystem.
Its users' complaint is layout, not data:
> "lovelace is leaving me uninspired, I'm not looking for custom cards, or themes because they don't really change the issues I'm having. Cards are ugly. I've tried grids, normal cards and various other layouts. I can't get anything laid out as I want and I can't find a good solution." — r/homeassistant, [thread](https://www.reddit.com/r/homeassistant/comments/u1zzup/homeassistant_dashboards_lovelace_is_clunky_ugly/)

And its most damaging signal is behavioural — developers abandon it and rebuild the front end themselves (2025–26 threads: "Finally gave up on HA Dashboards and build a fully responsive home app", "replaced my dashboard with a Vue 3 custom panel", "talking to HA over WebSocket"). When users rewrite your UI layer, the UI layer is the product gap.

**Glance / Homepage / Dashy** — the self-hosted dashboard triad, and a clean illustration of the category's tradeoff triangle:
- Glance: "No drag-and-drop. No GUI editor. You write YAML, you reload the page, it works." ([comparison](https://sumguy.com/glance-vs-homepage-vs-dashy/))
- Homepage: the best widget library in self-hosting, at the cost of four YAML files and `HOMEPAGE_ALLOWED_HOSTS` archaeology.
- Dashy: the most capable editor, and the most honest verdict in the category: *"It is the most powerful of the three. It is also the most likely to make you feel like you're maintaining a second homelab just to run your homelab dashboard."* (same source)

The pattern: **capability is inversely proportional to approachability, and every one of them is passive.** None supports dragging a value from one card into another.

**Notion** — the best structured-data layer in the category, and the clearest cautionary tale about scope creep. From a churn analysis of public complaints ([retentioncheck](https://retentioncheck.com/blog/notion-churn-analysis)):
> "Notion's USP was always simplicity… the attitude changed at some point from aggressive simplicity to feature bloat and now AI slop." · "My experience with Notion on an M2 MacBook Air is that it brings the machine to its knees." · "Instead of a personal knowledge base it becomes a company's knowledge base with little to no effort in improving 'singleplayer' experience."

Two transferable lessons: **feature count is a churn driver**, and **embeds are not interactive surfaces** — in Notion an arbitrary iframe collapses to a bookmark ([r/Notion](https://www.reddit.com/r/Notion/comments/1enw4nf/cant_embed_iframes_in_notion/)). The "module as a live surface" premise is exactly what Notion cannot do.

**Miro** — the deepest structured canvas (kanban, tables, cards with statuses), enterprise governance, and the best evidence that canvas structure works when it is *typed*.
Limits: the free tier keeps only the three most recently created boards editable ([Miro docs](https://help.miro.com/hc/en-us/articles/26543985153298-Downgrade-your-plan-reference)); no self-hosting at any tier; and export is the category's central failure — *"you're exporting a flattened snapshot, not the editable board structure, so a mass migration off Miro means redoing the actual board work"* ([meetrix](https://meetrix.io/blogs/open-source-whiteboard-tools/)).

**Apple Freeform** — the only zero-friction canvas ordinary people have, and therefore the best available test of whether people *want* a canvas. The evidence is uncomfortable and the most important finding in this research. From the canonical complaint thread ([r/apple](https://www.reddit.com/r/apple/comments/10m54zm/anyone_else_very_disappointed_with_freeform/)):
> "It felt clunky to always be using different apps for different things, and I thought Freeform would be a great combination of other Apple apps (with functionality from Notes, Keynote, Numbers, etc.). BUT after spending this week tying to collaborate with my partner on a house we're building… I find myself disappointed over how much is lacking."

The wishlist in that thread is an object-model spec: resize shapes, snap to grid, group and scale groups, lock objects, an **object tree sidebar**, preferences. And the loudest signal is not a missing feature but missing *purpose*: "Has anyone found a good use for Freeform?" (r/macapps), "Is Freeform reliable for serious work?" (r/applefreeform). A canvas with no semantics has to be justified by the user's imagination. **That is precisely what modules supply, and why Mosaic is not Freeform.**

**Obsidian Canvas** — proves canvas-as-view is popular, and proves the two failure modes:
> "it feels bolted on. I would love to have a more canvas first note taking app" · "Navigation in default Obsidian is one of the weakest points" — [HN](https://news.ycombinator.com/item?id=48291163)

and, from the project's own forum, *"links inside that canvas are not tracked by obsidian as links or linked mentions"* ([forum](https://forum.obsidian.md/t/when-is-obsidian-canvas-ever-going-to-be-actually-finished/76602)) plus a hard performance ceiling: embedded canvases *"currently not rendering text due to performance constraints"* (staff, same thread). Canvas content that the rest of the system cannot see is decoration — the direct argument for Mosaic's entity registry (D3).

**Heptabase** — the best execution of "canvas *is* the structure": atomic cards, one card on many boards, local-first, genuinely fast. Its limits are the ones Mosaic inverts:
- no free tier and **no plugin ecosystem** — *"if a workflow you need is missing, you wait for the team to build it or you go without"* ([review](https://aisotools.com/blog/heptabase-review-2026));
- **the canvas does not survive export** — *"the spatial arrangement… has no equivalent in a Markdown folder, so importing your export gives you the notes without the geography that made them useful"*;
- **mobile is a reading surface** — *"the whiteboard interaction is fundamentally desktop-shaped."*

### 3.3 The engine layer (build vs. buy)

| Candidate | Licence | Verdict |
|---|---|---|
| **tldraw SDK** | Proprietary. Since SDK 4.0 (Sept 2025) a licence key is **mandatory in production**; the free key is non-commercial and watermarked, commercial is a paid agreement ([LICENSE](https://raw.githubusercontent.com/tldraw/tldraw/main/LICENSE.md), [discussion](https://meetrix.io/blogs/open-source-whiteboard-tools/)) | **Rejected.** Cannot be the kernel of an AGPL/Apache open-source platform. Its shape (shapes, ink, camera) is also wrong for hosting live applications. |
| **React Flow (xyflow)** | MIT ([LICENSE](https://raw.githubusercontent.com/xyflow/xyflow/main/LICENSE)) | **Rejected as the canvas.** Its abstractions are a node graph: nodes snap to handles, edges are first-class, layout is flow-oriented. Mosaic's nodes are free-floating resizable windows with containment and z-order. Using it would mean fighting it. Keep it in the plugin toolbox for graph-shaped *modules*. |
| **Excalidraw** | MIT | **Rejected.** A drawing surface with no persistence model for application state. Useful as a *module*, not as the canvas. |
| **dnd-kit, react-moveable, react-zoom-pan-pinch** | MIT | **Not the engine.** Useful inside modules (list reordering, small handles). The canvas gesture/transform/snap layer is core IP and is ~1,200 lines; generic libraries will not survive multi-select + frames + snapping + touch. |
| **In-house engine** | ours | **Recommended.** See [05](05-architecture.md). |

The tldraw result is load-bearing: every mature canvas SDK in this space is either proprietary or has already relicensed once. Building the transform/selection/snap layer is not NIH syndrome; it is the only way an open-source platform can promise it will still build in three years.

### 3.4 Failure case worth studying: InVision

InVision ended service on 31 December 2024 ([Fast Company](https://www.fastcompany.com/91006037/invision-former-ux-trailblazer-ending-services-figma-adobe)). It had owned the canvas category; it answered Figma by adding a second canvas product (Freehand) instead of consolidating, sold Freehand to Miro in November 2023, then shut down and told users their assets would be deleted. Freehand was widely liked — *"Freehand has changed how I work with my team. It's phenomenal for documenting workflows"* (HN) — and was still wound down.

Three lessons Mosaic takes literally:
1. **Users' artefacts must not live inside one company's business model.** Hence: open format, self-host, export that preserves structure.
2. **A canvas tool without persistent artefacts is a meeting tool.** The workspaces have to be where the work *lives*, not where it is discussed.
3. **Stagnation, not competition, is the stated cause of death.** The category's post-mortems say "never did anything useful beyond that." Module depth is the survival strategy.

### 3.5 The specific gaps Mosaic targets

| # | Gap | Evidence | Why modules answer it |
|---|---|---|---|
| G1 | **Nobody has a canvas with live, interactive content.** | Lovelace: "I only use it for informational purposes, and rarely." Notion iframes collapse to bookmarks. Canvas cards are notes and images. | A module is a live surface with a real address and real state. No shipping product does this. |
| G2 | **Spatial memory breaks down; there is no second index.** | "Things end up in a seemingly random place… old things get small. There's no natural sense of 'before' or 'after' on an infinite canvas" ([HN](https://news.ycombinator.com/item?id=34103718)); Obsidian "navigation is one of the weakest points". | Modules are addressable typed objects; the workspace is spatial *and* queryable, with an outline view and command palette. |
| G3 | **Structure on a canvas collapses into stickies or into visual programming.** | Miro's typed objects work; node graphs demand users author semantics. | A closed vocabulary of typed ports, plus shared entities, gives structure without a flow language. |
| G4 | **Configuration is a second job.** | Dashy: "maintaining a second homelab"; Glance: "You write YAML". | Direct manipulation *is* configuration; module config is a generated form from a schema. |
| G5 | **Live data means API-key archaeology, and one bad source breaks the page.** | Homepage widgets break on upstream API changes; Glance has no integrations at all. | The module owns its adapter and its failure surface; a broken source degrades one module. |
| G6 | **Export everywhere is a flattened snapshot.** | Miro "flattened snapshot"; Freeform PDF-only; Heptabase "your words are portable, your arrangement is not". | A documented bundle format is a product feature. |
| G7 | **Extensibility is gated by the vendor, or killed by a relicence.** | Heptabase has no plugins; Obsidian's answer is "use Excalidraw"; tldraw 4.0 licence key. | Permissioned, sandboxed module contract + permissive SDK licence + in-house engine. |
| G8 | **The performance ceiling is the canvas, not the content.** | Obsidian embedded canvas text disabled for performance; "lag and stutter after a while… syncing inconsistencies" (HN). | DOM + transform-only zoom + `content-visibility` LOD + virtualised data, with published budgets. |
| G9 | **Mobile is a read-only companion.** | Heptabase "fundamentally desktop-shaped". | Mobile is a projection of the same document into a flow layout. |
| G10 | **Durability is the actual purchase criterion.** | "infinite canvas isn't worth it unless the developer has a proven track record" ([r/PKMS](https://www.reddit.com/r/PKMS/comments/19358w3/my_journey_through_infinite_canvas_notetaking_apps/)); InVision deleted assets. | Open source, self-host, documented format, no licence rug-pull. Say this in the README. |

### 3.6 Positioning statement

> For people who already maintain a dashboard, a board, and a notes app, **Mosaic** is a self-hostable workspace where live modules sit on a canvas and actually talk to each other, so the calendar, the tasks, and the article are in one place *and* in one conversation.
> Unlike a dashboard, you arrange it freely. Unlike a whiteboard, it does things. Unlike Notion, it is not trying to be your company's wiki.

### 3.7 How Mosaic avoids the two failure modes it is accused of

**Becoming another generic dashboard.** The failure mode is a grid of cards with a nicer skin. Mosaic's defences are structural rather than cosmetic: modules are not tiles but applications with commands; layout is free and frame-based; the primary interaction is dragging *data* between modules, which a grid cannot express; and there is no YAML, so the second-job problem cannot arise. The measurable test is in [02](02-prd.md): a user must be able to complete a cross-module task (a feed article into a reading panel into a note into a task) in under 30 seconds, four times in a row, in usability testing. If that fails, the product is a dashboard and should be re-scoped.

**Becoming a visual programming tool.** The failure mode is n8n-with-windows. Four rules prevent it: the connection vocabulary is **closed and shipped by the app** (fixing D4); connections are drawn as *references*, not flows, and are hidden unless relevant; there are **no conditions, loops, or transforms** in v1 beyond choosing which field of a value is projected; and most interop requires **no wiring at all** because it happens through the shared entity space and ambient context. A user can build a complete, useful workspace without ever creating an edge.

---

## 4. Competitive positioning matrix

Scale 1–5. "Live" = real interactive content. "Free" = unconstrained spatial arrangement. "Interop" = data moves between elements. "Open" = open source / self-hostable / portable format.

| Product | Live | Free | Interop | Open | Total |
|---|---|---|---|---|---|
| Home Assistant Lovelace | 5 | 1 | 2 | 4 | 12 |
| Homepage / Glance / Dashy | 4 | 1 | 1 | 3 | 9 |
| Notion | 2 | 1 | 3 | 1 | 7 |
| Miro | 2 | 5 | 2 | 1 | 10 |
| FigJam | 1 | 5 | 1 | 1 | 8 |
| Freeform | 1 | 4 | 1 | 1 | 7 |
| Obsidian Canvas | 2 | 4 | 2 | 4 | 12 |
| Heptabase | 1 | 4 | 2 | 2 | 9 |
| n8n / Node-RED | 3 | 3 | 5 | 4 | 15 |
| **Mosaic (target)** | **5** | **4** | **4** | **5** | **18** |

n8n scores high and is not a competitor: it is an automation tool whose canvas is a program editor, and its users are developers expressing logic. Mosaic's canvas is a *room*, and its users are arranging their day.

---

## 5. Attacking the concept

A blueprint that does not try to kill its own idea is marketing. These are the strongest objections, and the plan's answer or concession for each.

**A. Most people do not want to design their workspace; they want to be given one.**
This is the strongest objection, and the evidence is on its side: Dashy's users migrate to Homepage; Homepage's users migrate to Glance; Freeform's top threads ask what it is *for*. The tinkering demographic is real but small, and it is the same 5,000 people who already self-host.
*Concession:* "build your own workspace" is not the onboarding story. The onboarding story is **a template that is already good**, chosen in one click, that a user can live in for a month without touching the canvas. The canvas is the power layer, reached when they want to change something. §4.3 of [02](02-prd.md) makes "first run produces a working workspace in under 60 seconds with zero configuration" a hard acceptance criterion, and the template gallery is therefore *not* a v1.1 nice-to-have — one polished, opinionated default is a launch blocker.

**B. This is two products: a canvas editor and a live application runtime.** Both have strong incumbents. Miro-class canvas execution *and* Home-Assistant-class module depth is a lot to ask of any team.
*Mitigation:* the module runtime is bounded (an iframe + RPC + 8 modules), and the canvas is deliberately narrower than Miro — no collaboration, no ink, no facilitation, no comments in v1. The plan spends its complexity budget on the seam between the two, which is where the differentiation actually is.

**C. Plugin ecosystems die of supply, not demand.** For every VS Code there are fifty abandoned plugin APIs. Mosaic's differentiator requires a rich module set, which requires supply.
*Mitigation:* first-party modules are plugins internally, written against the same contract by the same people (D5, roadmap W3–W17). The SDK ships only after ten modules exist that use it. "Plugin support" is measured in *third-party* modules shipped, not in API surface.

**D. An infinite canvas on a phone is a category error.** Freeform is iPad-only-in-practice; Heptabase's is "fundamentally desktop-shaped".
*Concession:* Mosaic's mobile is not a canvas (D11). It is the same document rendered as a flow: modules stacked in reading order, each full-width, with a reorder mode. This is a real product decision with a real cost — mobile users cannot see the spatial relationships — and it is accepted rather than papered over.

**E. Users of canvases expect multiplayer.** Figma and Miro trained them.
*Concession and sequencing:* MVP is single-user, and the UI says so plainly (presence, sharing, and cursors are absent, not broken). The document model is CRDT-shaped (per-node ownership, no array-order dependence, monotonic revisions) so collaboration is additive later. Selling a single-player canvas in 2026 is a real go-to-market handicap, and it is the price of shipping anything at all.

**F. A module that talks to your bank and your home server turns this into a security product.** The moment a "Financial summary" module exists, Mosaic is holding credentials and displaying money, and the moment a community plugin exists, untrusted code is running in that context.
*Mitigation:* [08](08-security.md) is written as an architecture document, not a checklist: cross-origin sandbox, capability broker, server-side network proxy, no credentials in the workspace bundle, and a stated trust hierarchy. But be clear-eyed: this is the risk most likely to produce a headline.

**G. The single most likely outcome is a very good product with 400 users.** Self-hosted open source with an AGPL licence and no hosted tier in year one does not fund itself.
*Concession:* this is a stated non-goal for the first year — the goal is a credible, durable open-source project and the hosted/enterprise tier in v2. Anyone who builds this expecting a business in 22 weeks is misreading the plan.

**Verdict:** the concept is worth building *if and only if* (a) the first-run template experience is excellent without the canvas, (b) ten modules are genuinely good rather than twelve that are thin, and (c) the bindings model produces one "oh, that's what this is for" moment in the first five minutes. Those three are the acceptance criteria of the MVP, and they are all testable before week 22.

---

## 6. The long-term bet: the workspace as an agent surface

Not in scope before v2, but recorded because it changes the architecture if ignored.

Every module action in Mosaic is a typed `Command` with a JSON Schema (D6). That means the workspace is a machine-readable surface with declared objects, ports, and actions — exactly what an LLM agent needs in order to *use* a workspace rather than describe one: "add the article I have selected to the reading list and schedule 45 minutes for it Thursday" is three commands against declared APIs, each undoable.

This is the strongest long-horizon argument for the architecture chosen here, and the reason D6 is not negotiable. It is explicitly **not** a v1 feature: shipping "AI builds your workspace" before the manual editor is excellent would repeat Notion's stated failure — adding the quarterly feature instead of making the product good.

---

## 7. Sources

Primary sources consulted for this section (re-verify before publication; thread IDs drift):

- Home Assistant dashboard complaints — r/homeassistant, "Lovelace is clunky, ugly and boring. What's next?" — https://www.reddit.com/r/homeassistant/comments/u1zzup/
- Self-hosted dashboard comparison (Glance / Homepage / Dashy) — https://sumguy.com/glance-vs-homepage-vs-dashy/
- Notion churn analysis — https://retentioncheck.com/blog/notion-churn-analysis
- Notion iframe embedding — https://www.reddit.com/r/Notion/comments/1enw4nf/
- Miro free plan limits — https://help.miro.com/hc/en-us/articles/26543985153298-Downgrade-your-plan-reference
- Open-source whiteboard landscape / tldraw licensing / Miro lock-in — https://meetrix.io/blogs/open-source-whiteboard-tools/
- Apple Freeform complaints — https://www.reddit.com/r/apple/comments/10m54zm/
- Freeform PDF-only export — https://ansonalex.com/tutorials/macos/freeform-mac-tutorial/
- Obsidian Canvas completeness and performance — https://forum.obsidian.md/t/when-is-obsidian-canvas-ever-going-to-be-actually-finished/76602
- Canvas-first discussion — https://news.ycombinator.com/item?id=48291163 and https://news.ycombinator.com/item?id=39769349
- Infinite-canvas usability (spatial drift, performance, export) — https://news.ycombinator.com/item?id=34103718 · ?id=34103553 · ?id=34103854
- Heptabase review 2026 (no plugins, mobile, export) — https://aisotools.com/blog/heptabase-review-2026
- InVision shutdown — https://www.fastcompany.com/91006037/invision-former-ux-trailblazer-ending-services-figma-adobe · https://news.ycombinator.com/item?id=38869127
- tldraw licence — https://raw.githubusercontent.com/tldraw/tldraw/main/LICENSE.md
- React Flow licence — https://raw.githubusercontent.com/xyflow/xyflow/main/LICENSE
