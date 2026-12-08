# ATLAS System — AR, Accessibility, Readability & Elixir NLP Roadmap
**Project:** coderchef26.github.io
**Author:** Alshafaraz Gazi
**Goal:** Evolve ATLAS into a fully accessible, AR-capable, real NLP-powered JARVIS-style portfolio assistant

---

## Current State Summary

The site already has a strong foundation:
- ✅ ATLAS AI Assistant (speech synthesis + recognition working)
- ✅ Three.js / React Three Fiber already installed (`@react-three/fiber`, `@react-three/drei`)
- ✅ Iron Man / holographic visual theme
- ✅ Framer Motion + GSAP animations
- ✅ Prismic CMS for content
- ✅ Voice input/output (`AtlasSpeech`, `AtlasRecognition`)
- ✅ Islamic greeting overlay
- ⚠️ ATLAS uses mock data (`lib/atlas/assistant.ts`) — not pulling live Prismic data
- ⚠️ No AR yet
- ⚠️ Accessibility and readability need a dedicated pass

---

## Roadmap Overview

```
Phase 1 → Readability & Accessibility    (2–3 days)
Phase 2 → ATLAS Intelligence Upgrade     (2–3 days)
Phase 3 → AR Integration                 (3–5 days)
Phase 4 → JARVIS Experience Polish       (ongoing)
Phase 5 → Elixir NLP Engine             (1–2 weeks)
```

---

## Phase 1 — Readability & Accessibility

> Fix the foundation before adding more features. AR and AI mean nothing if
> users cannot comfortably read or navigate the site.

### 1.1 Colour Contrast (WCAG AA minimum)

**Problem:** Cyan text (`#00d4ff`) on dark backgrounds can fail contrast checks
at smaller font sizes.

**Fix:**
```css
/* globals.css — boost contrast for body text */
--atlas-text-primary:   #e2f8ff;   /* was cyan-100, now brighter */
--atlas-text-secondary: #94e8ff;   /* was cyan-400/70, now readable */
--atlas-accent:         #00d4ff;   /* keep for headings and icons only */
```

**Tool to check:** https://webaim.org/resources/contrastchecker/
**Target:** 4.5:1 for body text, 3:1 for large text and UI components.

---

### 1.2 Font Size & Line Spacing

**Problem:** Body text in the assistant panel and cards can be as small as
`text-xs` (12px). Users with visual impairments struggle.

**Fix in `tailwind.config.ts`:**
```ts
theme: {
  extend: {
    fontSize: {
      'atlas-body': ['1rem', { lineHeight: '1.7' }],      // 16px base
      'atlas-small': ['0.875rem', { lineHeight: '1.6' }], // 14px min
    }
  }
}
```

**Changes needed:**
- Replace `text-xs` with `text-atlas-small` in `AtlasAssistant.tsx` message bubbles
- Set `min-font-size: 14px` globally in `globals.css`
- Add `leading-relaxed` to all paragraph elements

---

### 1.3 Keyboard Navigation

**Problem:** The Arc Reactor pie navigation is SVG-based and mouse-only.
Keyboard users cannot access it.

**Fix — add keyboard support to `StarkArcReactor.tsx`:**
```tsx
// Each nav node needs:
<g
  role="button"
  tabIndex={0}
  aria-label={`Navigate to ${node.label}`}
  onKeyDown={(e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleNavigation(node.href);
    }
  }}
>
```

**Also add a skip link at the top of layout:**
```tsx
// src/components/layout/Header.tsx
<a
  href="#main-content"
  className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4
             focus:z-[9999] focus:bg-[#00d4ff] focus:text-black focus:px-4
             focus:py-2 focus:rounded"
>
  Skip to main content
</a>
```

---

### 1.4 Focus Indicators

**Problem:** Dark theme makes default browser focus rings invisible.

**Fix in `globals.css`:**
```css
*:focus-visible {
  outline: 2px solid #00d4ff;
  outline-offset: 3px;
  border-radius: 4px;
}

/* Remove for mouse users only */
*:focus:not(:focus-visible) {
  outline: none;
}
```

---

### 1.5 Reduced Motion Support

**Problem:** Heavy animations (particle field, scanning lines, arc reactor spin)
can trigger vestibular disorders.

**Fix — wrap all animations:**
```tsx
// src/components/effects/ParticleField.tsx
const prefersReducedMotion = window.matchMedia(
  '(prefers-reduced-motion: reduce)'
).matches;

if (prefersReducedMotion) {
  // Render static particle dots, no movement
  return <StaticParticleBackground />;
}
```

