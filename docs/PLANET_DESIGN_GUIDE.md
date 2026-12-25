# Planet Landing Sites — Design Concept, Team Rules & Anti-Lag Guide

> **Branch note:** This guide lives on the `sara` branch of the `AWS-SBG-VITP-Background` fork. All work stays inside this fork.

This document is the shared blueprint for turning `vCloudOps` (`AWS SBG x VIT`) into a **seamless, deep-space, zero-lag interactive website** where every section is a **planet you can land on** — allowing the Background/Hub team and the section teams (`About`, `Events`, `Team`, `Gallery`) to build **in parallel** without visual clashes, merge conflicts, or performance regressions.

---

## 1. Design Concept: Orbit → Landing Sites

Think of the website as a **spacecraft window** inspired by Astral's deep-space Z-depth flight and Apollo-style lunar horizon photography:

- **Orbital Hub (`/`):** A seamless, near-black **obsidian** starfield with subtle Z-depth perspective (scrolling flies deeper into space; scrolling back reverses it), soft drifting nebula wisps, and **rotating 3D orbital planets** framing the outer edges.
- **No hard border/frame lines:** No `.scene-guides` grid lines or boxes — the space is pure, open, and uninterrupted.
- **Clicking a planet = Landing on that section:** Each planet is a clickable "door." Clicking a planet (or choosing it in the shared **Mission Control Panel**) triggers a snappy, GPU-only landing transition down to that planet's surface.
- **Landing Site = Pitch-black sky + crisp horizon strip + section elements:** Just like a lunar surface photograph, the top ~70–80% stays open, pitch-black star sky, seamlessly meeting a textured terrain image at the bottom where the section team places interactive elements (flags, beacons, landers, rovers, cards, modals).
- **Same window (SPA), not separate page reloads:** Built with `react-router-dom` so there is zero page reload, the live starfield stays warm, transitions stay smooth, and every planet still has a shareable URL.

### Planet → Section Map

| Destination | Route | Orbital World *(built by Background team)* | Landing Site *(built by Section team)* |
|---|---|---|---|
| **Orbit (Home)** | `/` | Deep obsidian starfield + Hero + orbiting planets | Space Hub / launch point |
| **About** | `/about` | **Moon** (monochrome cratered world) | Lunar horizon + lander + mission & pillar flags |
| **Events** | `/events` | **Events World** (moody sapphire/indigo or subtle amber-rust world) | Rocky ridge + glowing event flags / beacons |
| **Team** | `/team` | **Team World** (cool-tinted ringed planet) | Orbital ridge / outpost + domain markers & roster |
| **Gallery** | `/gallery` | **Gallery World** (icy twilight world) | Quiet horizon + community memories display |

---

## 2. Team Ownership (Build in Parallel, Zero Conflicts)

### Background / Space Hub Team Owns
- The **single global 2D `<canvas>`** (obsidian sky, Z-depth stars, twinkling sparkles, shooting stars, feathered nebula wisps).
- **All rotating 3D orbital planets** (shared lighting direction from top-left, rim glow, dark terminator shadow, star depth-sorting).
- The **Mission Control Panel** (slim bottom glass dock on desktop, compact pill/drawer on mobile, keyboard shortcuts `0` / `Esc` to take off, `1–4` to jump to a planet).
- **All flight animations:** Landing, Takeoff, direct Planet-to-Planet Transfer, horizon slide/fade, star-streak zoom, and reduced-motion crossfade.
- The shared **`<PlanetScene>` wrapper** that hosts every section's landing site.

### Section Teams (`About`, `Events`, `Team`, `Gallery`) Own
- **Only** what appears *after* touchdown inside their own folder:
  - **1 terrain/horizon image** (bottom-anchored, transparent sky).
  - **Interactive elements placed on/above that surface** (flags, beacons, props, cards, modals, copy).

### Folder Ownership Map

