# Metal wall reliefs: Mantle and Hollow

Finished from [the first study](../studies/metal-relief/README.md) on 1 January 2027. A still metal form, engraved with Hair's strands, and one low light that drifts over it. Open `index.html` in a browser. Not in Clio.

| Piece | What it is |
|---|---|
| Mantle | Heavy folds hanging from one point beyond the top right corner |
| Hollow | Openings inside openings, around a dark with no far side |

`relief.js` is plain JavaScript with no dependencies. `mountRelief(canvas, { piece, metal })` starts one and returns `wake`, `setMetal`, `hold`, `seek` and `destroy`.

- The scene is made once, at the size of the screen. Resizing a window only uncovers more of it, from the top-left corner.
- 20 frames a second. Shadows are worked out four times a second and blended between.
- It rests after three minutes, or 30 seconds without focus, and then draws nothing. A hidden page draws nothing.
- Under reduced motion it is a still picture.
- It needs WebGL 2 with float render targets; `mountRelief` returns null without them.

Tested only in Chromium with software rendering. Speed on a real graphics card and behaviour in WebKitGTK are not known yet. For Clio it would still need porting to TypeScript behind the idle module's interface.