**In Framer Motion components:**
```tsx
import { useReducedMotion } from 'framer-motion';

const shouldReduceMotion = useReducedMotion();

<motion.div
  animate={shouldReduceMotion ? {} : { rotate: 360 }}
  transition={shouldReduceMotion ? { duration: 0 } : { duration: 2, repeat: Infinity }}
>
```

---

### 1.6 ARIA Roles & Labels Audit

**Files to update:**

| File | Fix Needed |
|------|-----------|
| `StarkArcReactor.tsx` | Add `role="navigation"` + `aria-label="Main navigation"` to SVG wrapper |
| `AtlasAssistant.tsx` | Add `aria-live="polite"` to message list so screen readers announce new messages |
| `HolographicCard.tsx` | Add `role="article"` and descriptive `aria-label` |
| `ParticleField.tsx` | Add `aria-hidden="true"` — decorative, should be invisible to screen readers |
| `ArcReactorLoader.tsx` | Add `role="status"` + `aria-label="Loading"` |
| `HUDOverlay.tsx` | Add `aria-hidden="true"` — decorative element |

**In `AtlasAssistant.tsx` — add live region:**
```tsx
<div
  role="log"
  aria-live="polite"
  aria-label="ATLAS conversation"
  className="flex-1 p-4 overflow-y-auto space-y-3"
>
  {messages.map(...)}
</div>
```

---

### 1.7 Image Alt Text & Prismic Content

**Ensure all Prismic images pass alt text through:**
```tsx
// In slice components
<PrismicNextImage field={slice.primary.image} alt={slice.primary.image.alt || ''} />
```

---

### Phase 1 Checklist
- [ ] Boost text contrast to WCAG AA
- [ ] Set 16px base font size, 14px minimum
- [ ] Add keyboard support to Arc Reactor navigation
- [ ] Add skip navigation link
- [ ] Add visible focus indicators
- [ ] Wrap all animations in `prefers-reduced-motion` checks
- [ ] Add `aria-live` to ATLAS message list
- [ ] Add `aria-hidden` to all decorative effects
- [ ] Audit and fix all interactive element labels

---

## Phase 2 — ATLAS Intelligence Upgrade

> Before AR, make ATLAS actually smart. Currently it uses hardcoded mock data.

### 2.1 Connect ATLAS to Live Prismic Data

**Problem:** `lib/atlas/assistant.ts` has hardcoded `portfolioData`. ATLAS
does not actually know what is on the site.

**Fix — create a Prismic adapter (`lib/atlas/prismic-adapter.ts` already exists,
extend it):**
```ts
// lib/atlas/prismic-adapter.ts
import { createClient } from '@/prismicio';

export async function fetchPortfolioContext() {
  const client = createClient();

  const [projects, experience, skills, about] = await Promise.all([
    client.getAllByType('project'),
    client.getAllByType('experience'),
    client.getAllByType('skills'),
    client.getSingle('about'),
  ]);

  return { projects, experience, skills, about };
}
```

**Then feed this into ATLAS on the atlas page:**
```tsx
// app/atlas/page.tsx
const portfolioContext = await fetchPortfolioContext();

<AtlasProvider context={portfolioContext}>
```

---

### 2.2 Better Intent Matching

**Problem:** Current intent matching in `assistant.ts` is simple keyword
checking. It breaks for natural phrasing.

**Upgrade — add fuzzy intent patterns:**
```ts
const intents = [
  {
    intent: 'show_projects',
    patterns: [
      /show.*project/i,
      /what.*build/i,
      /portfolio.*work/i,
      /what.*made/i,
      /show.*work/i,
    ]
  },
  {
    intent: 'contact',
    patterns: [
      /how.*contact/i,
      /get in touch/i,
      /hire/i,
      /reach.*out/i,
      /email/i,
    ]
  }
  // ... add more
];
```

---

### 2.3 Persistent Conversation Memory

**Problem:** Conversations reset on every page. ATLAS forgets context.

**Fix — use `sessionStorage`:**
```ts
// In AtlasProvider
const loadHistory = () => {
  try {
    const saved = sessionStorage.getItem('atlas-history');
    return saved ? JSON.parse(saved) : [];
  } catch { return []; }
};

const saveHistory = (messages: Message[]) => {
  sessionStorage.setItem('atlas-history', JSON.stringify(messages.slice(-20)));
};
```

---

