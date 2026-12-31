# Portrait menu (home page) — design

Status: draft for owner approval, 31 Dec 2026.

## Intent

The home page's tile grid becomes a pixelated portrait of the owner that *is* the menu. Each section of the site is an area of the portrait. Pointing at an area lifts it, lights it cyan and splits it: some of its pixels stream out to the section's name beside the portrait. The names are always visible, dimmed like disabled buttons, until their area (or the name itself) is pointed at. The blocks have a light gloss that follows the pointer.

Chosen by the owner from a throwaway concept (option 4, "Zones + orbit"), with the instruction to build on it and fix the look as we go.

## Goals

- The portrait is the first thing a visitor sees and the way into all 10 sections (Projects, Experience, Resume, Skills, Education, About, Blog, Contact, Sponsor, Azmara).
- Visitors can tell it is a menu at rest: the dimmed names say so.
- Works with a mouse, touch, keyboard and screen readers, and with reduced motion.
- Stays inside the site's budgets: Lighthouse 96+, LCP < 2.5 s, CLS < 0.1, small initial JS.

## Non-goals

- No change to the dock or to any other page.
- No 3D library (three.js was removed in #54; it isn't needed).
- No photo on the site: only the small pixel grid is published.

## Anti-goals (a failure even if it technically works)

- Names sitting on top of the portrait, or overlapping each other.
- A menu that only works with a mouse, or that a screen reader can't see.
- A slow or janky first paint on phones.

## Approaches considered

1. **Canvas 2D client component (chosen).** One `<canvas>` draws ~3,000 blocks with a cheap perspective projection; the names are real `<a>` links laid over it. No dependencies; matches the concept the owner picked.
2. **three.js / WebGL.** Real 3D and lighting, but ~150 KB+ of JS for an effect canvas 2D already achieves; against the speed budget and the decision to remove it.
3. **CSS-only (a grid of `div`s with transforms).** No JS for the static image, but 3,000 DOM nodes and no practical way to stream pixels; slower than canvas.

## Decided

- **Where:** home page only, replacing the tile grid (`GRID_ITEMS` in `HomeWorkspace`). The operator strip under it stays.
- **Behaviour:** as in concept option 4, plus the owner's two changes: names always visible and dimmed; gloss on the blocks.
- **Links:** the 10 names are real `<a href>` links inside a `<nav aria-label="Workspaces">`, server-rendered so they exist before any JS runs and search engines can follow them. The canvas is decorative (`aria-hidden`).
- **Touch:** first tap on an area splits it and lights its name; a second tap (on the area or the name) opens the section.
- **Keyboard:** focusing a name activates its area, exactly like hover.
- **Reduced motion:** static portrait, no stream, no tilt, no drift; names still light up on hover/focus.
- **Pixel data:** a script in `scripts/` turns the owner's photo into a 56 × 80 grid with the background removed and saves it as a tiny PNG with transparency (a few KB) in `public/`. The photo stays outside the repo; no EXIF or full-resolution pixels are published.

## My calls (owner can override)

- **Which area is which section:** areas are found automatically (k-means on the portrait's pixels), then assigned to sections top-to-bottom in nav order. Reassigning is a one-line change if the owner wants a specific section on a specific area.
- **Name placement (owner, 31 Dec):** the names sit on a circular orbit around the portrait: one ellipse ring, each name at its area's angle, spread along the ring so none overlap each other, the portrait or the hint line. No line is drawn: just the names (owner, 1 Jan 2027).
- **Mobile layout:** smaller portrait; names placed the same way, falling back to two columns either side if they can't fit around it.
- **Performance:** the animation runs only while the canvas is on screen and the tab is visible; device pixel ratio capped at 2; on first load the blocks fly in from every edge of the screen to form the portrait (about 1.5 s), then the names fade in (owner, 1 Jan 2027; replaces "no fly-in"). Reduced motion, a hidden tab or an off-screen canvas skip the intro.
- **Cut-out:** improve the background removal so the noticeboard sliver by the right ear goes.
- **Gloss:** subtle by default; tuned on the real site with the owner.

## Left to the builder

- Exact sizes, timings, colours within the existing HUD tokens.
- How the PNG is decoded (canvas `getImageData` is fine).
- Test coverage for the pure parts (zone assignment, label placement, hit-testing) with `node --test`, as for the other `*-core.ts` modules.

## Rollout

One PR to `develop`, checked on the Vercel preview (desktop, phone width, keyboard, reduced motion, Lighthouse), then iterated on the look with the owner before release to `main`.