| Team | Only edit these paths |
|---|---|
| **Background / Hub** | `src/components/space/`, `MissionControl*`, `PlanetScene*`, `public/textures/`, `public/nebulae/` |
| **About** | `src/planets/about/`, `public/horizons/moon.webp` |
| **Events** | `src/planets/events/`, `public/horizons/events.webp` |
| **Team** | `src/planets/team/`, `public/horizons/team.webp` |
| **Gallery** | `src/planets/gallery/`, `public/horizons/gallery.webp` |

> **Rule:** Section teams do **not** edit `SpaceBackground`, `SpaceCanvas`, `MissionControl`, `App.jsx`, `index.css`, or orbital planets.

### Simple Connection to the Flight Engine (Optional Props)

Every section component is placed inside `<PlanetScene>` and receives two optional ready-made props:

- **`phase`** — a simple status word telling your section what is happening:
  - `'entering'` — the ship is still landing
  - `'landed'` — touchdown complete *(e.g. start a flag pop-up animation)*
  - `'leaving'` — the ship is taking off *(e.g. fold items away)*
- **`onTakeOff`** — a ready-made action you can attach to any object in your scene *(e.g. clicking a rocket/lander launches back to space)*.

If you don't need either, you can **completely ignore both** — the shared Mission Control Panel and `<PlanetScene>` handle landing, horizon hide/reveal, star zoom-out, and takeoff automatically.

```jsx
// Example: src/planets/events/EventsPlanet.jsx
export default function EventsPlanet({ phase, onTakeOff }) {
  return (
    <PlanetScene id="events" horizonSrc="/horizons/events.webp" accent="#38BDF8">
      {/* Your flags, beacons, lander props, and cards go here.
          Keep the sky transparent. */}
    </PlanetScene>
  )
}
```

---

## 3. Seamless Visual & Color Rules

### Locked Palette (Obsidian, Not Blue-Washed)

Use these shared values everywhere so **zero color seams** appear between the sky, cards, masks, and sections:

| Token | Value | Usage |
|---|---|---|
| `--void-base` | `#020308` | Base sky / `html` / `body` / carousel fade masks (**exact same hex everywhere**) |
| `--void-mid` | `#04060E` | Subtle mid-depth sky tone |
| `--void-deep` | `#06040D` | Subtle deep violet-obsidian undertone |
| `--text-primary` | `#F8FAFC` | Headings and primary copy |
| `--text-muted` | `#CBD5E1` | Secondary copy |
| `--accent-cyan` | `#38BDF8` | Primary interactive highlight & beacons |
| `--accent-violet` | `#A78BFA` | Secondary cosmic accent |
| `--accent-amber` | `#FBBF24` | Optional restrained AWS nod (sparks / small highlights) |

- **Stars:** mostly crisp cool white (`#F8FAFC`, `#E2E8F0`), pale cyan (`#BAE6FD`), subtle lavender (`#A5B4FC`), and rare tiny warm amber sparks (`#FDE68A`, ~4%).
- **Nebula wisps:** low-opacity (`0.18–0.32`), soft feathered cyan/teal, midnight indigo, and smoky violet — placed near outer margins and section transitions so the **center stays darker and readable**.
- **Film grain:** one tiny static noise overlay (`~2.5%` opacity) kills dark-gradient contour banding with zero animation cost.

### Rules for Every Landing Site (Section Teams)

1. **Keep the sky 100% transparent:** Your root wrapper **must** use `background: transparent`. Never paint a solid `#020308` block, blue gradient, or full-screen glow behind your section. *(During solo testing, preview over a plain `#020308` background.)*
2. **Horizon image requirements:**
   - Format: **WebP** (`≤ 1920px` wide, **target `≤ 200 KB`**).
   - **Transparent sky above the ridge/craters** (clean alpha cutout) so twinkling stars sit directly behind the terrain with **zero straight horizontal seam**.
   - Anchor cleanly to the bottom (`bottom: 0; width: 100%`) across desktop and mobile aspect ratios.
3. **Do NOT build your own:**
   - Navbar / header links
   - Custom cursor
   - Orbital planet or starfield
   - Duplicate `TAKE OFF` / `LAND` / `Back to Orbit` buttons *(handled centrally by the Mission Control Panel)*