### Phase 2 Checklist
- [ ] Connect ATLAS to live Prismic data
- [ ] Replace hardcoded `portfolioData` with fetched content
- [ ] Upgrade intent matching with regex patterns
- [ ] Add session-based conversation memory
- [ ] Add "What can you do?" command that lists all capabilities

---

## Phase 3 — AR Integration

> You already have React Three Fiber. Adding AR is one package away.

### 3.1 Install the AR Package

```bash
npm install @react-three/xr
```

`@react-three/xr` plugs directly into your existing `@react-three/fiber` setup.
No new 3D knowledge needed — it just adds XR/AR mode to scenes you already build.

**Browser support:**
- ✅ Android Chrome (WebXR hit-test API)
- ✅ iOS Safari 16+ (limited — WebXR in experimental flags or use Quick Look)
- ❌ Desktop browsers (fallback to 3D viewer mode)

---

### 3.2 Create the AR Scene Component

**New file: `src/components/ar/AtlasARScene.tsx`**

```tsx
'use client';

import { Canvas } from '@react-three/fiber';
import { XR, createXRStore, ARButton } from '@react-three/xr';
import { Suspense } from 'react';
import AtlasHologram from './AtlasHologram';

const store = createXRStore();

export default function AtlasARScene() {
  return (
    <div className="fixed inset-0 z-[9999]">
      {/* AR Launch Button */}
      <ARButton
        store={store}
        className="absolute bottom-8 left-1/2 -translate-x-1/2
                   bg-[#00d4ff] text-black font-bold px-6 py-3
                   rounded-full z-10 hover:bg-cyan-400 transition"
      />

      {/* 3D Canvas with XR support */}
      <Canvas>
        <XR store={store}>
          <Suspense fallback={null}>
            {/* Ambient light for AR */}
            <ambientLight intensity={0.5} />

            {/* The ATLAS hologram placed in real world */}
            <AtlasHologram position={[0, 0, -1]} />
          </Suspense>
        </XR>
      </Canvas>
    </div>
  );
}
```

---

### 3.3 Create the ATLAS Hologram

**New file: `src/components/ar/AtlasHologram.tsx`**

```tsx
'use client';

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Torus, Sphere, Text } from '@react-three/drei';
import * as THREE from 'three';

interface AtlasHologramProps {
  position?: [number, number, number];
}

export default function AtlasHologram({ position = [0, 0, -1] }: AtlasHologramProps) {
  const groupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  // Slow rotation animation
  useFrame((_, delta) => {
    if (groupRef.current) groupRef.current.rotation.y += delta * 0.5;
    if (ringRef.current) ringRef.current.rotation.z += delta * 1.5;
  });

  const hologramMaterial = {
    color: '#00d4ff',
    emissive: '#003d4d',
    transparent: true,
    opacity: 0.8,
    wireframe: false,
  };

  return (
    <group ref={groupRef} position={position}>
      {/* Core sphere — Arc Reactor */}
      <Sphere args={[0.08, 32, 32]}>
        <meshStandardMaterial {...hologramMaterial} />
      </Sphere>

      {/* Outer spinning ring */}
      <Torus ref={ringRef} args={[0.15, 0.01, 8, 64]}>
        <meshStandardMaterial color="#00d4ff" emissive="#004466" />
      </Torus>

      {/* ATLAS label */}
      <Text
        position={[0, -0.25, 0]}
        fontSize={0.05}
        color="#00d4ff"
        anchorX="center"
        anchorY="middle"
        font="/fonts/Orbitron-Bold.ttf"
      >
        ATLAS
      </Text>
    </group>
  );
}
```

---

### 3.4 Add "Activate in AR" Button to Atlas Page

**Update `src/app/atlas/page.tsx`:**

```tsx
'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';

// Lazy load — AR only works client-side
const AtlasARScene = dynamic(
  () => import('@/components/ar/AtlasARScene'),
  { ssr: false }
);

export default function AtlasPortfolio() {
  const [arMode, setArMode] = useState(false);

  return (
    <AtlasProvider onNavigate={handleNavigation}>
      <div className="relative min-h-screen overflow-hidden">
        <AzmaraEffects />
        <AtlasHero />
        <AtlasAssistant onNavigate={handleNavigation} />

        {/* AR Launch Button */}
        <button
          onClick={() => setArMode(true)}
          className="fixed bottom-24 right-6 z-50 px-4 py-2
                     bg-transparent border border-[#00d4ff] text-[#00d4ff]
                     rounded-full text-sm hover:bg-[#00d4ff] hover:text-black
                     transition-all duration-300"
          aria-label="View ATLAS in Augmented Reality"
        >
          ◈ View in AR
        </button>

        {/* AR Scene — mounts when activated */}
        {arMode && <AtlasARScene />}
      </div>
    </AtlasProvider>
  );
}
```

