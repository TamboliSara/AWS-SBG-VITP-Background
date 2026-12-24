# Planetary navigation integration

## Route and content map

| Orbit | Surface | World | Content |
| --- | --- | --- | --- |
| `/#home` | `/home` | Saturn | Engineering pillars in AboutTeaser |
| `/#about` | `/about` | Moon | Mission in AboutTeaser |
| `/#events` | `/events` | Mars | EventsSection and EventCalendarButton |
| `/#team` | `/team` | Earth | TeamSection with domain selectors |
| `/#gallery` | `/gallery` | Jupiter | GallerySection with a native image dialog |
| `/#join` | `/join`, `/apply` | Neptune | JoinPage and domain filters |

The root opens Saturn orbit. The old hashes `#pillars` and `#contact` select Saturn and Neptune. Production hosts must serve the SPA entry point at every surface path. The Vercel rewrites are in `vercel.json`. Keep real files under `/textures`, `/horizons`, `/gallery` and `/team-members` accessible without a rewrite.

## State and rendering

React Router stays mounted in App. Home reads the location and holds the selected world, transition phase and menu visibility in React. The flight ref carries continuous values between GSAP and the OGL renderer. Changing a route cancels the previous timeline. Wheel bursts are grouped using a 170 ms gap. Swipes require 38 pixels of vertical travel and a dominant vertical axis.

- **HUB** keeps the selected planet fixed. The starfield drifts and the two galaxies follow independent paths as their spiral arms rotate. Clicks outside controls create a ripple.
- **TRAVEL** moves along the shortest route through a cyclic list. The planet and story switch while transparent.
- **LANDING** locks input. The heading fades during the first 250 ms. The shader then centers and enlarges the sphere, fading into the horizon and title over the rest of the 2.45 s timeline for rocky worlds. Station arrivals fly past the planet and approach a docking port instead. Saturn takes 4.2 s and includes a bank over its rings and a seeded particle pass. Jupiter and Neptune take 3.1 s.
- **LANDED** restores document scrolling. The sky targets 12 FPS. Rocky worlds release the planet texture on landing. Station views retain one live planet behind the 3D observation window. During normal motion the texture is released once the vista scrolls fully out of view.
- **TAKEOFF** returns to the selected orbit in 1.55 s after a surface visit or 2.1 s when undocking. An in-app landing retains its originating history entry. A direct surface visit has no in-app orbit to pop, so Take Off, Undock and Escape navigate to the matching hash. Browser Back on a direct visit follows the browser's existing history.

Reduced motion uses a short state change with static frames. A missing or lost WebGL context uses CSS stars and a shaded texture inside the same planet button. The menu and gallery preview use native modal dialogs. Escape closes an open dialog first.

## Station geometry

The existing WebGL context renders the station after the sky and planet. The station module in src/components/space/station.js batches the solar wings, light strips, hollow docking collar and observation deck into one indexed mesh. A separate perspective camera follows the shared flight progress, aligning with the tunnel before crossing its entrance. Undocking reverses this path. Only the window and deck adapt to the aspect ratio so the approach collar stays circular.

Pointer movement shifts the camera slightly after docking. Labels, section content and controls remain in the DOM. Reduced motion skips the approach and disables pointer parallax. The mesh is created on the first station visit, reused on later visits and disposed with the renderer.

## Extending the experience

1. Add a record in `src/data/worlds.js` with a unique id, planet name, heading lines, intro, surface title, accent, spin speed and lazy React component. Use the rings flag for an inclined ring plane. Set station, approach and approachSeconds to enable an orbital visit, name its location and configure the button and timing. Order determines travel sequence and numbering.
2. Add a local equirectangular WebP at `public/textures/<lowercase planet>.webp` and a transparent ridge at `public/horizons/<id>.webp`. Keep the top clear for the shared sky. The sphere and ring extents derive from the measured .globe element in StoryChapters. Change grid sizing in Orbit.css, never by offsetting the shader independently.
3. Add the surface path to the host rewrites. Verify the dot row fits the narrowest viewport. Keep section content in normal document flow. Surface already supplies the main landmark, H1, Take Off control, footer and sky.
4. Update existing events in `src/data/events.js`. Preserve the IST date fields and registration URLs. Roster changes belong in TeamSection and must pass `npm run roster:check`. Gallery captions and image paths live in GallerySection.

## Artwork

The checked-in assets are ready for production. Rebuilding art is optional and separate from the Vite build.

- `node scripts/render-horizons.mjs` uses Sharp and seeded terrain to render the Moon texture and six 1920 × 480 transparent WebP horizons. Station WebPs provide fallback decks when WebGL is unavailable. The background renderer supplies all stars.
- `node scripts/generate-planet-textures.mjs` builds Earth from the [Natural Earth 1:110m land polygons](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_land.geojson), with procedural oceans, land shading, ice and clouds. The [Natural Earth terms](https://www.naturalearthdata.com/about/terms-of-use/) place the data in the public domain. Pass a local GeoJSON path as the first argument for an offline rebuild. The remaining planet maps come from the existing repository.

## Performance targets

| Profile | Resident stars | Galaxies | Nebula layers | DPR limit | Orbit FPS target |
| --- | ---: | ---: | ---: | ---: | ---: |
| Low | 1,300 | 1 | 1 | 0.75 | 24 |
| Medium | 2,450 | 2 | 1 | 1 | 30 |
| High | 3,200 | 2 | 2 | 1.5 | 60 |
| Ultra | 6,750 | 2 | 2 | 2 | 60 |

Particles uses five deterministic cells of 700 units each and a 2,800-unit visible depth. It caps the drawing buffer at three million pixels. The quality controller samples completed render calls over 3.5 seconds in the hub and waits 10 seconds after a change. The canvas exposes the current profile in `data-quality` and the latest sample in `data-fps`. These figures count render calls. They do not measure GPU presentation time. Hidden tabs, a modal navigation menu and idle reduced-motion views suspend background work.

## Verification

Build and preview locally. Check all six worlds at 320 × 568, 390 × 844, 740 × 360, 768 × 1024, 1024 × 768, 1280 × 800, 1366 × 768 and 1920 × 1080. Check both the sphere and the outer edge of Saturn’s rings. Test long wheel bursts, arrow keys, swipes, Enter, Escape, menu focus, gallery previews, landing from the root, direct paths, native scrolling, Back and Forward. Repeat with reduced motion and WebGL disabled.

For performance checks, count WebGL frames over elapsed time separately in orbit and on the surface. Verify a single canvas under .universe, one current planet texture in orbit and none after a rocky landing. Expect one active planet texture while docked with the planet visible. The cursor uses an independent 320 × 320 2D canvas. Compare post-GC JavaScript heap samples after repeated round trips. Process RAM and GPU memory require separate instrumentation.

Visual inspiration and original attribution remain with [ASTRAL](https://felipehdesign.com/labs/astral/) by [Felipe Henrique, Felipe H Design](https://felipehdesign.com/).
