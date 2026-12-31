# Generative art research notes

Research for Clio's idle screen, December 2026: references, methods and ideas, most of them not built. Section numbers are the original ones. The parts about page transitions and Clio's own project rules are left out. Artworks by others are linked, never included.

## 2. Ambient visual directions

### 2.1 Organic flow fields

Explore:

-   streamlines integrated through a 2D vector field;
-   magnetic curves around attractors;
-   woodgrain-like and fluid-current structures;
-   sparse eddies and asymmetrical compositions;
-   static cached paths versus slowly time-varying paths;
-   divergence-free curl noise only if it proves useful.

Avoid generic particle swarms and overly busy screensaver-like motion.
The goal is a deliberate composition, not motion for its own sake.

**Primary reading:** [Tyler Hobbs --- Flow
Fields](https://www.tylerxhobbs.com/words/flow-fields)

This is the strongest initial reference for the mathematical and
compositional treatment of streamlines. Study how grid resolution, curve
length, starting-point distribution and vector distortion affect the
final image. The useful lesson is not to stop at a default Perlin-noise
field.

**Interactive study:** [Perlin / curl-noise flow-field
exploration](https://evoluteur.github.io/flow-fields/)

**Technical paper:** [Bridson, Houriham & Nordenstam (2007), Curl-noise
for Procedural Fluid Flow](https://doi.org/10.1145/1276377.1276435)

The paper is a possible advanced reference for divergence-free
procedural velocity fields; it is not a requirement for the first
prototype.

### 2.2 Attractors and magnetic-like fields

A useful adjacent direction is a small number of interacting attractors
or vortices. This can create a more recognizable persistent character
than a uniformly noisy field.

Questions to explore:

-   one attractor versus two or three;
-   attraction, repulsion and counter-rotation;
-   whether paths should loop, pass through or wrap around a region;
-   how much of the canvas should remain quiet;
-   whether the composition should be centered or asymmetrical.

This is an exploratory visual direction, not a selected algorithm.

### 2.3 Typographic topography

Sample a continuous scalar field at fixed character cells. Map contour
bands, density, gradient magnitude or height to glyph choice and
opacity.

Candidate glyph vocabulary:

``` text
 . : - = + * # % @
```

Explore:

-   stable character cells rather than rapid glyph flicker;
-   calibrated glyph coverage rather than assuming a universal density
    order;
-   font and theme differences;
-   contour bands and sparse negative space;
-   a field that evolves slowly without making the grid visually
    unstable.

Useful references:

-   [ASCII Lab](https://github.com/Theovia/ascii-lab) --- study runtime
    glyph-atlas and luminance-to-character mapping techniques.
    Cursor-reactive portraits are not the target aesthetic. Check the
    repository license and implementation before reusing anything.
-   [The Coding Train](https://thecodingtrain.com/) --- educational
    creative-coding material, including procedural graphics and vector
    fields.
-   [D3 API](https://d3js.org/api)
-   [d3-contour](https://github.com/d3/d3-contour) --- useful for
    studying marching squares and contour extraction from scalar grids.
    Understand the algorithm before adding a dependency.

### 2.4 External artwork references

The following are existing works included as visual references. They are
linked to their source pages; the images are hosted by those sources and
may require an internet connection to display. Copyright remains with
the respective creators. These are for study and inspiration, not assets
to copy into Clio.

**Tyler Hobbs --- flow-field composition**

[Tyler Hobbs flow-field
artwork](https://cdn.sanity.io/images/6e7gp05s/production/949141f74bc33950e06633feab3755cfd34b157e-2000x2000.jpg?auto=format&fit=clip&q=85&w=3800)

Source and discussion: [Tyler Hobbs --- Flow
Fields](https://www.tylerxhobbs.com/words/flow-fields)

**Thomas Walker --- Topographic Typography (2014)**

[Thomas Walker topographic
typography](https://luc.devroye.org/ThomasWalker-TopographicTypography-2014.jpg)

Source reference: [Thomas Walker --- Topographic
Typography](https://luc.devroye.org/fonts-76217.html)

**Generative Ripple Typography --- Behance study**

[Generative ripple typography
study](https://mir-s3-cdn-cf.behance.net/project_modules/max_1200/757ef3110285241.5ff270ef0b9f2.jpg)

Source: [A Study ---
Behance](https://www.behance.net/gallery/110285241/A-Study)

### 2.5 Other optional visual studies

These are possible experiments, not separate features that all need to
be implemented:

-   flow fields combined with glyph-based contours;
-   interference fields;
-   strange attractors;
-   marching-squares isolines;
-   one seed slowly evolving instead of repeated short loops;
-   subtle grain or low-contrast density gradients;
-   centered versus asymmetrical compositions;
-   full-bleed versus island-like formations.

Terminal brutalism, ASCII architecture, mathematical interference
patterns and demoscene graphics are broad inspiration territories.
Kinetic typography was considered and explicitly rejected.

------------------------------------------------------------------------

## 9. Research links --- quick index

### Generative art

-   [Tyler Hobbs --- Flow
    Fields](https://www.tylerxhobbs.com/words/flow-fields)
-   [Interactive Perlin / curl-noise flow
    fields](https://evoluteur.github.io/flow-fields/)
-   [Curl-noise for Procedural Fluid Flow
    (2007)](https://doi.org/10.1145/1276377.1276435)
-   [The Coding Train](https://thecodingtrain.com/)

### Contours and glyph rendering

-   [D3 API](https://d3js.org/api)
-   [d3-contour](https://github.com/d3/d3-contour)
-   [ASCII Lab](https://github.com/Theovia/ascii-lab)

### Rendering

-   [Canvas
    API](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API)
-   [Optimizing
    Canvas](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas)

## 11. Keep it simple: guardrails for everything below

The ideas in sections 12--17 are meant to give the reading room more
character without turning Motion into a second product. They follow
five rules.

1.  **One engine, many looks.** A new idea must be one of these:
    -   a *parameter* of the existing flow generator (seed, palette,
        density, quiet areas);
    -   a *render style* for the lines it already produces (plotter,
        contour, hatching, dither);
    -   a *post-pass* on a finished still (paper, grain, ink);
    -   a *still source* that plugs into the existing stage, exactly
        like an image.

    Nothing new runs its own animation loop.
2.  **Expensive work makes stills; animation stays cheap.** Slow
    algorithms (reaction-diffusion, differential growth) run once, in
    small slices that fit the budget, and the result is cached. What
    moves on screen is cheap: drift, slow reveal, fade.
3.  **Budgets do not move.** 2 ms p95 and about 4 ms max per update,
    Canvas 2D, plain TS, CPU only, no new dependencies. If an idea
    cannot fit, it becomes a still or it is parked.
4.  **Few user-facing choices.** The reader picks a *source*, a *mood*
    (automatic or fixed) and *favourites*. Everything else is a seed plus
    a preset. No sliders on the final screen.
5.  **Local and private.** Nothing needs the network, an account, or
    the text of a book. Book-derived ideas use only the cover image and
    the book's ID, and can be turned off.

A practical test for each idea: render ten stills. If none of them is
better than the current flow output, drop the idea.

------------------------------------------------------------------------

## 12. Mood and palette

The default stays restrained and monochrome. "Mood" here means a quiet
*tint* on paper and ink, not a colourful palette.

### 12.1 A book's signature

Give each book its own seed: hash the book's canonical ID into a
number and use it as the flow generator's seed. The idle screen after
closing a book then shows *that book's* field. Reopening the same book
later shows the same family of shapes, which makes the room feel
personal without any extra UI.

This is the simplest idea in the pack: one hash function and one line
where the seed is chosen.

### 12.2 Colour from the last-read cover

Take two or three colours from the cover of the last-read book and use
them as an ink tint.

How it could work, in plain steps:

1.  Find the cover. In EPUB 3 the cover is the manifest item whose
    `properties` contains `cover-image` (see the DAISY knowledge base
    link below). For a PDF, use a small render of the first page.
2.  Draw it into a tiny canvas, around 32 × 32 pixels, and read the
    pixels back.
3.  Group similar colours (a few rounds of a simple k-means, or a
    median cut) and keep the two or three biggest groups.
4.  Convert them to OKLCH, a colour space where "lightness" matches
    what the eye sees. Then *clamp*: low chroma (muted), and lightness
    pushed into the range the current theme allows. This step is what
    keeps a bright red cover from turning the room into a poster.
5.  Store just the resulting colours next to the book ID.

Use the colours for ink (and maybe a barely visible paper tint), never
for fills.

References:

-   [Björn Ottosson --- A perceptual color space for image processing
    (Oklab)](https://bottosson.github.io/posts/oklab/) --- why OKLab and
    OKLCH make "same lightness, different hue" actually look the same.
-   [Tyler Hobbs --- Working with Color in Generative
    Art](https://www.tylerxhobbs.com/words/working-with-color-in-generative-art)
    --- think in hue/saturation/brightness, add small controlled
    variation, and treat a palette as weighted probabilities.
-   [Inigo Quilez --- Palettes](https://iquilezles.org/articles/palettes)
    --- a whole smooth palette from one cosine formula. Useful for
    gentle gradients along a line, if those are ever wanted.
-   [DAISY Knowledge Base --- Cover](https://kb.daisy.org/publishing/docs/epub/cover.html)
    --- how EPUB 3 marks its cover image.

### 12.3 Time of day and season

Let the room drift with the local clock, slowly and subtly:

-   evening and night: slightly warmer paper, lower ink contrast;
-   morning: cooler and a little brighter;
-   season: changes the *seed family* or density a little (for example,
    a few more vortices in winter), not the colours.

Use fixed hour bands from the system clock. Real sunrise and sunset
times need the person's location, which is a privacy cost for a small
gain, so leave them out by default. If they are ever wanted,
[SunCalc](https://github.com/mourner/suncalc) shows the maths (BSD-2
licence); study it rather than adding it as a dependency.

------------------------------------------------------------------------

## 13. Render styles for the lines you already have

The flow generator already produces a list of polylines. Each style
below is just a different way of *drawing* those lines, so they are
cheap to try and easy to remove.

### 13.1 Evenly spaced streamlines

The single biggest improvement to the look of flow fields is keeping
lines a set distance apart. New lines start in empty space and stop
when they get too close to an existing line. The result reads like a
drawing instead of a tangle.

Let the separation distance vary with a field (wider in the quiet
areas, tighter near attractors). That gives density and negative space
from one rule.

-   [Jobard & Lefer (1997) --- Creating Evenly-Spaced Streamlines of
    Arbitrary
    Density](https://www.cg.tuwien.ac.at/courses/Visualisierung1/2015W/exercises/Streamlines_Jobard&Lefer.pdf)
    --- the classic paper. It uses a coarse grid to check distances
    quickly, which fits the budget well.
-   [Mike Bostock --- Bridson's
    Algorithm](https://observablehq.com/@mbostock/poisson-disc-distribution)
    --- Poisson-disc sampling: well spread, natural-looking starting
    points for lines.

### 13.2 Pen-plotter style

Draw every line at one weight, fully opaque, with round caps, as if a
pen plotter made it. A small wobble along the line and occasional
"pen lifts" help. The look is restrained and fits terminal brutalism
well.

It also gives a natural animation for free: **draw the still slowly,
line by line, as a plotter would**. Each update draws a few more
segments, so the cost per frame is tiny and the room changes over
minutes. When the drawing is done, it simply rests.

-   [Michael Fogleman --- Pen Plotter Programming: The
    Basics](https://medium.com/@fogleman/pen-plotter-programming-the-basics-ec0407ab5929)
    --- ordering paths, joining endpoints and simplifying lines. The
    ordering ideas also decide a pleasing *drawing order* on screen.
-   [Making art with a plotter
    (mewo2)](https://mewo2.com/notes/plotter/) --- a practical,
    honest account of plotter art.
-   [Golan Levin --- Drawing with Machines (CMU
    course)](https://github.com/golanlevin/DrawingWithMachines) ---
    course material and a long reading list.
-   [Vera Molnár](https://en.wikipedia.org/wiki/Vera_Moln%C3%A1r) ---
    a pioneer of plotter-era computer art. Her work is a good lesson in
    restraint: simple rules, small disorder, lots of space.

### 13.3 Contours and isolines

With attractors in place, the field has a natural "height": the
potential around each attractor. Marching squares turns a height grid
into contour lines, like a topographic map. Draw a few widely spaced
contours as thin lines, alone or under the flow lines.

This also helps the ASCII mode (section 2.3): contour bands tell the
glyph renderer *where* to put direction glyphs and where to leave
blank space, which is the tuning it currently needs.

-   [Marching squares
    (Wikipedia)](https://en.wikipedia.org/wiki/Marching_squares) ---
    the algorithm in plain terms. The `d3-contour` link in section 2.3
    is a good second reading; write the small version in plain TS
    rather than adding the dependency.

### 13.4 Hatching

Fill dark areas with short parallel strokes, like an engraving. The
stroke angle can follow the flow field; the stroke spacing follows a
darkness value; the darkest band gets a second, crossing set
(cross-hatching). It is rendered once per still, so it costs nothing
per frame.

### 13.5 Dither

For the terminal-brutalist side: take a smooth tonal field (for example
the attractor potential) and turn it into one-bit pixels on a coarse
grid with ordered (Bayer) dithering. It pairs well with the ASCII mode
and looks good as a still.

-   [Ordered dithering
    (Wikipedia)](https://en.wikipedia.org/wiki/Ordered_dithering)

------------------------------------------------------------------------

## 14. Paper, ink and grain

A finished still looks far better with a little material quality. All
of this is a **post-pass rendered once**, so the per-frame cost is
zero.

-   **Paper.** A faint, low-frequency noise texture rendered once into
    a small offscreen canvas and scaled up. Optionally a few long,
    very faint fibres, and an extremely light vignette.
-   **Ink.** Slight opacity variation along each stroke, a little
    darker where a line starts and ends (as if ink pooled), and line
    weight that thins where the line is "fast" (long straight runs).
-   **Grain.** Static, never animated. Animated grain looks like TV
    noise and becomes tiring.
-   **Theme-aware.** On a dark theme the paper is near-black and the
    lines are pale, like chalk or a blueprint, rather than an inverted
    light theme.

Keep every effect near the edge of visibility. If a screenshot shows
the texture at first glance, it is too strong.

------------------------------------------------------------------------

## 15. Growth stills: reaction-diffusion and differential growth

These are the two most striking "organic" algorithms that fit the
reading room. Both are separate engines, so per guardrail 1 they enter
only as **still sources**: they compute in slices, cache the result,
and the stage shows it like an image. Try at most one first.

### 15.1 Reaction-diffusion (Gray-Scott)

Two simulated chemicals spread and react on a grid. Two numbers, *feed*
and *kill*, decide the pattern: spots, stripes, mazes, coral and
fingerprint-like shapes.

-   Run it on a small grid (for example 256 × 160), a few steps per
    update, until it settles. That can take a minute or two, which is
    fine for a room that changes over minutes.
-   Render once: threshold the result into contour lines (13.3) or
    dither it (13.5) rather than showing raw greys.
-   An interesting combination: let the flow field bend the pattern so
    stripes follow the streamlines.

References:

-   [Karl Sims --- Reaction-Diffusion
    Tutorial](https://karlsims.com/rd.html) --- the clearest plain
    explanation, with the equations and good parameter values.
-   [Robert Munafo --- Gray-Scott pattern
    gallery](https://mrob.com/pub/comp/xmorphia/index.html) --- a map
    of what each feed/kill pair produces. Useful for picking two or
    three presets and ignoring the rest.

### 15.2 Differential growth

A closed line grows: new points are inserted along it, each point
keeps a comfortable distance from its neighbours and pushes away from
nearby parts of the line. The line folds into shapes like brain coral
or the edge of a lettuce leaf.

The growth itself is a natural slow animation, and it fits the
budget if the node count is capped (a few thousand points, with a
coarse grid for neighbour lookups). When it hits the cap, it freezes
into a still.

References:

-   [Anders Hoff (inconvergent) --- Differential
    Line](https://inconvergent.net/generative/differential-line) ---
    the algorithm in a few sentences, from an artist who works in
    plotter-like line art.
-   [Jason Webb --- Morphogenesis
    Resources](https://github.com/jasonwebb/morphogenesis-resources) ---
    a large, well-organised list of growth algorithms, papers and code.

------------------------------------------------------------------------

## 16. Seed gallery and favourites

The person's own room should be made of compositions they chose.

-   A composition is a tiny record: generator, generator version, seed,
    preset (and optionally the mood tint). Saving a favourite saves
    that record, a few bytes, never an image.
-   **Store the generator version with the seed.** Without it, a later
    tweak to the generator silently changes every saved favourite.
    Either keep old versions runnable or accept that old favourites
    re-render differently, and decide which on purpose.
-   While the room is showing, one keyboard shortcut means "keep this
    one". No visible button.
-   The idle screen can rotate through favourites ("my room") or try a
    new seed ("surprise me").
-   A small gallery can show thumbnails rendered lazily at low
    resolution only when it is opened. It should live inside existing
    settings, not as a new Index root command (section 6 keeps the six
    root commands).
-   Optional and cheap: "save this still as PNG", for a wallpaper.

Everything here depends on the generator being fully deterministic: a
seeded random number generator and no use of `Math.random()` or the
clock inside the generator itself.

------------------------------------------------------------------------

## 17. Easing into the book

When a book opens, the room should step aside rather than perform.
Text is not animated (section 3 and section 6 still apply). Two calm
options:

1.  **Recede.** The generator stops, and the art fades toward the
    paper colour over roughly 300--600 ms while the page appears.
2.  **Clear a space.** The quiet area of the field widens from the
    centre toward the page rectangle, as if making room for the page,
    then the page appears in that space.

Rules:

-   Section 4 applies in full. Opening a book never waits for the
    effect; a fast open skips it; any new navigation cancels it.
-   Reduced motion: instant switch.
-   On closing the book, the room returns with the same seed, perhaps
    a little later in its slow evolution, so it feels continuous.
-   Check one technical limit first: the EPUB reader is a separate
    native webview, so the main window's canvas probably cannot
    alpha-blend with it. If so, the handoff is "fade art to paper
    colour, then show the reader", not a true crossfade.

Do this only after Motion is integrated into Core.

------------------------------------------------------------------------

## 18. Shortlist and suggested order

Ranked by how much it improves the look, against effort and fit with
the budgets.

  -----------------------------------------------------------------------------------
  \#   Idea                          Look     Effort       Budget fit     Notes
  ---- ----------------------------- -------- ------------ -------------- -----------
  1    Paper, ink and grain (14)     High     Low          Free (once)    Improves
                                                                          every
                                                                          source

  2    Evenly spaced streamlines     High     Low--med     Good           Biggest
       (13.1)                                                             single
                                                                          gain for
                                                                          flow

  3    Plotter style + slow          High     Low          Very good      Gives
       "plotting" reveal (13.2)                                           calm
                                                                          motion for
                                                                          free

  4    Book signature seed (12.1)    Medium   Very low     Free           Makes the
                                                                          room
                                                                          personal

  5    Favourites with versioned     Medium   Low--med     Free           Needs
       seeds (16)                                                         determinism

  6    Contours from attractors      Med--hi  Medium       Good           Also fixes
       (13.3)                                                             ASCII mode

  7    Cover colour tint (12.2)      Medium   Medium       Free (once)    PDF/EPUB
                                                                          cover
                                                                          lookup

  8    Time-of-day drift (12.3)      Subtle   Low          Free           No
                                                                          location

  9    Reaction-diffusion still      High     Medium       Sliced         One or two
       (15.1)                                                             presets

  10   Hatching / dither (13.4--5)   Medium   Low--med     Free (once)    Style
                                                                          variants

  11   Ease into the book (17)       High     Medium       Cheap          After Core
                                                                          integration

  12   Differential growth (15.2)    High     Med--high    Capped         Try after
                                                                          RD
  -----------------------------------------------------------------------------------

Suggested passes, each small enough to judge as stills:

1.  **Pass A --- "a better drawing":** evenly spaced streamlines,
    plotter style with slow reveal, paper/ink/grain. All three are
    render changes on the existing generator.
2.  **Pass B --- "my room":** book signature seed, favourites with
    versioned seeds, then cover tint and time-of-day drift.
3.  **Pass C --- "one new still":** contours for the ASCII mode, then
    one reaction-diffusion preset as a still source.
4.  **Later:** easing into the book after Core integration;
    differential growth only if Pass C proves the still-source path.

**Parked** (interesting, but not now): space-colonization branching,
strange-attractor plots, watercolour simulation, the faint
behind-the-page background, location-based sun times, and anything
that reacts to the pointer.

------------------------------------------------------------------------

## 19. Research links --- addendum index

### Mood and colour

-   [Oklab (Björn Ottosson)](https://bottosson.github.io/posts/oklab/)
-   [Working with Color in Generative Art (Tyler
    Hobbs)](https://www.tylerxhobbs.com/words/working-with-color-in-generative-art)
-   [Palettes (Inigo Quilez)](https://iquilezles.org/articles/palettes)
-   [EPUB cover image (DAISY Knowledge
    Base)](https://kb.daisy.org/publishing/docs/epub/cover.html)
-   [SunCalc](https://github.com/mourner/suncalc) --- reference only

### Line styles

-   [Jobard & Lefer --- Evenly-Spaced
    Streamlines](https://www.cg.tuwien.ac.at/courses/Visualisierung1/2015W/exercises/Streamlines_Jobard&Lefer.pdf)
-   [Bridson's Algorithm (Mike
    Bostock)](https://observablehq.com/@mbostock/poisson-disc-distribution)
-   [Marching squares](https://en.wikipedia.org/wiki/Marching_squares)
-   [Ordered dithering](https://en.wikipedia.org/wiki/Ordered_dithering)

### Plotter aesthetics

-   [Pen Plotter Programming: The Basics (Michael
    Fogleman)](https://medium.com/@fogleman/pen-plotter-programming-the-basics-ec0407ab5929)
-   [Making art with a plotter](https://mewo2.com/notes/plotter/)
-   [Drawing with Machines (Golan
    Levin)](https://github.com/golanlevin/DrawingWithMachines)
-   [Vera Molnár](https://en.wikipedia.org/wiki/Vera_Moln%C3%A1r)

### Growth

-   [Reaction-Diffusion Tutorial (Karl
    Sims)](https://karlsims.com/rd.html)
-   [Gray-Scott pattern gallery (Robert
    Munafo)](https://mrob.com/pub/comp/xmorphia/index.html)
-   [Differential Line
    (inconvergent)](https://inconvergent.net/generative/differential-line)
-   [Morphogenesis Resources (Jason
    Webb)](https://github.com/jasonwebb/morphogenesis-resources)

As in section 2.4: these are for study. Do not copy artworks or code
into Clio; check licences before adapting any implementation detail.

------------------------------------------------------------------------

## 20. Motion track: references for moving flow art (added 2026-12-09)

Two tracks now run side by side:

-   **Stills track.** Follows Tyler Hobbs' *Flow Fields* article
    strictly (sections 2.1 and 13). Nothing below changes it.
-   **Motion track.** The idle screen *moves*, slowly, like water. This
    section collects references for that, beyond Hobbs (whose article is
    about stills only).

The budget is the same as section 11: Canvas 2D, CPU only, plain TS, no
new dependencies, about 2 ms p95 per update at 10--15 updates per
second, at 1x on roughly 1848x983, and paused when unseen. Each mode
plugs into the existing stage loop; none runs its own loop.

One rule of thumb drives most of the cost notes: **touching every pixel
at full resolution is too slow on the CPU** (1848x983 is about 1.8
million pixels). Per-pixel effects must run on a smaller grid (half or a
quarter size) and be scaled up. That is fine for soft things (light,
shading, water texture) and bad for the fine lines themselves, which
blur when scaled.

### 20.1 Ranked references

1.  **Wind map particles --- Vladimir Agafonkin, [How I built a wind map
    with WebGL](https://blog.mapbox.com/how-i-built-a-wind-map-with-webgl-b63022b5537f)**,
    based on Cameron Beccario's [earth](https://github.com/cambecc/earth)
    (MIT). Code: [mapbox/webgl-wind](https://github.com/mapbox/webgl-wind)
    (ISC).
    *Technique:* particles move along the field; each frame the previous
    frame is dimmed slightly, so each particle leaves a fading tail.
    Particles are reset at random, more often where the flow is fast, so
    no area goes empty. The older Canvas 2D version used about 5,000
    particles.
    *In Clio:* this is our **currents** mode. Instead of free particles,
    short "glints" of light travel along the streamlines we already
    cached, over the finished still. Calm, like light on moving water.
    *Cost:* the cheapest mode if we avoid full-screen work. Dimming the
    whole screen every update (their method) is a full-screen blit and
    may blow the budget in WebKitGTK. Safer: redraw only the small boxes
    around each glint from the cached still ("dirty rectangles"). A few
    hundred glints should fit. Measure.

2.  **Image Based Flow Visualization (IBFV) --- Jarke van Wijk, 2002,
    [project page](https://vanwijk.win.tue.nl/ibfv/)** (paper DOI
    [10.1145/566654.566646](https://doi.org/10.1145/566654.566646);
    sample C code, no licence stated, so read only).
    *Technique:* each frame = the previous frame, pushed a little along
    the field, blended with a small amount of fresh noise. The result is
    a soft, streaky texture that flows forever, like the surface of a
    river.
    *In Clio:* a **tide** layer: a faint moving water texture under (or
    instead of) the lines, in the theme's ink colour.
    *Cost:* one lookup per pixel per update. At quarter size (about
    462x246, 114k pixels) this is roughly 1 ms in typed arrays, plus one
    scaled `drawImage`. Soft texture survives the upscale. Good fit.

3.  **2D water ripples --- Hugo Elias' algorithm**, explained in
    [Building the realistic water ripples sample
    (Microsoft)](https://learn.microsoft.com/en-us/archive/blogs/nikola/building-the-reallistic-water-ripples-sample-in-silverlight)
    and the [HTML5 water ripples demo
    (29a.ch)](https://29a.ch/2010/10/23/html5-water-ripples-demo) (no
    licence stated; the algorithm itself is public and simple).
    *Technique:* two height grids. New height = (sum of the 4
    neighbours of the current grid) / 2 minus the old height, times a
    damping factor (about 0.94--0.99). Swap. The height slope gives
    light and shade.
    *In Clio:* our **ripple** mode. Every few seconds a slow drop lands
    somewhere; rings spread through the art and fade. Calm if drops are
    rare and damping is high.
    *Cost:* the grid update at quarter size is well under 1 ms. The
    catch is the drawing: bending ("refracting") the fine lines needs
    full-size pixel work, which is too slow. So draw the ripple as a
    soft **light/shade overlay** at quarter size over the still (blur is
    fine for light), not as a refraction. When the water is flat, stop
    updating: cost drops to zero.

4.  **Flow-map texture distortion --- [Catlike Coding: Texture
    Distortion](https://catlikecoding.com/unity/tutorials/flow/texture-distortion/)**
    (tutorial, no code licence stated).
    *Technique:* slide a picture along a direction map, and hide the
    loop point by crossfading two copies half a cycle apart. This is how
    games make rivers flow.
    *In Clio:* would make the finished still itself look like it is
    flowing. Beautiful, but it is per-pixel at full size.
    *Cost:* too slow on the CPU at full size. **WebGL-only option**:
    keep for a later GPU path once we know WebGL works on the user's
    machine.

5.  **Stable fluids --- Jos Stam, [Real-Time Fluid Dynamics for
    Games](https://www.research.autodesk.com/publications/real-time-fluid-dynamics-for-games/)
    (2003, paper with full C code)**. Live JS demo:
    [canvas-fluid-solver](https://topaz1008.github.io/canvas-fluid-solver)
    (no licence stated, read only). Stam's original method had a patent
    that has, to our understanding, expired; we would write our own
    version from the paper anyway.
    *Technique:* a small grid of real fluid: velocity is carried along
    by itself, then "projected" so it swirls without compressing.
    *In Clio:* a real fluid as the **drift** source: the field slowly
    churns like water, and the cached lines are retraced from it in
    slices, or the glints of mode 1 ride on it.
    *Cost:* on a coarse grid (about 96x52) a step is a fraction of a
    millisecond. The expensive part is retracing lines, which we
    already slice. Medium effort; second wave.

6.  **Domain warping --- Inigo Quilez,
    [Warp](https://iquilezles.org/articles/warp)** (article; code lives
    on Shadertoy, check each shader's licence, default is CC BY-NC-SA,
    so read only).
    *Technique:* feed noise into noise: f(p + h(p)). Add time and the
    shapes swirl like smoke or marble.
    *In Clio:* the cheap alternative to item 5 for **drift**: warp the
    field's angle by a slowly moving noise, sampled only on the coarse
    field grid.
    *Cost:* tiny on the field grid; again the retrace is the cost.

7.  **Perfect loops --- Etienne Jacob, [Noise loop / noise
    propagation](http://bleuje.com/tutorial3/)** (tutorial, "©
    Etienne Jacob", no open licence; his GIFs are art, do not copy).
    *Technique:* walk around a circle in noise space so time loops
    exactly, and offset the loop per position so the motion travels
    across the screen like a wave.
    *In Clio:* not a mode on its own. Use it to drive the timing of the
    other modes (glint phase, drop timing, warp time) so the room can
    run for hours without drifting into a different look.
    *Cost:* free.

8.  **Field playground --- Andrei Kashcha,
    [fieldplay](https://github.com/anvaka/fieldplay)** (MIT, WebGL).
    *Technique:* type a vector field formula, watch thousands of
    particles flow through it.
    *In Clio:* not for shipping. A quick way to try field formulas
    (vortex pairs, attractors, waves) by eye before coding them in the
    lab.

9.  **Line integral convolution (LIC) --- [Playing with line integral
    convolutions
    (philogb)](https://philogb.github.io/blog/2012/08/14/playing-with-line-integral-convolutions)**;
    background on
    [Wikipedia](https://en.wikipedia.org/wiki/Line_integral_convolution).
    *Technique:* smear noise along the streamlines, giving a
    "combed sand" or "iron filings" texture; the animated version is
    the advection idea of item 2.
    *In Clio:* a still render style (like section 13) that pairs with
    the tide layer.
    *Cost:* classic LIC is slow per pixel: still only, sliced and cached.

### 20.2 What to prototype first

1.  **Currents** (item 1) with dirty-rectangle redraw. Cheapest, and it
    shows off the dense lines the user already loves.
2.  **Ripple as light** (item 3) at quarter size, rendered as a soft
    shade overlay, idle when the water is flat.
3.  **Tide** (item 2) at quarter size, as a faint moving texture under
    the lines.

**Drift** waits for the second wave: start with domain warping (item 6)
and move to stable fluids (item 5) only if the warp looks too smooth.
The flow-map distortion (item 4) belongs to a future WebGL path.

Same practical test as section 11: capture each mode on three seeds. If
it is not calmer and nicer than the still, drop it.

### 20.3 Links --- motion addendum

-   [How I built a wind map with WebGL (Agafonkin)](https://blog.mapbox.com/how-i-built-a-wind-map-with-webgl-b63022b5537f)
    · [cambecc/earth](https://github.com/cambecc/earth) (MIT)
    · [mapbox/webgl-wind](https://github.com/mapbox/webgl-wind) (ISC)
-   [Image Based Flow Visualization (van Wijk)](https://vanwijk.win.tue.nl/ibfv/)
-   [Water ripples sample (Microsoft archive)](https://learn.microsoft.com/en-us/archive/blogs/nikola/building-the-reallistic-water-ripples-sample-in-silverlight)
    · [HTML5 water ripples (29a.ch)](https://29a.ch/2010/10/23/html5-water-ripples-demo)
-   [Texture Distortion (Catlike Coding)](https://catlikecoding.com/unity/tutorials/flow/texture-distortion/)
-   [Real-Time Fluid Dynamics for Games (Stam)](https://www.research.autodesk.com/publications/real-time-fluid-dynamics-for-games/)
    · [canvas-fluid-solver demo](https://topaz1008.github.io/canvas-fluid-solver)
-   [Domain warping (Quilez)](https://iquilezles.org/articles/warp)
-   [Noise loop tutorial (Etienne Jacob)](http://bleuje.com/tutorial3/)
-   [fieldplay (anvaka)](https://github.com/anvaka/fieldplay) (MIT)
-   [Line integral convolutions (philogb)](https://philogb.github.io/blog/2012/08/14/playing-with-line-integral-convolutions)

As before: study only. Nothing here is copied into Clio; code without a
clear compatible licence is read for ideas, never pasted.
