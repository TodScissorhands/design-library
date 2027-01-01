# Grand experiments, round three

1 January 2027. Two moving pieces and a still, made from the "grand" references. Studies, not finished styles, and not in Clio. Serve this folder over HTTP and open `index.html`; Storm loads files, so opening it straight from disk won't work.

| Piece | From | How it is made |
|---|---|---|
| **Storm** | Juno's picture of Jupiter | Two-dimensional turbulence with jets, in a worker. Three dyes ride that wind on the graphics card. They are cut into three cloud decks that shade each other, and a still sheet of fine texture is drawn through the same wind |
| **Dish** | The Belousov-Zhabotinsky reaction | The complex Ginzburg-Landau equation on a 384 x 240 grid, slowly stirred, six steps a second |
| **Salt** | Hopper crystals, by way of Plates | A still. Square terraces modelled in Blender and ray traced as one cloudy crystal (`salt-render.py`). One render holds three strengths of dye, and `salt-dye.py` turns it into any chemical's colour |

`delta.js` (Branches, moving branched flow) was dropped from the page. Sasmit wants branched flow as stills. `lattice.js` (Plates) is off the page too; it became Salt.

Storm is approved with the photo's colours and the six new ones, and no metallic ones.

Learned:

- In Dish, a negative number under `pow()` left hard black shapes, and darkening the spiral tips left holes. Every part of a picture that fills the window needs a colour of its own.
- Sharpening the dyes as they are carried turns cloud into agate after a minute or two. Keep the simulation soft and make the edges when drawing.
- Same-sized round swirls with soft rings look like a petri dish. Jets, calm areas and layers that cast shadows look like a planet.
- Left alone, the folds melt into a few great blobs. Two sets of swirls sliding past each other keep stirring the air, and its strength is topped up evenly. It was checked to sixteen minutes of simulated time: the folds stay, a little softer than at the start.
- Detail finer than the simulation can come from a fixed texture carried through two drifts that take turns.

To become Clio styles they still need a speed test on a real graphics card, settling after three minutes and the other rules in [DESIGN.md](../../DESIGN.md). Storm's world repeats every 2048 units across and 1024 down, which a very large window would show.

`juno-reference.jpg` is NASA/JPL-Caltech/SwRI/MSSS, processed by Kevin M. Gill, CC BY. It is only for comparison, and no piece uses it.
