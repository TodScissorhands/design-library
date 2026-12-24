# Tilted match field: how to rebuild it

Saved on 24 December 2026 for a later version of The Ball Game. Sasmit liked this work but parked it: the current goal is a flat 2D field. Nothing here is in the game yet.

Live copy: https://claude.ai/artifact/YUimh8SQ68FywqmzoFxYny (the files here work without it)

## What is in this folder

| File | What it is |
|---|---|
| `source/match-field-matte.html` | **Start here.** The final version: Crescents, Bodywork and Turntable, all matte |
| `source/match-field-glossy.html` | The same fields with reflections and shiny streaks. Turned down as "too glossy and shiny". Crescents was called Lacquer |
| `source/match-field-first-with-light-grass.html` | The first version, with a fourth field of glowing blades. Turned down as not cool |
| `pictures/` | Each matte field from above and tilted |

Each source file is one complete page with no build step and no libraries. Open it in a browser that has WebGL 2. The font comes from Google Fonts and falls back to a system font offline.

## The idea

The reference was a black Tron light cycle with green light strips. The whole picture is one graphics-card program (a fragment shader) that works out each pixel's colour. The match itself stays flat: only the drawing is 3D.

- **Crescents:** flat floor with faint mown stripes. The centre circle and the D are thin at the ends and thick in the middle.
- **Bodywork:** raised panels with rounded edges. The markings glow from the gaps, and unlit curved joints split the rest of the pitch.
- **Turntable:** mown rings around the centre spot, with a faint beam that points at the ball.

## How the page works

The page has three scripts, in this order:

1. **`bake`** (shader) draws everything that never moves, once per field, into two 2560 × 1706 textures. They cover 1280 × 853.3 world units around the centre spot.
   - Texture A, 16-bit float: light strip, square root of the glow, surface slope x, surface slope y. Slopes need float; 8-bit showed visible steps.
   - Texture B, 8-bit: mowing stripe, dark joints. The other two channels are unused.
2. **`frame`** (shader) runs for every pixel of every frame. It finds the point on the pitch, shades the floor, then adds players, ball and goals.
3. **Page script:** a stand-in match, the trail of light, the camera and the controls. The stand-in match is only for the preview. The real game has its own physics on the server.

Useful functions:

| Where | Function | Job |
|---|---|---|
| bake | `marks()` | Every pitch marking as a distance, plus its line width per field (`wT` touchline, `wR` centre circle, `wB` the D, and so on) |
| bake | `strip()` | Turns a distance into a light strip and its glow |
| bake | `joints()`, `leanOf()`, `height()` | Bodywork's joints, each panel's slight lean, and the raised shapes |
| frame | `floorAt()` | Floor colour, trails, shadows, light around players and ball |
| frame | `things()` | Players as short cylinders with a lit ring, and the ball as a sphere that really rolls |
| frame | `goals()` | Goal frames as glowing 3D bars, 26 units high |
| frame | `matte()` | The soft light that gives matte surfaces their shape |
| page | `camera()` | Both views, always fitted to the window |
| page | `leave()` | The fading trails, a 320 × 213 texture updated every frame |
| page | `onPitch()` | Turns a click on the screen into a point on the pitch |

## Tilt maths

The camera sits `D = 1750` units from the centre spot and always looks at it. `e` is its angle above the floor: 90° is straight overhead, 47° is the tilted view. The page eases between them.

```
eye     = (0, -cos(e) * D, sin(e) * D)
forward = (0,  cos(e), -sin(e))
right   = (1,  0, 0)
up      = (0,  sin(e),  cos(e))
```

To draw a pixel, start from its place on the screen and find the floor point:

```
sx = (pixelX - midX) / zoom        sy = (pixelY - midY) / zoom     (pixelY counts upwards)
ray   = normalise(forward + right * sx + up * sy)
t     = -eye.z / ray.z
floor = eye + ray * t
```

To put a world point on the screen, go the other way:

```
d = point - eye      depth = dot(d, forward)
sx = dot(d, right) / depth        sy = dot(d, up) / depth
pixelX = midX + sx * zoom         pixelY = midY + sy * zoom
```

