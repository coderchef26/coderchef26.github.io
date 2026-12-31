# Portrait Menu Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the home page's tile grid with a pixelated portrait of the owner whose areas are the menu: pointing at an area lifts it, lights it and streams some of its pixels to the section's name; names are always visible, dimmed until active; blocks are glossy.

**Architecture:** A build-time Node script turns the owner's photo (kept outside the repo) into a 56 × 80 RGBA PNG in `public/`. Pure, tested logic lives in `src/lib/portrait/portrait-core.ts` (cut-out, zones, projection, gloss, hit-testing, name placement). A client component draws the blocks on one `<canvas>` and positions real `<a>` links around it; `HomeWorkspace` renders it in place of the tiles.

**Tech Stack:** Next 16 App Router, React 19, TypeScript, canvas 2D, `node --test` with native type stripping, `sharp` (dev only, for the script), Biome.

**Spec:** `docs/superpowers/specs/2026-12-31-portrait-menu-design.md`

## Global Constraints

- No 3D library; no new runtime dependency. `sharp` is a devDependency used only by the script (pin `^0.35.6`, the version Next already installs).
- The original photo is never committed or published. Only `public/portrait.png` (56 × 80, RGBA, no metadata) ships.
- The 10 names are real `<a href>` links inside `<nav aria-label="Workspaces">`, server-rendered, from `GRID_ITEMS` in `src/lib/nav.ts`, in that order.
- The canvas is `aria-hidden="true"`.
- Budgets: Lighthouse 96+, LCP < 2.5 s, CLS < 0.1. The first drawn frame is the settled portrait (no fly-in).
- Reduced motion: no stream, no tilt, no drift. Lift and tint on the active area still apply.
- Colours from the HUD tokens; active cyan `#00d4ff` (`--primary`).
- Tabs, Biome formatting, conventional commits without AI attribution (repo CLAUDE.md).

## Review Focus

1. **Touch:** first tap on an area or an inactive name activates it without navigating; second tap on the active area or its name navigates. A reasonable person on a phone expects not to be thrown to a page by a first exploratory tap.
2. **Keyboard:** Tab through the names; each focused name activates its area; Enter follows the link; focus ring visible.
3. **Window resize / rotate:** names re-place without overlapping each other or the portrait, and stay on screen at 360 px wide.
4. **Hidden tab or scrolled away:** the animation loop stops (no CPU use), and resumes on return.
5. **Image fails to load:** the names are still shown and usable as a plain menu; no console errors.

Each has a test or a verification step in the task that owns it (Tasks 3 and 4).

---

## File Structure

- Create `src/lib/portrait/portrait-core.ts`: pure functions and types only. No DOM.
- Create `tests/portrait-core.test.ts`: unit tests.
- Create `scripts/portrait.mjs`: photo → `public/portrait.png`. Imports `cutOut` from `portrait-core.ts`.
- Create `public/portrait.png`: generated, committed.
- Create `src/components/workspaces/PortraitMenu.tsx`: client component.
- Modify `src/components/workspaces/HomeWorkspace.tsx`: tiles → `PortraitMenu`.
- Modify `src/styles/hud.css`: add `.portrait-*` rules; remove the `.home-grid` rules (lines ~1428-1453). `Tile` and `.tile-engraved` stay (used by `/hud`).
- Modify `package.json`: `sharp` devDependency; script `"portrait": "node scripts/portrait.mjs"`.

---

### Task 1: Cut-out and the generated portrait image

**Files:**
- Create: `src/lib/portrait/portrait-core.ts`
- Create: `tests/portrait-core.test.ts`
- Create: `scripts/portrait.mjs`
- Create: `public/portrait.png`
- Modify: `package.json`

