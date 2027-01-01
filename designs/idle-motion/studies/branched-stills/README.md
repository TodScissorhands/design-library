# Branched flow stills

1 January 2027. Made after the moving Branches piece didn't work out. Sasmit picked **Mist** and asked for a dark version. Studies, not in Clio. Open `index.html`.

| Still, 3840 x 2160 | Metal | What it is |
|---|---|---|
| **Mist** | Silver | Paths as ink on paper, the way Eric Heller prints them |
| **Mist, dark** | Graphite | The same paths, holding a little light on a dark ground |

Floor, Threshold and Passage were not chosen. Their recipes are still in `scenes.py`.

`trace.c` follows the paths, `scenes.py` holds each picture's ground, light and colour, `stills.py` runs them (needs gcc, Python, numpy and Pillow).

    python3 stills.py mist                                                  # quick look, 1280 x 720
    python3 stills.py mist --scale 1 --rays 12 --out stills --ext jpg       # full size, several minutes

Learned:
- Adding up millions of paths gives real half-tones between the bright edges. Lighting a few thousand as if they were wire does not.
- What made tries unnerving: an even web across the whole picture (reads as x-ray or spider web), one dark round hole (an eye), copper fans (muscle). What made them liminal: a large calm or empty part, one direction, and folds that start somewhere and fade.

Idea: Eric Heller's Transport series. No picture of his is used or copied here.