`zoom` and `mid` come from putting the corners of the pitch and goals through the second set of formulas, then fitting that shape in the window.

## Coordinates and sizes

The preview's centre spot is (0, 0) and **y goes up**. In the game, y goes down and there is a margin, so convert:

```
previewX =   gameX - (Field.WORLD_MARGIN_X + Field.PITCH_WIDTH  / 2)    = gameX - 645
previewY = -(gameY - (Field.WORLD_MARGIN_Y + Field.PITCH_HEIGHT / 2))   = 420 - gameY
```

Ten units are one metre. The pitch is 1050 × 680, goals are 120 wide and 50 deep, a player's radius is 15 and the ball's is 10. The shader has these numbers typed in. If `shared/game/objects/Field.ts` changes, change `H`, `marks()` and `goals()` too.

## Light and material settings (matte version)

Colours run from 0 to 1. The last step is `1 - exp(-c * 1.55)`, then a power of 0.88, so values above 1 are fine.

| Setting | Value |
|---|---|
| Green, cyan, white light | `.06, 1, .14` / `.10, .80, 1` / `.62, .80, .86` (`LIGHTS`) |
| Orange, blue team | `1, .36, .04` / `.08, .34, 1` |
| Floor: Crescents, Bodywork, Turntable | `.011, .013, .014` / `.026, .030, .032` / `.010, .012, .013` |
| Line brightness | `1.05` (glossy version: 1.75) |
| Line widths | Values in `marks()` × `.74` |
| Glow round a line | `.085 * exp(-d / 5) + .010 * exp(-d / 20)`, times the line's width |
| Soft light direction | From the top left: `-.55, .83`, strength 2.6 |
| Turntable beam | `.15` (glossy version: .46) |
| Ball trail, player trail fade | `exp(-1.15 t)` / `exp(-1.5 t)` |

For more gloss, compare the two sources: the glossy one has `room()`, the overhead strips of light that the floor reflects, and mirrored players and goals at the end of `main()`.

## Fitting it into the game

Checked against `main` at commit `08053d9`. None of this has been tried.

- The game draws with PixiJS 8. `client/src/GameClient.ts` puts the stadium, field, players and ball in one `worldContainer`, and `layoutWorld()` gives it a single scale. That can't make a perspective view.
- The server sends flat positions and the client only draws them, so **physics, server and network messages stay as they are**. Play is keyboard only, so nothing needs to convert mouse positions.
- Suggested route: a `TiltedFieldRenderer` with its own WebGL 2 canvas behind the Pixi one, taking the two shaders as they are. Each frame, give it the latest snapshot in the converted coordinates.
- While it is showing, hide `stadiumRenderer.backgroundLayer`, `stadiumRenderer.lightingOverlay`, `fieldRenderer` and `entitiesLayer`, because the shader draws the players and ball itself. The Pixi canvas also needs a transparent background.
- The crowd and stadium have no tilted version. They would need drawing in the same perspective.
- `uMen` holds exactly six players. The game also allows 2 and 4, so pass a count and stop the loops there.
- The snapshot has no facing direction or ball rotation. Work both out from how positions change between frames, as `step()` does with `m.fx`, `m.fy` and `spin`.
- Reset the ball's trail when it jumps back to the centre after a goal (`leave()` skips jumps over 60 units).
- `lost context` handling is basic: `setup()` runs again when the graphics card comes back.

## Decisions so far

- The view is each player's own choice, on their own screen, even if one gives an advantage (Sasmit). Parked with the tilt.
- Matte, not glossy (Sasmit).
- Open: which field, which light colour, which view players start on. Green matches the reference, but on the other pages it also means a win or a chosen option.
- Even the matte fields felt like too much for normal play: patterns and glow distract from the ball (Sasmit). Quieten them before using them.

## Not tested

- Speed on a real graphics card. It was only run on a software renderer. The page lowers its resolution by itself when frames take longer than about 26 ms.
- Safari, Firefox and real phones.
- Any of it inside the game, or with real network positions.