---

### 3.5 iOS Fallback — Model Viewer

For iPhone users (WebXR is limited on iOS), add a fallback using Google's
`<model-viewer>` web component for Quick Look AR:

```tsx
// src/components/ar/AtlasModelViewer.tsx
'use client';

export default function AtlasModelViewer() {
  return (
    <>
      {/* model-viewer web component */}
      <script
        type="module"
        src="https://ajax.googleapis.com/ajax/libs/model-viewer/3.3.0/model-viewer.min.js"
      />
      {/* @ts-ignore */}
      <model-viewer
        src="/models/atlas-arc-reactor.glb"
        ar
        ar-modes="quick-look webxr scene-viewer"
        camera-controls
        auto-rotate
        style={{ width: '100%', height: '400px' }}
        alt="ATLAS Arc Reactor hologram"
      />
    </>
  );
}
```

You will need to export a `.glb` file of the Arc Reactor 3D model. The existing
`ArcReactor3D.tsx` component already has the geometry — it just needs to be
exported as a static asset.

---

### 3.6 Voice Control in AR Mode

Once AR is active, connect the existing `AtlasRecognition` to control the AR scene:

```ts
// In AtlasARScene.tsx
const { startListening } = useAtlas();

// "Hey ATLAS, show projects" → exits AR, navigates
// "Hey ATLAS, rotate" → rotates the hologram
// "Hey ATLAS, close" → exits AR mode
```

---

### Phase 3 Checklist
- [ ] `npm install @react-three/xr`
- [ ] Create `src/components/ar/AtlasARScene.tsx`
- [ ] Create `src/components/ar/AtlasHologram.tsx`
- [ ] Add "View in AR" button to `app/atlas/page.tsx`
- [ ] Add iOS fallback with `<model-viewer>`
- [ ] Export Arc Reactor geometry as `public/models/atlas-arc-reactor.glb`
- [ ] Connect AR mode to existing voice control system
- [ ] Test on Android Chrome (primary AR target)

---

## Phase 4 — JARVIS Experience Polish

> The finishing touches that make it feel like the real thing.

### 4.1 Wake Word Detection

Add "Hey ATLAS" wake word so it listens continuously (optional, privacy-conscious):

```ts
// Lightweight approach using Web Speech API continuous mode
recognition.continuous = true;

recognition.onresult = (event) => {
  const transcript = event.results[event.resultIndex][0].transcript.toLowerCase();
  if (transcript.includes('hey atlas') || transcript.includes('atlas')) {
    setAssistantOpen(true);
    // Process the rest of the phrase after "atlas"
    const command = transcript.replace(/.*atlas\s*/i, '');
    if (command) processQuery(command);
  }
};
```

---

### 4.2 Ambient Background Mode

When the user is idle for 30 seconds, ATLAS goes into ambient mode:
- Arc Reactor pulses slowly
- Subtle scanning lines appear
- ATLAS says "Standing by..." (optional)

---

### 4.3 Proactive Suggestions

ATLAS notices what section the user is on and offers contextual help:

```ts
// In AtlasProvider — watch route changes
useEffect(() => {
  const path = window.location.pathname;

  if (path === '/projects') {
    setTimeout(() => {
      announce("I can give you a summary of any project. Just ask.");
    }, 5000);
  }
}, [pathname]);
```

---

### 4.4 Dark / Light Mode Toggle

Currently the site is dark-only. Add a toggle that switches to a lighter
holographic theme for readability in bright environments:

```ts
// Tailwind dark mode via class strategy
// tailwind.config.ts
darkMode: 'class',
```

---

## Package Summary

### Next.js (npm)

| Package | Purpose | Status |
|---------|---------|--------|
| `@react-three/fiber` | 3D rendering | ✅ Already installed |
| `@react-three/drei` | 3D helpers | ✅ Already installed |
| `three` | 3D engine | ✅ Already installed |
| `framer-motion` | Animations | ✅ Already installed |
| `@react-three/xr` | AR/VR via WebXR | 🔴 Phase 3 |
| `phoenix` | Phoenix WebSocket client | 🔴 Phase 5 |

```bash
# Phase 3
npm install @react-three/xr

# Phase 5
npm install phoenix
```

