/** The starter's bundle: everything a page needs, as the global `IdleMotion`. */
import { METAL_RAMPS } from "./ambient/core/themes";
import { IDLE_LIBRARY, mountIdleScreen } from "./ambient/idle";
import { ARTS, mountMetalArt } from "./metal-art";

(globalThis as unknown as { IdleMotion: unknown }).IdleMotion = { ARTS, IDLE_LIBRARY, METAL_RAMPS, mountIdleScreen, mountMetalArt };
