# Idle motion

Fifteen generative styles in ten metal colours, for an idle or empty screen.

**Source:** [TodScissorhands/clio](https://github.com/TodScissorhands/clio), `experimental/motion` at `695043a`, with the newer idle module from `master` at `cc68bc1`, 31 December 2026. The metal art comes from its preview page of 26 December. **Status:** complete. Clio uses three of the line styles and five of the colours.

## Rules

1. **It flows.** No beat, no steps, no sudden change.
2. **One metal at a time.** Dark ground, soft lines and a rare glint.
3. **No text on the art**, and no reaction to the pointer beyond waking.
4. **The window looks onto a fixed scene.** Resizing shows more or less of it and never restarts it.
5. **It stops.** After three minutes without input it eases to rest and draws nothing. A hidden page draws nothing.
6. **Reduced motion means a still picture.**

## Line styles

`source/src/ambient/idle/`, mounted with `mountIdleScreen`.

| Living contours, `contours` | Streaks, `streaks` |
|---|---|
| ![](images/contours-steel.jpg) | ![](images/streaks-bronze.jpg) |
| Contour lines of a drifting terrain. Clio's default | Short light trails on a looping current. Left Clio before v0.1 and is kept here |

| Hair, `hair` | Dense flow, `dense` |
|---|---|
| ![](images/hair-copper.jpg) | ![](images/dense-silver.jpg) |
| Long, soft strands on a broad current | A still of fine streamlines. Also shown without WebGL and under reduced motion |

Streaks and Hair are both particles with fading trails, each with its own look, field and renderer: `streaks.ts`, `field.ts` and `windGl.ts`; `hair.ts`, `hairField.ts` and `hairGl.ts`.

Hair was changed on 31 December 2026, because new hairs popped up as bright dots and the current pushed hairs together into one bright line. Hairs now fade in while they move and fade out before they go. The current is the curl of a potential, so hairs stay evenly spread, and it is placed so that the left side sags in broad curves.

## Metal art

`source/src/metal-art/`, mounted with `mountMetalArt`. The plate scenes are a wall of small metal squares, and each scene only decides how far every plate has swung. None of it is in Clio yet.

| Wind, `wind` | Clouds, `clouds` | Close, `near` |
|---|---|---|
| ![](images/wind-steel.jpg) | ![](images/clouds-silver.jpg) | ![](images/near-titanium.jpg) |
| Gusts, curls and calm patches | Heaps that form and thin away | Starlings from close by |

| Dust, `dust` | Ashes, `ashes` | Rock, `rock` | Hall, `hall` |
|---|---|---|---|
| ![](images/dust-gold.jpg) | ![](images/ashes-copper.jpg) | ![](images/rock-bronze.jpg) | ![](images/hall-gold.jpg) |
| Motes in the light | Grains lifting into the dark | Folded stone. A still | A quiet hall. A still |

Those seven were picked for Clio. These four were not, and are kept:

| Whole sky, `wide` | Beach, `beach` | Ruffled, `ruffled` | Night sea, `night` |
|---|---|---|---|
| ![](images/wide-graphite.jpg) | ![](images/beach-brass.jpg) | ![](images/ruffled-aluminum.jpg) | ![](images/night-steel.jpg) |

## Colours

Each metal has four stops, light to dark. The last is the ground, lines run between the middle two, and about 2% of them catch the first.

| Metal | 1 | 2 | 3 | 4 | In Clio |
|---|---|---|---|---|---|
| Graphite, `graphite` | `#D3D5D8` | `#8A8E93` | `#3A3E43` | `#040507` | Yes |
| **Steel**, `steel` | `#D6DEE6` | `#8E9CAB` | `#4D5A68` | `#18202A` | Default |
| Titanium, `titanium` | `#E3E1DD` | `#ABA7A1` | `#686863` | `#282926` | No |
| Bronze, `bronze` | `#EBCFA8` | `#BD8A55` | `#7A4F2A` | `#2C190B` | Yes |
| Aluminum, `aluminum` | `#E6EDF4` | `#AFBDCB` | `#6E7E8F` | `#2A3441` | No |
| Silver, `silver` | `#FAFAFA` | `#CDCDCE` | `#8B8B8E` | `#2F2F32` | Yes |
| Platinum, `platinum` | `#F5F1E9` | `#D8CDBD` | `#A69884` | `#5C5040` | No |
| Gold, `gold` | `#F6E7B8` | `#DDB866` | `#A87B2C` | `#4A3210` | No |
| Brass, `brass` | `#ECE2B6` | `#C9B26A` | `#8C7535` | `#3B3014` | No |
| Copper, `copper` | `#F4CDB6` | `#D98B62` | `#9C4F2E` | `#3E1A0D` | Yes |

Steps between stops are mixed in OKLCH, so lightness and hue change evenly.

## Motion and accessibility

| Event | Line styles | Metal art |
|---|---|---|
| Frame rate | 30 a second at most (`maxFps`) | The same |
| No input for 3 minutes (`settleMs`) | Eases to rest over 4 s | The same |
| `wake()` | Eases back in over 1.5 s | The same |
| Window loses focus | Rests after 30 s | Keeps the 3 minutes |
| Page hidden | Stops at once | The same |
| On battery, where the browser reports it | Stops | Keeps running |
| Change of style | 400 ms crossfade | The same |
| Reduced motion | Dense flow, with instant changes | One frame, with instant changes |

The art is `aria-hidden`, takes no pointer events and listens for no input. The page calls `wake()`.

## Adding a style

- **A particle look:** return a `StreamLook` from a function in `streaks.ts`, then add its id in `options.ts`, `index.ts` and `layers.ts`.
- **A plate or full-screen scene:** add a maker to `ARTS` in `arts.js`. It returns `step(dt)` and `draw(t, env)`; add `still: true` if it is drawn once.
- **A metal:** add four stops to `METAL_RAMPS` in `source/src/ambient/core/themes.ts`.

Then run `bun run build:starter`.

## Only in the lab

`source/motion-lab.html` also has a sparse flow field, topography, still flow curves after Hobbs, ASCII rendering, a full metal ramp with a sheen, Canvas 2D particles, and image and video loops.

## Rejected alternatives

| Dropped | Reason |
|---|---|
| Currents, ripples and a tide over a still | They read as effects on a picture, not as moving art. Their code was not kept |
| The moving sheen | Not wanted once seen |
| Purple, green, paper and black-and-white themes | Metal ramps are calmer |
| The hexagon wall (`archive/hexagon-wall/`) | It felt frame by frame |
| Marbled paper, etching, slime mould, sand on a plate, a page as cloth (`archive/round-2/`) | Only Wind and Sand were taken further |
| Rain, dunes, desert, tremor, swell, foam and falling sand (`archive/round-3/`, `archive/round-4/`) | Dropped when later rounds were compared |

## Licensing and limitations

- AGPL-3.0-only, with ISC and MIT parts listed in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
- The line styles were tested in WebKitGTK on Linux. The metal art and this starter were tested only in Chromium with software rendering, so their speed on a real graphics card is not known. Safari, Firefox and phones are untested.
- `source/docs/MOTION-GENERATIVE-ART.md` describes the project as of 11 December 2026.