**Interfaces:**
- Produces:
  - `interface CutOutOptions { sat: number; val: number; strongSat: number; strongVal: number; oval: { cx: number; cy: number; rx: number; ry: number } }` (oval values are fractions of cols/rows)
  - `const CUT_OUT_DEFAULTS: CutOutOptions = { sat: 0.22, val: 0.55, strongSat: 0.18, strongVal: 0.8, oval: { cx: 0.59, cy: 0.34, rx: 0.29, ry: 0.32 } }`
  - `function cutOut(rgb: Uint8Array | Uint8ClampedArray, cols: number, rows: number, opts?: CutOutOptions): Uint8ClampedArray` returns RGBA, alpha 0 (background) or 255 (subject), RGB copied for subject cells and zero for background.

- [ ] **Step 1: Write failing tests** in `tests/portrait-core.test.ts` (`describe("cutOut")`). Build synthetic 12 × 12 RGB images in the test:
  - `"removes light grey background connected to the edges"`: border ring of `[220,220,222]`, centre 6 × 6 of warm `[180,120,90]` → every border cell alpha 0, every centre cell alpha 255.
  - `"keeps a bright highlight enclosed by the subject"`: as above plus one centre cell `[235,235,238]` surrounded by warm cells → that cell alpha 255.
  - `"drops subject islands smaller than the largest shape"`: as the first plus a single dark `[40,40,40]` cell at (1,1) → alpha 0 at (1,1).
  - `"strong background inside the protected oval is still removed when connected to the edge"`: a column of `[240,228,200]` (cream) from the top edge into the oval area → alpha 0 for those cells.
  - `"background RGB is zeroed"`: for any alpha-0 cell, r = g = b = 0.

- [ ] **Step 2: Run** `node --test tests/portrait-core.test.ts`. Expected: FAIL (module not found).

- [ ] **Step 3: Implement `cutOut`.** Background-like: HSV `val > opts.val && sat < opts.sat`. Flood-fill from all edge cells through background-like cells. Cells inside the oval are then restored to subject unless they are strong background (`val > strongVal && sat < strongSat`) and edge-connected. Finally keep only the largest 4-connected subject shape.

- [ ] **Step 4: Run** `node --test tests/portrait-core.test.ts`. Expected: PASS.

- [ ] **Step 5: Write `scripts/portrait.mjs`.** Usage: `npm run portrait -- <photo path>`. Steps: `sharp(photo).rotate()` (EXIF orientation), crop to `left 0, top 4%, width 90%, height 72%` of the oriented image, `resize(56, round(56 * cropH / cropW), { kernel: "cubic", fit: "fill" })` (average-like; the concept used box filtering, so check the preview), `.removeAlpha().raw()`. Run `cutOut(...)`. Write with `sharp(rgba, { raw: { width, height, channels: 4 } }).png({ compressionLevel: 9 })` to `public/portrait.png`, which writes no EXIF by default. Print the grid size and the subject cell count. Header comment: the photo must stay outside the repo.

- [ ] **Step 6: Add `sharp` to devDependencies** (`npm i -D sharp@^0.35.6`; lockfile versions unchanged) and the `portrait` script. Run `npm run portrait -- "C:/Users/gazi7/Downloads/IMG-20260714-WA0003.jpeg"`. Expected: `56x80 …` and a file under 10 KB. Look at it scaled up (e.g. open in the browser at 800 % or render a preview); the face, hair and shoulders are whole, with no office, ceiling light or noticeboard. Confirm with `node -e` + sharp `metadata()` that it has no `exif`.

- [ ] **Step 7: Commit**

```bash
git add src/lib/portrait/portrait-core.ts tests/portrait-core.test.ts scripts/portrait.mjs public/portrait.png package.json package-lock.json
git commit -m "feat: generate a pixel portrait grid from a photo"
```

### Task 2: Zones (which area is which section)

**Files:**
- Modify: `src/lib/portrait/portrait-core.ts`
- Modify: `tests/portrait-core.test.ts`

