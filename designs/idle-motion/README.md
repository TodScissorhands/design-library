# Idle motion

Generative art for a screen that has nothing else to show. It was made for the idle screen of [Clio](https://github.com/TodScissorhands/clio), a document reader, and this folder keeps the whole project: fifteen styles in ten metal colours, the lab they were tuned in, the rounds that were dropped and the research.

![Streaks in bronze](images/streaks-bronze.jpg)

## Try it

Open [starter/index.html](starter/index.html) in a browser. There is nothing to install. It needs WebGL. The address can choose what it opens on: `?art=streaks&metal=bronze`.

## Use it in a page

Copy `starter/idle-motion.js`. The element must be positioned, because the art fills it.

```html
<div id="art" style="position: relative; height: 100vh"></div>
<script src="idle-motion.js"></script>
<script>
  const host = document.getElementById("art");
  // The line styles: contours, streaks, hair, dense
  const art = IdleMotion.mountIdleScreen(host, { style: "streaks", theme: "bronze" });
  // Or the metal art: wind, clouds, near, wide, beach, ruffled, night, dust, ashes, rock, hall
  // const art = IdleMotion.mountMetalArt(host, { art: "wind", metal: "steel" });

  for (const type of ["pointermove", "keydown", "wheel"]) addEventListener(type, () => art.wake(), { passive: true });
</script>
```

| | `mountIdleScreen` | `mountMetalArt` |
|---|---|---|
| Change it | `setStyle(id)`, `setTheme(id)` | `setArt(id)`, `setMetal(id)` |
| On input | `wake()` | `wake()` |
| Leave | `fadeOut(colour, ms)`, then `unmount()` | `unmount()` |

With a build step, import from `source/src/ambient/idle` and `source/src/metal-art` instead. [INTEGRATION.md](source/src/ambient/idle/INTEGRATION.md) lists the files the line styles need.

## Run the lab

The lab has every setting, and the engines that never left it. It needs [Bun](https://bun.sh).

```
cd source
bun install
bun run dev              # then open /idle-lab.html?panel=1 or /motion-lab.html
bun run test
bun run typecheck
bun run build:starter    # rebuilds ../starter/idle-motion.js
```

`source/scripts/idle-resize-harness.py` measures CPU and resizing in WebKitGTK on Linux. It is optional and needs PyGObject and Xvfb.

The pages in `archive/` load modules, so they need a local server: run `python3 -m http.server` in `archive/` and open a folder.

## What is here

| Folder | Contents |
|---|---|
| [DESIGN.md](DESIGN.md) | Every style with a picture, the colours, the rules and what was dropped |
| [VISION.md](VISION.md) | What the art is for and what inspired it |
| `starter/` | A page with all fifteen styles, and the bundle it uses |
| `source/src/ambient/` | The line styles, the lab and its other engines |
| `source/src/metal-art/` | The metal art, and the code that mounts it |
| `source/docs/` | The project's record of decisions and measurements |
| `archive/` | Three earlier rounds of metal art, and a hexagon wall |
| `research/` | References and ideas, most of them not built |

## Licence

AGPL-3.0-only ([LICENSE](LICENSE)), like Clio. Some files adapt code under the ISC and MIT licences: keep the notices in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md) and in the files.