### Elixir (mix.exs)

| Package | Purpose |
|---------|---------|
| `phoenix` | Web framework + WebSocket channels |
| `bumblebee` | HuggingFace NLP models on BEAM |
| `nx` | Numerical computing (powers Bumblebee) |
| `exla` | XLA compiler — CPU/GPU acceleration |
| `ecto_sql` + `postgrex` | Database (conversation history) |
| `cors_plug` | Allow Next.js cross-origin requests |

---

## Implementation Order (Recommended)

```
Week 1
  Day 1–2  →  Phase 1: Accessibility & contrast fixes
  Day 3    →  Phase 2: Wire ATLAS to live Prismic data

Week 2
  Day 1–2  →  Phase 3: AR scene + hologram component
  Day 3    →  Phase 3: iOS fallback + voice in AR
  Day 4–5  →  Phase 4: Polish + wake word + proactive hints

Week 3–4
  Day 1–3  →  Phase 5: Elixir Phoenix project setup + API
  Day 4–5  →  Phase 5: Bumblebee NLP models + intent pipeline
  Day 6–7  →  Phase 5: Phoenix Channels WebSocket + streaming
  Day 8–9  →  Phase 5: Swap ATLAS frontend to call Elixir API
  Day 10   →  Phase 5: Deploy Elixir backend (Fly.io)

Ongoing
           →  Phase 4: Ambient mode, dark/light toggle, GLB export
           →  Phase 5: Custom model training, more NLP capabilities
```

---

---

## Phase 5 — Elixir NLP Engine

> Replace the current keyword-matching assistant with a real NLP backend built
> in Elixir. This gives ATLAS genuine language understanding — not just pattern
> matching — and makes it truly behave like JARVIS.

### Why Elixir for NLP?

| Reason | Detail |
|--------|--------|
| **Concurrency** | The BEAM VM runs millions of lightweight processes. Every ATLAS conversation is its own isolated process — no shared state, no crashes. |
| **Fault tolerance** | If an NLP request fails, it crashes and restarts silently without affecting other users. |
| **Real-time** | Phoenix Channels (WebSocket) streams ATLAS responses token-by-token, exactly like ChatGPT's typing effect. |
| **Bumblebee** | Elixir's own HuggingFace-compatible library — runs BERT, GPT-2, BART, Whisper directly on the BEAM. |
| **Low memory** | Elixir processes are tiny (~2KB each). A single server handles thousands of simultaneous ATLAS conversations. |

---

### 5.1 Elixir Stack

```
Phoenix Framework      → HTTP API + WebSocket server
Phoenix Channels       → Real-time streaming of ATLAS responses
Bumblebee             → HuggingFace transformer models on BEAM
Nx (Numerical Elixir) → Tensor operations (powers Bumblebee)
EXLA                  → XLA compiler backend (GPU/CPU acceleration)
Ecto + PostgreSQL      → Store conversation history
```

---

### 5.2 Architecture

```
┌─────────────────────────────────────┐
│         Next.js Frontend            │
│  AtlasAssistant.tsx                 │
│  (currently: keyword matching)      │
│  (after Phase 5: calls Elixir API)  │
└──────────────┬──────────────────────┘
               │  WebSocket (Phoenix Channel)
               │  or HTTP POST /api/atlas/query
               ▼
┌─────────────────────────────────────┐
│         Elixir / Phoenix            │
│                                     │
│  AtlasChannel          (WebSocket)  │
│  AtlasController       (HTTP API)   │
│  NLP.Pipeline          (core logic) │
│    ├── IntentClassifier             │
│    ├── EntityExtractor              │
│    ├── SentimentAnalyser            │
│    └── ResponseGenerator            │
│                                     │
│  Bumblebee Models:                  │
│    ├── BERT (intent + entities)     │
│    ├── GPT-2 (response generation)  │
│    └── Whisper (audio → text)       │
│                                     │
│  Ecto / PostgreSQL                  │
│    └── conversation_history table   │
└─────────────────────────────────────┘
```

---

### 5.3 Set Up the Elixir Project

Create a new Phoenix project alongside (not inside) the Next.js project:

```bash
# Install Elixir + Erlang first
# https://elixir-lang.org/install.html

# Install Phoenix
mix archive.install hex phx_new

# Create the ATLAS NLP backend
mix phx.new atlas_nlp --no-html --no-assets --database postgres
cd atlas_nlp
```