**Interfaces:**
- Produces:
  - `interface Cell { x: number; y: number; r: number; g: number; b: number }`
  - `function cellsOf(rgba: Uint8ClampedArray, cols: number, rows: number): Cell[]`: alpha > 0 cells, row-major.
  - `function assignZones(cells: Cell[], k: number): { zoneOf: number[]; centroids: { x: number; y: number }[] }`: `zoneOf[i]` is the zone of `cells[i]`. Deterministic (seeds at evenly spaced indexes, 12 iterations of k-means). Zones are renumbered so zone 0 has the smallest centroid `y` (ties by `x`), i.e. top to bottom = nav order.

- [ ] **Step 1: Write failing tests** (`describe("zones")`):
  - `"cellsOf skips transparent cells"`: 3 × 1 RGBA with alphas 255, 0, 255 → 2 cells at x 0 and 2.
  - `"assignZones is deterministic"`: same input twice → deep-equal output.
  - `"every zone is used and zones are ordered top to bottom"`: a 20 × 50 filled block, k = 10 → 10 distinct zones; `centroids[i].y <= centroids[i+1].y` for all i.
  - `"each cell belongs to its nearest centroid"`: for every cell, no other centroid is strictly closer than `centroids[zoneOf[i]]`.

- [ ] **Step 2: Run** `node --test tests/portrait-core.test.ts`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement** `cellsOf` and `assignZones`.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat: split the portrait into menu zones`

### Task 3: Projection, gloss, hit-testing and name placement

**Files:**
- Modify: `src/lib/portrait/portrait-core.ts`
- Modify: `tests/portrait-core.test.ts`

**Interfaces:**
- Produces:
  - `interface Tilt { x: number; y: number }` (each −1..1); `interface View { cx: number; cy: number; cell: number }` (screen centre and block size in px)
  - `function surfaceOf(cell: Cell, cols: number, rows: number): { z: number; nx: number; ny: number; nz: number }`: dome depth `9 * max(0, 1 - du² - dv²) + 3 * luminance`, with `du = (x - 0.59 cols) / (0.45 cols)`, `dv = (y - 0.36 rows) / (0.5 rows)`; normal from `(1.8 du, 1.8 dv, 1)` normalised.
  - `function project(u: number, v: number, z: number, tilt: Tilt, view: View): { x: number; y: number; scale: number; depth: number }`: rotate by `ay = 0.55 tilt.x`, `ax = -0.4 tilt.y`, perspective `140 / (140 - depth)`. `u, v` are grid coords relative to the grid centre.
  - `function specular(n: { nx: number; ny: number; nz: number }, tilt: Tilt): number`: Blinn-Phong with half vector `normalise(0.9 tilt.x, 0.9 tilt.y, 2)`, exponent 28, clamped 0..1.
  - `function hitZone(points: { x: number; y: number; zone: number }[], px: number, py: number, maxDist: number): number`: zone of the nearest point within `maxDist`, else −1.
  - `interface Rect { x: number; y: number; w: number; h: number }` (x, y = top-left)
  - `function placeNames(input: { centre: { x: number; y: number }; anchors: { x: number; y: number }[]; sizes: { w: number; h: number }[]; solid: { x: number; y: number }[]; bounds: { w: number; h: number }; gap: number; keepOut: Rect[] }): Rect[]`: one rect per anchor.

- [ ] **Step 1: Write failing tests** (`describe("geometry")`):
  - `"project with no tilt is a plain scale about the centre"`: `project(2, -3, 0, {x:0,y:0}, {cx:100,cy:50,cell:10})` → `{ x: 120, y: 20, scale: 1 }`.
  - `"tilting right brings positive-depth points right"`: `project(0,0,10,{x:1,y:0},view).x > view.cx`.
  - `"specular peaks when the normal faces the half vector"`: a normal equal to the normalised half vector → ≈ 1 (±0.001); a normal facing away (`nz: -1`) → 0.
  - `"hitZone returns -1 beyond maxDist"`: points at (0,0,z3) and (10,0,z7); `(1,0)` → 3; `(9,0)` → 7; `(50,50)` with maxDist 5 → −1.
  - `"placeNames: no overlaps, nothing on the portrait, inside bounds"`: centre (500,400), `solid` = every integer point in the ellipse radius (150, 250), 10 anchors evenly around radius (100, 200), sizes all `{ w: 110, h: 28 }`, bounds 1000 × 800, gap 16, keepOut `[{ x: 300, y: 760, w: 400, h: 40 }]` (the hint line). Assert: no two rects intersect; no rect contains a `solid` point; no rect intersects keepOut; every rect lies inside bounds.
  - `"placeNames puts every name on one ellipse"` (owner change, 31 Dec): every rect centre satisfies the same ellipse `((x-cx)/a)^2 + ((y-cy)/b)^2 = 1` within 1 px. The ring clears every solid point plus `gap`; names are spread along the ring, not off it. Draw a faint orbit line through them in Task 4.
  - `"placeNames keeps each name on its anchor's side"`: same input; for each i, the angle from centre to the rect centre is within 60° of the angle to `anchors[i]`.
  - `"placeNames fits a narrow screen"`: bounds 360 × 740, centre (180, 330), solid ellipse radius (110, 180), same 10 sizes `{ w: 96, h: 26 }` → the no-overlap, on-screen and no-solid assertions still hold.

- [ ] **Step 2: Run** `node --test tests/portrait-core.test.ts`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement.** `placeNames`: for each anchor, step outwards from the centre along the anchor's direction until the rect (centred on the point) clears every `solid` point plus `gap`. Then relax: up to 200 passes; move overlapping rects apart along the tangent of their direction, and push any rect still hitting `solid` or `keepOut` outward; clamp to bounds after each pass. If a rect cannot fit outward because it is clamped, slide it along the bounds edge. The narrow-screen test decides whether this is enough. If it isn't, a fallback that stacks names in two columns at the left and right edges is acceptable, provided the tests pass.
- [ ] **Step 4: Run** the same command. Expected: PASS. Then `npm test` (all suites) and `npm run typecheck`: both pass.
- [ ] **Step 5: Commit** `feat: portrait projection, gloss, hit-testing and name placement`

### Task 4: The PortraitMenu component on the home page

**Files:**
- Create: `src/components/workspaces/PortraitMenu.tsx`
- Modify: `src/components/workspaces/HomeWorkspace.tsx`
- Modify: `src/styles/hud.css`

**Interfaces:**
- Consumes: everything from Tasks 1-3; `ViewTransitionLink` from `@/components/motion/ViewTransitionLink`.
- Produces: `export function PortraitMenu({ items }: { items: { href: string; label: string }[] }): JSX.Element` (`"use client"`).

- [ ] **Step 1: Server-rendered structure.** `<div className="portrait-menu" data-ready={ready || undefined}>` containing `<canvas className="portrait-canvas" aria-hidden="true" />`, `<nav aria-label="Workspaces" className="portrait-names">` with one `ViewTransitionLink` per item (`className="portrait-name"`, `data-active` when its zone is active), and `<noscript><style>{".portrait-names{opacity:1}"}</style></noscript>`. Names are absolutely positioned from `placeNames`; before `ready` the nav has `opacity: 0` (no shift; still in the accessibility tree).

- [ ] **Step 2: Load and prepare.** Load `/portrait.png` with `new Image()`, then `getImageData` → `cellsOf` → `assignZones(cells, items.length)` → `surfaceOf` per cell. On image error: set `ready`, lay the names out with `placeNames` using an empty `solid` and a portrait-sized `keepOut`, and skip drawing (Review Focus 5).

- [ ] **Step 3: Draw loop.** Sizing: `cell = min(0.72 * hostHeight / rows, 0.5 * hostWidth / cols)`, DPR capped at 2. Per frame, per cell: target = `project` (+10 depth if in the active zone). In the active zone, cells with `seed < 0.45` stream to the active name's centre: `k = (t * 0.6 + seed * 3) % 1`, position `lerp(target, name, k)`, size `× (1 - 0.6k)`, colour `#00d4ff`, alpha `1 - 0.6k`. Other active-zone cells are tinted 45 % towards cyan; non-active cells drop to alpha 0.45 while a zone is active. Draw back to front. Gloss per block: a white top strip 22 % of the block's height at alpha `0.1 + 0.55 * spec`, plus a full-block white overlay at alpha `0.35 * spec` when spec > 0.02. Idle drift ±0.6 px. Positions ease 0.11 per frame. **The first frame starts every cell at its target** (no fly-in).

