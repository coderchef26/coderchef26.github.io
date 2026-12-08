# CoderChef OS — Fluid Design & Architecture Plan

**Project:** coderchef26.github.io
**Date:** 2026-06-10
**Sources analyzed:** Perception "Iron Man 2 Stark Smart Phone Motion Tests" (Vimeo 459091607, full 24s reel via screen recordings), provided UI screenshot, prior ChatGPT planning discussion, current codebase audit.

> **IP note:** This plan extracts the *design language* (layout grammar, motion, materials) — not the Marvel/Stark/LG trademarks. All branding, logos, icons and copy are original CoderChef/Azmara assets. No "Stark Industries" marks ship.

---

## 1. What the video actually shows (frame-by-frame findings)

The reel contains 4 distinct UI states plus 3 live motion-test takes (V1–V3). Every spec below is traced to an observed frame.

### 1.1 Screen inventory

| # | Screen | Observed elements |
|---|--------|-------------------|
| A | **Home / App Grid** | Status bar (brand wordmark left, time center, signal/sound/battery/LG right). 4×2 grid of rounded-square tiles, engraved monochrome icons, small-caps labels under each (MONACO, PROTOTYPE, S.H.I.E.L.D, ILLUMINATI, ENGINEERING, EXPO, SENATE, Q3 EARNINGS). Persistent 7-icon dock at bottom. Near-black gunmetal background. |
| B | **Launch transition** | Tapping a tile makes a large radial dial bloom from center-right (concentric rings + crosshair) while media cards fly in from the sides with 3D perspective, assembling into a coverflow. |
| C | **Media Queue workspace** ("Senate Queue" scene) | 3D coverflow carousel of media cards — center card enlarged with corner registration "+" marks, side cards perspective-rotated and dimmed. Caption panel docked to card's bottom-left (title / location / date / area code). Info card right: title bar + bullet list + location + status line. Toast top-right: two-segment pill (context + date) above a titled task strip. Radial dial behind-right. Dock persists. |
| D | **Terminal workspace** ("Signal Override Terminal") | One dominant glass panel: small-caps eyebrow label + oversized ultra-thin display title. Inner darker well with monospace log rows (protocol / port / host / state columns). Gear icon top-right of panel. Right rail: two large rounded-square icon buttons (broadcast, enter) + vertical progress track. Right column: radar widget (grid + circular sweep), "RADAR CONSOLE" 4-square indicator, and a key-value status table (label : two value columns). Bottom-docked wide strip: icon + title ("COMMANDEERING SYSTEM") + subtitle + diagonal-striped progress bar + version tag (v2.1). Dock persists. |

### 1.2 Motion grammar (from V1–V3 takes)

- **Carousel:** horizontal thumb swipes drive the coverflow with inertia; cards rotate on Y (~35–45°) and scale down/dim with depth; the focused card snaps to center and enlarges. Depth-of-field: non-focused cards are slightly blurred/translucent.
- **Radial dial:** tapping triggers a concentric ring ripple expanding outward; rings counter-rotate slowly when idle; the dial acts as a context selector (labels orbit it).
- **Panels:** slide in from screen edges with ease-out, settle with no bounce; captions attach to cards and follow them.
- **Toast:** drops in from top-right, holds, fades.
- **Dock:** always visible; icons brighten/glow on touch, never move.
- **Timing:** interactions resolve fast — roughly 200–400 ms; ambient motion (ring rotation, glow pulse) is slow, 4–10 s loops. Busy ≠ frantic: exactly one fast thing happens per user action while ambient layers idle slowly.
- **Material:** the UI reads as etched light on glass — thin 1px strokes, soft outer glow, panel fills at 5–15% opacity over near-black, white-hot text for focus, steel-blue for everything else.

### 1.3 Design-language distillation