4. **Stay readable:** Keep text contrast high against pitch black and place heavy visual clutter off-center or anchored along the lower horizon.
5. **Respect keyboard & mobile:** All interactive flags/cards must work via `Tab` + `Enter`, have visible focus states, and fit cleanly on `375px` mobile screens without horizontal overflow.

### Licensing & Credits
- If using Solar System Scope / NASA equirectangular planet textures, **retain CC BY 4.0 attribution** (`https://www.solarsystemscope.com/textures/`).
- Keep nebula sprites **original** (procedurally generated with `sharp` or custom art) so there are no third-party relicensing restrictions.
- Keep reference archives (like `astral-source.zip`) **out of git commits**.

---

## 4. Flight Animation Spec (Managed by Space Hub)

Short, tactile, and **100% GPU-composited (`transform` + `opacity` + existing 2D canvas)**:

| Transition | Duration | What Happens |
|---|---|---|
| **Landing** | `~1.1s` | Clicked planet scales/centers → brief radial star streaks → Mission Control ticks `APPROACHING → ALT → TOUCHDOWN` → thin rim glow sweep → horizon rises with a subtle `4px` settle & faint CSS radial dust puff → surface flags reveal |
| **Takeoff** | `~0.9s` | Control panel reads `IGNITION → LIFTOFF` → subtle `1–2px` rumble → horizon drops/fades → stars streak briefly → planet shrinks back into orbit |
| **Planet-to-Planet Transfer** | `~0.9s` | Current horizon drops → brief warp streak (`TRANSFERRING`) → destination horizon rises |
| **Reduced Motion** | `~0.2s` | Clean opacity crossfade only — no zoom, streaks, or rumble |

- **Freeze planet texture recomputation during transitions** — only scale already-cached bitmaps on the GPU so frame times never spike.

---

## 5. Anti-Lag Engineering Rules (Mandatory Hard Budget)

> **Goal:** Locked 60fps on typical student laptops and smooth scrolling/interaction on mobile — strictly lighter than the legacy background.

### Why the Old Background Lagged & Seamed (Lessons Not to Repeat)

| Old Issue | Why It Hurt | New Rule |
|---|---|---|
| **2 WebGL contexts + 2D canvas** (`Particles` + `GlowCursor` + `ParticleText`) | Heavy GPU contention on hero | **0 WebGL contexts** for background (single 2D `<canvas>`) |
| **63-step per-pixel shader (`GlowCursor`)** with `mix-blend-mode: screen` | Full-page re-compositing on mouse move | Track cursor separately; swap to lightweight `288×288` event-driven 2D comet cursor (or CSS spotlight) when ready |
| **Huge `blur-[130px–140px]` divs** inside `overflow-hidden` sections | Sluggish GPU blur + **flat horizontal seams** at section boundaries | **Banned.** Use feathered WebP nebula sprites (`0` blur cost, `0` seams) |
| **13+ animated SVG planets with `filter: drop-shadow(...)`** | Per-frame filter rasterization + hidden `will-change` layers after 18% scroll | **Banned.** Use cached bitmaps on the single 2D canvas |
| **`contain: paint` on glowing objects** | Hard-clipped glow rectangles | Never put `contain: paint` on elements whose glow extends outside their box |
| **Off-center `radial-gradient` in tight `max-w` boxes** | Straight visible edges before reaching `0%` alpha | Fade alpha completely to `0` well inside sprite/container bounds |
| **Mismatched base dark hexes** (`#020612` vs `#050B18` vs `#071329`) | Visible seams where masks/carousels meet sky | **One single `--void-base: #020308`** everywhere |
| **Heavy stacked `backdrop-filter: blur(16px–24px)`** | Costly GPU readback over moving layers | Cap card glass blur to **`≤ 8px`** (never full-screen) |
| **`html { scroll-behavior: smooth }` + Lenis** | Competing scroll loops | Remove native smooth scroll while Lenis is active |
| **Oversized PNGs + duplicate backups in `public/`** | Slow downloads & memory bloat (`~4.7 MB` in `public/gallery/`) | **WebP only**, keep backups in git history (not `public/`) |