- [ ] **Step 4: Interaction.** Pointer move over the canvas (mouse): `hitZone` against settled (projected) positions with `maxDist = 2 * cell`. Keep the zone active while the pointer is within 70 px of the segment from the zone's centroid to its name. Tilt comes from the pointer position over the viewport. Name `pointerenter`/`focus` → activate its zone; `blur`/leave → clear. Touch (`pointerType !== "mouse"`): first tap on an area or an inactive name → activate and `preventDefault`; a tap on the active area or its name navigates (`router.push(href)` for the area). Click on an active area with a mouse navigates.

- [ ] **Step 5: Lifecycle.** Pause the rAF loop on `document.hidden` and when an `IntersectionObserver` reports the canvas off screen; resume otherwise (Review Focus 4). `ResizeObserver` on the host re-sizes and re-runs `placeNames` (Review Focus 3); keepOut covers the operator strip if it overlaps the host. Reduced motion (`matchMedia("(prefers-reduced-motion: reduce)")`): tilt 0, no stream, no drift, single frame redraw only on state change.

- [ ] **Step 6: CSS** in `src/styles/hud.css`, after removing the `.home-grid` block: `.portrait-menu` (fills `.home-grid-area`, `position: relative`, `min-height: 22rem`), `.portrait-canvas` (`position: absolute; inset: 0; width: 100%; height: 100%`), `.portrait-names` (`position: absolute; inset: 0; opacity: 0; transition: opacity var(--dur-fast)`), `[data-ready] .portrait-names { opacity: 1 }`, `.portrait-name`: the concept's label look: uppercase, letter-spacing 0.12em, 1px border, 6 px radius, faint by default (opacity 0.38, muted colour), `[data-active]` / `:hover` / `:focus-visible` full colour with cyan border and glow, visible focus ring.

