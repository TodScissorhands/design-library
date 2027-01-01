# Branched flow stills

1 January 2027. Four still pictures at 3840 x 2160, made after the moving Branches piece didn't work out. Studies, not in Clio. Open `index.html`.

| Still | Metal | What it is |
|---|---|---|
| **Floor** | Graphite | The flow as a floor in perspective, running back to a horizon |
| **Mist** | Silver | Paths as ink on paper, the way Eric Heller prints them |
| **Threshold** | Steel | Even ground that becomes uneven further down |
| **Passage** | Bronze | Two sheets of flow with a gap between them |

`trace.c` follows the paths, `scenes.py` holds each picture's ground, light and colour, `stills.py` runs them (needs gcc, Python, numpy and Pillow).

    python3 stills.py floor                                                  # quick look, 1280 x 720
    python3 stills.py floor --scale 1 --rays 10 --out stills --ext jpg       # full size, several minutes

Learned:
- Adding up millions of paths gives real half-tones between the bright edges. Lighting a few thousand as if they were wire does not.
- What made tries unnerving: an even web across the whole picture (reads as x-ray or spider web), one dark round hole (an eye), copper fans (muscle). What made them liminal: a large calm or empty part, one direction, and folds that start somewhere and fade.

Idea: Eric Heller's Transport series. No picture of his is used or copied here.
