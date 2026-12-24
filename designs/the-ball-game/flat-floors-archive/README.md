# Flat match floors: Turntable, Night mown and Lit glass

Saved on 24 December 2026. **Lit glass is the floor chosen for the game.** Sasmit would like all three as in-game options in a later version, so this keeps the other two ready.

Live copy: https://claude.ai/artifact/CxELB8yTET9D4jJL8r3Re6 (the files here work without it)

## What is in this folder

- `source/three-floors.html`: all three floors in one page with no build step and no libraries. Open it in a browser that has WebGL 2.
- `pictures/`: one picture of each, with cyan markings inside a white boundary.

The tilted 3D fields are separate, in `../tilted-field-archive/`.

## The floors

| Floor | `uField` | Shader function | What it does |
|---|---|---|---|
| Turntable | 0 | `turntable()` | Mown rings 34 units wide round the centre spot, with a brushed grain. A soft beam points at the ball |
| Lit glass | 1 | `glass()` | Frosted slabs of 75 × 85 units with dark joints. Grip dots every 7.5 units pick up light from the lines, ball and players |
| Night mown | 2 | `mown()` | Two sets of diagonal bands, 60 units wide, crossing into diamonds. Grass leaning away from the ball looks lighter, grass leaning towards it darker |

Each function takes the same four inputs and returns only the floor's colour: `p` (place on the pitch), `bd` and `bl` (direction and distance to the ball) and `gl` (light from the lines). Markings, goals, trails, players and ball are drawn afterwards and are the same on every floor. So a floor option in the game only has to swap this one function.

## How it is drawn

1. The `bake` shader draws the pitch markings and their glow into one 2560 × 1706 texture, once. It covers 1280 × 853.3 units round the centre spot. Red is the line, green the near glow, blue the wide glow (both glows are stored as square roots).
2. The `frame` shader runs for every pixel: floor, line glow, trails, lines, players, ball.
3. The page script holds a stand-in match, the trails and the controls. The real game has its own physics on the server.

Turntable also needs two values worked out in `ease()`: `aim`, the angle from the centre spot to the ball, and `wedge`, which fades the beam out when the ball is near the centre spot. Both move gradually, so the beam never jumps.

## Values that matter

| Setting | Value |
|---|---|
| Cyan, white lines | `.10, .80, 1` / `.66, .82, .88` |
| Orange, blue team | `1, .36, .04` / `.08, .34, 1` |
| Line widths | Values in `marks()` × `.82` |
| Line glow | `.11 * exp(-d / 5.5)` near, `.022 * exp(-d / 26)` wide, times the line's width |
| Line brightness | `1.02` |
| Turntable beam | `.105` |
| Ball trail | Strength `.085`, fades as `exp(-2.6 t)` |
| Final step | `1 - exp(-c * 1.55)`, then a power of 0.88 |

## Coordinates

The preview's centre spot is (0, 0) and y goes up. The game's y goes down:

```
previewX = gameX - 645        previewY = 420 - gameY
```

The sizes match `shared/game/objects/Field.ts` at commit `08053d9`: ten units are one metre. They are typed into `marks()` and `main()`, so change them there if the pitch changes size.

## Rules these floors follow

- The ball is brightest, then the players, then the lines, then the floor.
- Matte, never glossy. No green light.
- Floor movement is slow or close to the ball, because the crowd around it moves too. Nothing flashes.

## Not tested

Speed on a real graphics card, Safari, Firefox, real phones, and any of it inside the game. The page lowers its resolution by itself when frames take longer than about 26 ms.