**Directory layout:**
```
atlas_nlp/                        ← Elixir Phoenix project
├── lib/
│   ├── atlas_nlp/
│   │   ├── nlp/
│   │   │   ├── pipeline.ex       ← Main NLP orchestrator
│   │   │   ├── intent.ex         ← Intent classification
│   │   │   ├── entities.ex       ← Named entity recognition
│   │   │   └── response.ex       ← Response generation
│   │   └── conversations/
│   │       └── history.ex        ← Ecto schema for chat history
│   └── atlas_nlp_web/
│       ├── channels/
│       │   └── atlas_channel.ex  ← WebSocket channel
│       ├── controllers/
│       │   └── atlas_controller.ex ← REST endpoint
│       └── router.ex
├── mix.exs                       ← Dependencies
└── config/
    └── config.exs
```

---

### 5.4 Dependencies (`mix.exs`)

```elixir
defp deps do
  [
    {:phoenix, "~> 1.7"},
    {:phoenix_ecto, "~> 4.4"},
    {:ecto_sql, "~> 3.10"},
    {:postgrex, ">= 0.0.0"},
    {:phoenix_live_dashboard, "~> 0.8"},
    {:telemetry_metrics, "~> 0.6"},
    {:telemetry_poller, "~> 1.0"},

    # NLP core
    {:bumblebee, "~> 0.5"},        # HuggingFace models on BEAM
    {:nx, "~> 0.7"},               # Numerical computing
    {:exla, "~> 0.7"},             # XLA backend (GPU/CPU)

    # Utilities
    {:jason, "~> 1.2"},
    {:cors_plug, "~> 3.0"},        # Allow Next.js to call this API
    {:plug_cowboy, "~> 2.5"}
  ]
end
```

---

### 5.5 Load NLP Models at Startup

Bumblebee downloads and caches models from HuggingFace on first run.
Load them once at application startup so they are warm for every request:

```elixir
# lib/atlas_nlp/application.ex
defmodule AtlasNlp.Application do
  use Application

  def start(_type, _args) do
    # Load BERT for intent classification
    {:ok, bert_model} =
      Bumblebee.load_model({:hf, "bert-base-uncased"})
    {:ok, bert_tokenizer} =
      Bumblebee.load_tokenizer({:hf, "bert-base-uncased"})

    # Build serving (reusable inference pipeline)
    intent_serving =
      Bumblebee.Text.text_classification(
        bert_model,
        bert_tokenizer,
        defn_options: [compiler: EXLA]
      )

    children = [
      AtlasNlp.Repo,
      AtlasNlpWeb.Endpoint,

      # Register the NLP serving as a named process
      {Nx.Serving, name: AtlasNlp.IntentServing, serving: intent_serving}
    ]

    Supervisor.start_link(children, strategy: :one_for_one)
  end
end
```

---

### 5.6 NLP Pipeline

```elixir
# lib/atlas_nlp/nlp/pipeline.ex
defmodule AtlasNlp.NLP.Pipeline do

  @doc """
  Main entry point. Takes raw user text, returns structured response.
  """
  def process(text, conversation_history \\ []) do
    text
    |> normalise()
    |> classify_intent()
    |> extract_entities()
    |> build_response(conversation_history)
  end

  defp normalise(text) do
    text
    |> String.trim()
    |> String.downcase()
  end

  defp classify_intent(text) do
    # Run BERT classification
    %{predictions: [%{label: intent, score: confidence}]} =
      Nx.Serving.run(AtlasNlp.IntentServing, text)

    %{text: text, intent: intent, confidence: confidence}
  end

  defp extract_entities(%{text: text} = context) do
    # Simple rule-based entity extraction
    # (Can be upgraded to NER model later)
    entities = %{
      sections: extract_sections(text),
      person:   extract_person(text),
      action:   extract_action(text)
    }

    Map.put(context, :entities, entities)
  end

  defp build_response(%{intent: intent, entities: entities} = context, history) do
    response = AtlasNlp.NLP.Response.generate(intent, entities, history)

    %{
      text:       response.text,
      intent:     intent,
      action:     response.action,      # "navigate", "speak", nil
      target:     response.target,      # "projects", "skills", nil
      suggestions: response.suggestions,
      confidence: context.confidence
    }
  end

  # Section entity extraction
  defp extract_sections(text) do
    sections = ~w(projects skills experience education about contact)
    Enum.filter(sections, &String.contains?(text, &1))
  end

  defp extract_person(text) do
    if String.contains?(text, ["alshafaraz", "gazi", "he", "his"]),
      do: "alshafaraz_gazi", else: nil
  end

  defp extract_action(text) do
    cond do
      String.contains?(text, ~w(show navigate go take))  -> "navigate"
      String.contains?(text, ~w(read speak aloud say))   -> "speak"
      String.contains?(text, ~w(what tell explain))       -> "inform"
      true                                                -> "converse"
    end
  end
end
```

