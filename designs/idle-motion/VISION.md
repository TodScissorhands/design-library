# Idle motion: vision and inspiration

The specification is in [DESIGN.md](DESIGN.md).

## Vision

**An empty screen should feel like a quiet room.** When no document is open, a reader usually shows a logo or a list. This shows something slow to look at, and stops when nobody is looking.

- **Alive.** It moves all the time, like water or air. Nothing advances in steps: a beat makes people count.
- **Quiet.** One metal, low contrast, and no text on the art.
- **Cheap.** It draws at most 30 frames a second and rests after three minutes.

## Inspirations

| Reference | What was taken | What was left out |
|---|---|---|
| [Flow Fields, Tyler Hobbs](https://www.tylerxhobbs.com/words/flow-fields) | Even spacing, varied lengths and widths; the shape of Hair | A finished still as the only result |
| [webgl-wind](https://github.com/mapbox/webgl-wind) and [earth](https://github.com/cambecc/earth) | Particles with fading trails, behind Streaks and Hair | The weather data and the map |
| [Domain warping, Inigo Quilez](https://iquilezles.org/articles/warp/) | The field behind Living contours | Its colours |
| Ned Kahn's wind walls | A wall of small hinged plates, for Wind and the other plate scenes | A real building |
| Brushed metal | Ten ramps, from a light glint to a dark ground | A moving sheen: tried and removed |

## Development of the design

1. **Stills.** A flow field was drawn once and held. The picture was liked, but it did not move.
2. **Overlays.** Glints, ripples and a tide were laid over the still, and rejected.
3. **Moving lines.** Particles with trails gave Streaks and Hair. Evolving contour lines gave Living contours, which became the default.
4. **Metals.** Purple, green and paper themes were replaced by metal ramps.
5. **Metal art.** A hexagon wall felt frame by frame. Wind on metal plates did not, and four more rounds followed from it.

## Applying the approach elsewhere

Keep the slow, even movement, the single ramp and the stop. The ramps and the choice of style can change freely.