- [ ] **Step 7: Home page.** In `HomeWorkspace.tsx` replace the `<nav className="home-grid">…</nav>` with `<PortraitMenu items={GRID_ITEMS.map(({ href, label }) => ({ href, label }))} />` inside the existing `Rise className="home-grid-area"`; drop the `Tile` import.

- [ ] **Step 8: Verify locally:** `npm test` (all pass), `npm run typecheck` (exit 0), `npx biome check` on the changed files (no new findings vs develop), `node scripts/check-brand.mjs` (exit 0).

- [ ] **Step 9: Commit** `feat: portrait menu on the home page`, push, open a PR to `develop`.

- [ ] **Step 10: Verify on the Vercel preview** (share link from `get_access_to_vercel_url`; drive pointer events from inside the page, because the visible Playwright window receives the owner's real mouse):
  - Desktop 1440 × 900: names faint at rest, none on the portrait or each other; pointing at an area activates it and streams to its name; the name click navigates. Screenshot.
  - 390 × 844 (phone): names on screen and clear of the portrait; first tap activates, second navigates. Screenshot.
  - Keyboard: Tab focuses names in nav order; each lights its area; Enter navigates.
  - `emulateMedia({ reducedMotion: "reduce" })`: no stream or tilt.
  - Block `/portrait.png` with `page.route`: names still usable, no console errors.
  - Tab hidden (`document.dispatchEvent(new Event("visibilitychange"))` with `hidden` overridden): the loop stops.
  - Lighthouse on the preview when more than 2 GB of memory is free (`npx lighthouse <share url> --only-categories=performance,accessibility`); otherwise report it as not measured.

- [ ] **Step 11: Show the owner** the preview link and screenshots, and iterate on the look (gloss strength, sizes, placement) in follow-up commits on the same branch.