---

### 5.7 Phoenix Channel (Real-Time Streaming)

```elixir
# lib/atlas_nlp_web/channels/atlas_channel.ex
defmodule AtlasNlpWeb.AtlasChannel do
  use Phoenix.Channel

  alias AtlasNlp.NLP.Pipeline
  alias AtlasNlp.Conversations

  def join("atlas:session", %{"session_id" => session_id}, socket) do
    history = Conversations.get_history(session_id)
    {:ok, %{history: history}, assign(socket, :session_id, session_id)}
  end

  # Handle incoming message from Next.js
  def handle_in("query", %{"text" => text}, socket) do
    session_id = socket.assigns.session_id

    # Load conversation history for context
    history = Conversations.get_history(session_id)

    # Process through NLP pipeline (runs on BEAM process — isolated)
    Task.async(fn ->
      result = Pipeline.process(text, history)

      # Save to history
      Conversations.save_message(session_id, text, result.text)

      # Push response back to the client
      Phoenix.Channel.push(socket, "response", result)
    end)

    # Acknowledge immediately (streaming response comes async)
    {:reply, {:ok, %{status: "processing"}}, socket}
  end
end
```

---

### 5.8 REST Endpoint (Fallback for non-WebSocket)

```elixir
# lib/atlas_nlp_web/controllers/atlas_controller.ex
defmodule AtlasNlpWeb.AtlasController do
  use AtlasNlpWeb, :controller

  alias AtlasNlp.NLP.Pipeline

  def query(conn, %{"text" => text}) do
    result = Pipeline.process(text)

    conn
    |> put_status(:ok)
    |> json(result)
  end
end

# lib/atlas_nlp_web/router.ex
scope "/api", AtlasNlpWeb do
  pipe_through :api

  post "/atlas/query", AtlasController, :query
end
```

---

### 5.9 Update Next.js ATLAS to Call Elixir

Replace the current keyword-matching `processQuery` in `AtlasProvider` with
a call to the Elixir backend:

```ts
// src/lib/atlas/elixir-client.ts
import { Socket, Channel } from 'phoenix';

let socket: Socket | null = null;
let channel: Channel | null = null;

export function connectAtlasNLP(sessionId: string) {
  socket = new Socket(process.env.NEXT_PUBLIC_ELIXIR_WS_URL!, {
    params: { session_id: sessionId }
  });

  socket.connect();

  channel = socket.channel(`atlas:session`, { session_id: sessionId });
  channel.join();

  return channel;
}

export function queryATLAS(
  text: string,
  onResponse: (result: AtlasNLPResult) => void
) {
  if (!channel) throw new Error('ATLAS NLP channel not connected');

  channel.push('query', { text });
  channel.on('response', onResponse);
}

export interface AtlasNLPResult {
  text: string;
  intent: string;
  action: 'navigate' | 'speak' | 'inform' | 'converse' | null;
  target: string | null;
  suggestions: string[];
  confidence: number;
}
```

**Install the Phoenix JS client in Next.js:**
```bash
npm install phoenix
```

**Update `AtlasProvider.tsx`:**
```tsx
import { connectAtlasNLP, queryATLAS } from '@/lib/atlas/elixir-client';

// In useEffect on mount:
const channel = connectAtlasNLP(sessionId);

// Replace processQuery:
const processQuery = async (text: string) => {
  return new Promise((resolve) => {
    queryATLAS(text, (result) => resolve(result));
  });
};
```

---

### 5.10 Conversation History (Ecto Schema)

```elixir
# lib/atlas_nlp/conversations/message.ex
defmodule AtlasNlp.Conversations.Message do
  use Ecto.Schema

  schema "conversation_messages" do
    field :session_id, :string
    field :user_text,  :string
    field :atlas_text, :string
    field :intent,     :string
    field :action,     :string
    field :confidence, :float

    timestamps()
  end
end
```

```elixir
# Migration
def change do
  create table(:conversation_messages) do
    add :session_id, :string, null: false
    add :user_text,  :text,   null: false
    add :atlas_text, :text,   null: false
    add :intent,     :string
    add :action,     :string
    add :confidence, :float

    timestamps()
  end

  create index(:conversation_messages, [:session_id])
end
```