### Background Engine Guardrails
1. **Single 2D `<canvas>` (`alpha: false`)** — no WebGPU (uneven student-device support + unnecessary fallback complexity). Use WebGL (`ogl`) *only* if profiling ever proves CPU planet rendering needs it.
2. **Adaptive DPR & pixel budget:**
   - Desktop: `D = min(devicePixelRatio, 1.5, sqrt(3_200_000 / (W * H)))`
   - Mobile: `D = min(devicePixelRatio, 0.95, sqrt(400_000 / (W * H)))`
3. **Strict star cap:** `~1,500` visible stars desktop / `~550` mobile. Tiny dust stars draw with `fillRect`; bright stars use pre-rendered offscreen halo (`40×40`) and sparkle (`64×64`) sprites. Run planet occlusion checks **only** for stars near a visible planet.
4. **CPU planet sphere caps (neutralizes Astral's `putImageData` hotspot):**
   - Max offscreen buffer: `160–192px` desktop / `128px` mobile.
   - Throttled texture rotation: `22fps` desktop / `15fps` mobile (orbital position drift stays `60fps`).
   - **Round-robin limit:** recompute **at most 1 planet buffer per frame**.
   - Freeze buffer recomputation during Landing / Takeoff / Transfer animations.
5. **Local compressed assets only:** `1024×512` WebP planet maps in `public/textures/` (`~30–60 KB` each) — **no external fallback CDN URLs** (avoids CORS failures, broken third-party mirrors, and 8s timeouts).
6. **Zero-cost idle / hidden / reduced-motion:**
   - Pause `requestAnimationFrame` completely when `document.hidden` is true.
   - On `prefers-reduced-motion: reduce`, freeze idle drift and render only on scroll/resize.
   - Read scroll position inside refs — **0 React re-renders** driven by the background during scroll.
7. **Lazy-mount every landing site (`React.lazy`):** Only the planet you're currently landed on is mounted in the DOM; every other section costs `0ms`.
8. **Optional auto-degrade safety valve:** If rolling frame time consistently dips below ~40fps on a low-power laptop, quietly step down sparkle sprites and planet buffer resolution to stay fluid.

### Performance Rules for Every Section Team (`About`, `Events`, `Team`, `Gallery`)
- **Animate ONLY `transform` and `opacity`.** Never animate `top`, `left`, `width`, `height`, `filter: blur()`, or `drop-shadow()`.
- **No huge blur orbs** (`blur-[80px+]`) or full-screen `backdrop-filter`.
- **Card `backdrop-filter` max `8px`** (use translucent dark obsidian `rgba(4, 6, 14, 0.78)` + `1px` hairline border `rgba(255, 255, 255, 0.1)`).
- **WebP images only** (`sharp` is installed in `devDependencies`). Always set explicit `width`/`height`, `loading="lazy"`, and `decoding="async"` on below-the-fold images.
- **No extra WebGL contexts or background `<canvas>` loops** inside a section without coordinating with the Background team.
- **Clean up listeners, timers, and animations on unmount** (important because landing sites mount/unmount as users fly between planets).
- **Honor `prefers-reduced-motion`.**

---

## 6. Pre-Merge Verification Checklist

Before handing off any planet landing site or background change:

- [ ] **Lint passes:** `npm run lint`
- [ ] **Build passes:** `npm run build`
- [ ] **Roster check (if Team data changed):** `npm run roster:check`
- [ ] **Sky & seam check:** Top ~70–80% is transparent; horizon blends seamlessly into `#020308` with no straight cut lines or mismatched blacks
- [ ] **No duplicate chrome:** No custom navbar, cursor, starfield, or extra Take Off / Land buttons inside a section
- [ ] **4× CPU throttle test:** Record a Chrome DevTools **Performance** trace with **4× CPU throttling** on desktop + mobile viewport — confirm smooth ~60fps, minimal Paint/GPU cost, and no long tasks `> 50ms`
- [ ] **Reduced motion tested:** Enable "Reduce motion" in OS / DevTools and verify transitions & idle animations calm down cleanly
- [ ] **Clean assets:** WebP only, no backup folders in `public/`, no `astral-source.zip` or secrets committed