1. **One surface, many contexts.** No pages — workspaces replace each other on a single 100dvw × 100dvh glass surface. (Confirms the ChatGPT plan's "single glass surface" principle.)
2. **Everything is a rounded rectangle on a grid.** Tiles, panels, buttons, toasts — same shape family, same stroke/glow recipe.
3. **Three persistent chrome zones:** status bar (top), content surface (middle), dock (bottom). Chrome never reflows; only the surface changes.
4. **Information density through layering,** not clutter: background grid → glass panels → content → focus element (dial/center card) → toasts.
5. **The circle is the hero.** One radial element (CoderChef arc reactor) anchors each workspace; rectangles do the work around it.

---

## 2. Design tokens (single source of truth)

Replace the two competing token sets (`globals.css` `:root` + `stark-ui.css` `:root`) with **one** layer, exposed to Tailwind v4 via `@theme`.

```css
/* tokens.css — the only :root on the site */
@theme {
  /* Surfaces (video: gunmetal black, never pure #000 page-wide) */
  --color-bg:            #07090d;   /* page base */
  --color-bg-glow:       #0d1722;   /* radial center glow */
  --color-panel:         hsl(204 45% 12% / 0.55);  /* glass fill */
  --color-panel-well:    hsl(206 50% 8% / 0.65);   /* inner terminal well */
  --color-stroke:        hsl(195 60% 70% / 0.28);  /* 1px panel strokes */
  --color-stroke-bright: hsl(193 80% 75% / 0.55);

  /* Ink (WCAG AA: body text is near-white, cyan is for accents only) */
  --color-text:          #e6f6fc;   /* 13.8:1 on bg */
  --color-text-dim:      #9cc3d5;   /* 7.1:1 — secondary */
  --color-accent:        #6fd6f7;   /* headings, icons, glows */
  --color-accent-hot:    #ffffff;   /* focused/active */
  --color-ok:            #36e08e;   /* battery-green status */
  --color-warn:          #ffb02e;

  /* Glow recipe (one recipe, three sizes — replaces ad-hoc shadows) */
  --glow-sm: 0 0 6px  hsl(193 90% 65% / .35);
  --glow-md: 0 0 14px hsl(193 90% 65% / .30), 0 0 2px hsl(193 90% 80% / .6);
  --glow-lg: 0 0 32px hsl(193 90% 60% / .25), 0 0 6px hsl(193 90% 80% / .5);

  /* Shape family (video: continuous rounded rects, thin strokes) */
  --radius-tile:  clamp(14px, 2.2vw, 22px);
  --radius-panel: clamp(18px, 2.6vw, 30px);
  --radius-pill:  999px;

  /* Type — industrial condensed display + readable UI + mono telemetry */
  --font-display: "Michroma", "Orbitron", sans-serif;  /* big thin titles */
  --font-ui:      "Rajdhani", "Inter", sans-serif;     /* labels, body */
  --font-mono:    "JetBrains Mono", ui-monospace, monospace; /* logs */

  /* Fluid type scale — replaces fixed rem + 768px media queries */
  --text-xs:   clamp(0.72rem, 0.65rem + 0.30vw, 0.84rem);
  --text-sm:   clamp(0.85rem, 0.78rem + 0.35vw, 1.00rem);
  --text-base: clamp(1.00rem, 0.92rem + 0.40vw, 1.13rem);
  --text-lg:   clamp(1.20rem, 1.05rem + 0.70vw, 1.50rem);
  --text-xl:   clamp(1.50rem, 1.20rem + 1.40vw, 2.25rem);
  --text-display: clamp(2.20rem, 1.40rem + 4.00vw, 4.75rem); /* TERMINAL-style titles */

  /* Fluid space scale — all padding/gaps derive from these */
  --space-1: clamp(0.25rem, 0.22rem + 0.15vw, 0.38rem);
  --space-2: clamp(0.50rem, 0.42rem + 0.35vw, 0.75rem);
  --space-3: clamp(0.75rem, 0.60rem + 0.70vw, 1.25rem);
  --space-4: clamp(1.00rem, 0.80rem + 1.00vw, 1.75rem);
  --space-6: clamp(1.50rem, 1.10rem + 1.90vw, 3.00rem);
  --space-8: clamp(2.00rem, 1.40rem + 2.80vw, 4.25rem);

  /* Chrome zones */
  --statusbar-h: clamp(44px, 6dvh, 60px);
  --dock-h:      clamp(60px, 9dvh, 84px);

  /* Motion (video timing) */
  --ease-hud: cubic-bezier(0.22, 1, 0.36, 1);  /* fast-out, settle */
  --dur-tap: 180ms;  --dur-panel: 320ms;  --dur-workspace: 480ms;
  --dur-ambient: 8s; /* ring rotation, glow breathing */
}
```

Typography rules from the video: eyebrow labels are small-caps, letter-spaced (`text-xs`, `tracking-[0.18em]`, `uppercase`, dim); display titles are huge, thin, 60% opacity (`--text-display`, weight 300–400); telemetry/logs are mono `--text-sm` with tabular numerals.

---

## 3. Fluid layout system — "one device, every size"

The viewport **is** the device (no fake phone frame). The shell never scrolls; workspaces manage their own overflow.

### 3.1 Shell grid

```
┌──────────────────────────────┐
│ status bar   (--statusbar-h) │  grid-template-rows:
│──────────────────────────────│    var(--statusbar-h)
│                              │    1fr
│   workspace surface (1fr)    │    var(--dock-h)
│   min-height: 0; overflow    │  height: 100dvh  (dvh, not vh —
│   handled per-workspace      │  mobile URL-bar safe)
│──────────────────────────────│  padding: env(safe-area-inset-*)
│ dock          (--dock-h)     │
└──────────────────────────────┘
```

### 3.2 Workspace responsiveness — container queries, not page breakpoints

Every workspace is a `@container`; modules adapt to the *surface*, not the screen. Three canonical arrangements (matches the ChatGPT plan's phone/tablet/command-center, now driven by container width):

| Container width | Arrangement | Behavior per screen |
|---|---|---|
| `< 40rem` (phone) | **Stack** | App grid: 2 columns (largest 4 tiles, then 2×2 more, scroll inside surface, scroll-snap). Queue: single full-width card, swipe = coverflow, captions collapse to one line. Terminal: panel full-bleed, right rail becomes a horizontal icon row under the title, radar collapses into a summary chip that expands as a sheet. Dock: 5 primary icons + "more". |
| `40–64rem` (tablet) | **Split** | App grid 3–4 columns. Queue: coverflow + info card side by side. Terminal: panel 70% + right column 30%. |
| `> 64rem` (desktop) | **Command center** | The video's exact composition: dominant panel left (~62%), utility column right (~24%), focus dial overlapping the seam. Max content width 1680px, centered, with the radial glow filling bleed. |

Implementation rules:

- **No fixed percentage sidebars** (kills the current `w-[20%]` LeftPanel). Use `grid-template-columns: minmax(0, 1.8fr) minmax(16rem, 1fr)` so columns flex but never crush.
- **Tile grids:** `grid-template-columns: repeat(auto-fill, minmax(clamp(8.5rem, 22cqw, 13rem), 1fr))` — the 4×2 video grid emerges naturally on wide containers, 2-up on phones.
- **The dial scales with the surface:** `width: clamp(180px, 34cqmin, 460px)`; on phones it sits behind content at 20% opacity (ambient), on desktop it's an interactive element.
- **Coverflow density:** visible side-cards = `floor(containerWidth / 280px)`, clamped 1–4 per side.
- **Touch targets:** dock icons and tile hit areas ≥ 44×44px at every size; thumb-zone: primary actions live in the bottom half on phones.
- **Orientation:** landscape phones get the tablet split with reduced chrome (`--statusbar-h: 36px`).

### 3.3 Why not viewport media queries?

The current code has exactly one breakpoint (768px) applied to headings only; panels break at intermediate sizes. Container queries make every module self-sufficient, which also makes them reusable inside Prismic slices regardless of where a slice lands.

---

## 4. Screen blueprints — mapping the video to portfolio content

| Video screen | CoderChef workspace | Content (Prismic) |
|---|---|---|
| A. App Grid | **Home.** Tiles = PROJECTS, EXPERIENCE, SKILLS, BLOG, RESUME, EDUCATION, CONTACT, ATLAS. Engraved monochrome icon + small-caps label, exactly like the video tiles. | `home` singleton + nav repeatable |
| B. Launch bloom | **Workspace transition.** Tile tap → reactor blooms (ring ripple) → workspace panels fly in. 480ms total, content streams in behind. | — |
| C. Media Queue | **Projects.** Coverflow of project cards (screenshot as "footage", corner registration marks on focus). Caption panel = project name / stack / year. Info card right = highlights bullet list + links. Toast = "deployment status" from GitHub API. | `projects` + repo metadata |
| C variant | **Blog ("Knowledge Feed")** — same carousel with article cards, reading time as the caption. | `blog` |
| D. Terminal | **Experience & Resume engine.** Monospace log rows = career timeline entries (`2013 DHL … ESTABLISHED`-style). The bottom "progress strip" = the resume generator: SCANNING → MATCHING → BUILDING → EXPORTING with the striped bar; version tag = resume version. Radar widget = skills radar (genuine data viz: categories around the sweep). Status table = current role / availability / location. | `experience`, `resume`, `skills` |
| Toast pattern | System notifications: Atlas replies, copy-confirmation, form result. | — |
| Dock | HOME · PROJECTS · RESUME · BLOG · ATLAS · CONTACT (icons original, line-style, glow on active). | settings |

Status bar content: CoderChef monogram (left), local time (center), GitHub-activity dot + Atlas state + battery-style "availability" meter (right). Every element from the video has a *functional* counterpart — nothing is decoration pretending to be data.

---

## 5. Motion specification

| Event | Spec |
|---|---|
| Tile tap | Scale 0.97 → 1, stroke brightens, `--dur-tap`, then workspace transition |
| Workspace swap | Old panels exit toward edges (x: ±24px, opacity 0, 240ms); reactor ripple (one ring, 420ms); new panels enter staggered 60ms, `--dur-panel`, `--ease-hud`. Total ≤ 700ms |
| Coverflow | Pointer/touch drag with inertia (Framer Motion `dragMomentum`), side cards `rotateY(38deg) scale(.82) brightness(.6) blur(1.5px)`, snap to center, 60fps via `transform` only |
| Dial idle | Outer ring 360° / 80s, inner counter-rotation / 50s, glow breathing ±15% / 8s — pure CSS animations, zero JS |
| Dial interaction | Ripple ring: scale 1→1.6, opacity .5→0, 420ms; selected label arcs to top |
| Toast | y: -16 → 0, 280ms in; auto-dismiss 4s; reduced to fade for `prefers-reduced-motion` |
| Proximity glow | Panels within 120px of cursor raise stroke opacity (desktop only, `pointer: fine`) via one shared `mousemove` rAF writing CSS variables — **never React state** |
| Scanline / glitch | Pure CSS `@keyframes` overlay, `opacity ≤ .06`, removed under reduced-motion |

**Hard rules:** animate only `transform`/`opacity`/CSS-variable-driven filters; one `requestAnimationFrame` owner for pointer effects; `prefers-reduced-motion` disables ambient loops and replaces transitions with 150ms fades; 60fps budget enforced (no per-frame `setState` — see §6).

---

## 6. Architecture refactor

### 6.1 What the audit found

1. **Per-frame React re-renders:** `HolographicPhoneLayout` runs `setScanlinePosition` inside `requestAnimationFrame` — the whole tree re-renders ~60×/s. Same pattern in several effects. This is the single biggest performance bug.
2. **Two competing shells:** `AzmaraLayout` (hardwired in root layout: `h-screen`, 20/80 split, loader-gated `showInterface`) and `HolographicPhoneLayout` (own background + status bar). Content is invisible until client JS mounts — hurts LCP and SEO despite SSR.
3. **Duplication:** 6 ArcReactor implementations (`shared/ArcReactor`, `shared/ArcReactor3D`, `ui/ArcReactor`, `effects/EnhancedArcReactor`, `navigation/StarkArcReactor`, `navigation/CommandCentreReactor`), 2 `AtlasAssistant` copies, 2 token sets, dead imports in `page.tsx`.
4. **Client-component sprawl:** 49 of 69 components are `"use client"`, contradicting the content-first/SEO goals from the ChatGPT plan.
5. **Fonts loaded twice** (next/font *and* CSS `@import` for Orbitron); render-blocking Google Fonts import in CSS.
6. **Fixed-size chrome** (`h-12` bars, `w-[20%]` panel, 40px grid) — breaks on phones; the LeftPanel makes mobile unusable.

### 6.2 Target structure

```
src/
  styles/tokens.css            ← §2 (only :root/@theme)
  components/
    shell/                     ← ONE shell, server-first
      Shell.tsx                  (server: grid frame, semantic <header>/<main>/<nav>)
      StatusBar.tsx              (server + tiny client clock island)
      Dock.tsx                   (server links + client active-state island)
      Ambient.tsx                (client, lazy: canvas grid + scanline, CSS-only loops)
    hud/                       ← the design system, mostly server
      Panel.tsx  Tile.tsx  Toast.tsx  Eyebrow.tsx  DisplayTitle.tsx
      TerminalWell.tsx  StatusTable.tsx  ProgressStrip.tsx  RadarWidget.tsx
    reactor/
      Reactor.tsx              ← THE one arc reactor (CSS/SVG core,
                                  optional R3F upgrade lazy-loaded on idle, desktop only)
    workspaces/                ← client islands per route
      HomeGrid.tsx  ProjectQueue.tsx  ExperienceTerminal.tsx  ResumeEngine.tsx
  app/
    layout.tsx                 ← Shell only; no loader gate; metadata + JSON-LD
    (workspaces)/page.tsx …    ← server components fetching Prismic, streaming
```

Decisions: delete `AzmaraLayout`, `HolographicPhoneLayout`, 5 of 6 reactors, 1 Atlas copy; remove the boot loader (replace with a ≤600ms non-blocking shell reveal — content paints immediately underneath); all ambient motion moves to CSS keyframes; pointer-driven effects write CSS custom properties from a single rAF utility (`/lib/pointer-bus.ts`).

View Transitions API (with Framer Motion fallback) handles workspace swaps so each workspace stays a real route — crawlable URLs, working back button, per-route metadata.

### 6.3 Performance & accessibility budget

- Initial JS < 150KB (3D and Atlas lazy-load after idle); Lighthouse: Perf 95+, A11y 100, SEO 100.
- LCP element = server-rendered DisplayTitle, never canvas.
- Body text `--color-text` (≥ 7:1); cyan reserved for ≥ 24px or non-text; focus rings `--color-accent-hot` 2px, visible on glass.
- Dock = `<nav>` with `aria-current`; carousel cards focusable with arrow-key navigation; radar/dial have text equivalents (the StatusTable mirrors radar data).
- Fonts: next/font only (Michroma/Rajdhani/JetBrains Mono subsets), remove CSS `@import`.

---

## 7. Delivery roadmap

| Phase | Scope | Output |
|---|---|---|
| 1. Foundation (2–3d) | tokens.css, Shell/StatusBar/Dock, kill duplicate layouts & reactors, font fix, fluid type | Site responsive at every size, Lighthouse baseline green |
| 2. HUD kit (2–3d) | Panel/Tile/Toast/TerminalWell/StatusTable/ProgressStrip/RadarWidget + Storybook-style demo route | Reusable design system matching §2/§4 |
| 3. Workspaces (3–5d) | HomeGrid, ProjectQueue coverflow, ExperienceTerminal; View-Transitions swap; Prismic slices re-skinned | The video's 4 screens, live with real content |
| 4. Reactor & ambient (2d) | Single Reactor (CSS core, lazy R3F shell), pointer-bus proximity glow, scanline | The "alive" layer, within perf budget |
| 5. Resume engine (3–5d) | Commandeering-strip generator UI, PDF/DOCX export, versioned vault | Flagship differentiator |
| 6. Atlas polish (ongoing) | Toast-integrated assistant states (idle/listening/processing), reactor state colors | per ATLAS_ROADMAP.md |

---

## 8. Traceability

Every visual spec in §2–§5 maps to an observed artifact: tile grid & labels (recording 2, ~24s), launch bloom (recording 2, 35–45s), coverflow + captions + toast (recording 1, 0–2s & V1–V3 takes), terminal/radar/progress strip (user screenshot + recording 1 tail), timing/inertia (V1–V3 thumb interactions). Architecture findings map to: `AzmaraLayout.tsx:24,77-90`, `HolographicPhoneLayout.tsx:21-47`, `layout.tsx:82-84`, `page.tsx:5-9` (dead imports), `globals.css:1-5,82-113`, `stark-ui.css:1-35`.