---

### 5.11 Deploy the Elixir Backend

**Recommended: Fly.io** (free tier, excellent Elixir/Phoenix support)

```bash
# Install flyctl
curl -L https://fly.io/install.sh | sh

cd atlas_nlp
fly launch          # auto-detects Elixir/Phoenix
fly postgres create # provision Postgres
fly deploy
```

Your Elixir NLP API will be live at `https://atlas-nlp.fly.dev`.

**Add to Next.js `.env.local`:**
```
NEXT_PUBLIC_ELIXIR_WS_URL=wss://atlas-nlp.fly.dev/socket
NEXT_PUBLIC_ELIXIR_API_URL=https://atlas-nlp.fly.dev/api
```

---

### 5.12 NLP Capabilities Roadmap (Progressive)

| Capability | Model | When |
|---|---|---|
| Intent classification | Fine-tuned BERT | Phase 5 launch |
| Named entity recognition | `dslim/bert-base-NER` | Phase 5 launch |
| Sentiment analysis | `distilbert-base-uncased-finetuned-sst-2` | Phase 5 launch |
| Audio → text (voice) | OpenAI Whisper via Bumblebee | Phase 5 v2 |
| Text generation (GPT-style) | `gpt2` or `facebook/opt-125m` | Phase 5 v2 |
| Custom intent training | Fine-tune BERT on your own intents | Ongoing |

---

### Phase 5 Checklist
- [ ] Install Elixir + Erlang on dev machine
- [ ] `mix phx.new atlas_nlp --no-html --no-assets`
- [ ] Add Bumblebee, Nx, EXLA to `mix.exs`
- [ ] Load BERT model at application startup
- [ ] Build `NLP.Pipeline` — intent → entities → response
- [ ] Create `AtlasChannel` for WebSocket streaming
- [ ] Create REST fallback endpoint
- [ ] Set up Ecto + PostgreSQL for conversation history
- [ ] Install `phoenix` npm package in Next.js
- [ ] Create `elixir-client.ts` in Next.js
- [ ] Update `AtlasProvider.tsx` to call Elixir instead of local keyword matching
- [ ] Deploy to Fly.io
- [ ] Set environment variables in Next.js

---

## File Structure After Implementation

```
coderchef26.github.io/         ← Next.js frontend (existing)
├── src/
│   ├── components/
│   │   ├── ar/                          ← NEW (Phase 3)
│   │   │   ├── AtlasARScene.tsx
│   │   │   ├── AtlasHologram.tsx
│   │   │   └── AtlasModelViewer.tsx
│   │   ├── atlas/                       ← extend existing
│   │   └── effects/                     ← add reduced-motion guards
│   └── lib/
│       └── atlas/
│           ├── elixir-client.ts         ← NEW (Phase 5)
│           ├── assistant.ts             ← keep as offline fallback
│           └── prismic-adapter.ts       ← extend for live data
└── public/
    └── models/
        └── atlas-arc-reactor.glb        ← NEW: export for AR

atlas_nlp/                     ← NEW Elixir project (Phase 5)
├── lib/
│   ├── atlas_nlp/
│   │   ├── nlp/
│   │   │   ├── pipeline.ex
│   │   │   ├── intent.ex
│   │   │   ├── entities.ex
│   │   │   └── response.ex
│   │   └── conversations/
│   │       └── history.ex
│   └── atlas_nlp_web/
│       ├── channels/
│       │   └── atlas_channel.ex
│       ├── controllers/
│       │   └── atlas_controller.ex
│       └── router.ex
└── mix.exs
```

---

## Key References

### AR & 3D
- WebXR Device API: https://developer.mozilla.org/en-US/docs/Web/API/WebXR_Device_API
- @react-three/xr docs: https://pmndrs.github.io/xr/docs/
- model-viewer (Google): https://modelviewer.dev/

### Accessibility
- WCAG 2.1 Contrast: https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum
- prefers-reduced-motion: https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion

### Elixir NLP
- Elixir install: https://elixir-lang.org/install.html
- Phoenix Framework: https://www.phoenixframework.org/
- Bumblebee (HuggingFace on BEAM): https://hexdocs.pm/bumblebee/
- Nx (Numerical Elixir): https://hexdocs.pm/nx/
- EXLA backend: https://hexdocs.pm/exla/
- Fly.io deployment: https://fly.io/docs/elixir/getting-started/
- HuggingFace models: https://huggingface.co/models
