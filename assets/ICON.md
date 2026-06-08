# GymOS — Icon & Brand Mark

**Philosophy — "Loaded Calm."** One honest object, rendered with restraint: a
single dumbbell, pure white, resting on the GymOS violet. No gloss, no clutter —
the strength is in the silhouette and the negative space around it. The mark
should feel inevitable, as if it had always been the app's face: balanced,
symmetrical, weighted at the ends like the thing it depicts. Craft lives in the
details — matched rounded ends, even plate gaps, true optical centering — so it
reads cleanly from a 1024px hero down to a 48px launcher tile.

**Palette**
- Gradient (icon): `#8B84FF` → `#6C63FF` (top-left → bottom-right)
- Solid (splash / adaptive bg): `#6C63FF`
- Mark: pure white `#FFFFFF`

**Mark source.** `dumbbell-source.png` is the original line-art dumbbell; the
build assets recolour it white (alpha preserved) and composite it on the brand
background. Replace that file and regenerate to change the mark.

**Assets** (exact sizes)
- `icon.png` — 1024×1024, full-bleed gradient, dumbbell ~66% width. No alpha (iOS requirement).
- `adaptive-icon.png` — 1024×1024, full-bleed gradient, dumbbell ~54% width so it survives Android's ~25% mask crop.
- `splash.png` — 1284×2778, solid `#6C63FF`, dumbbell + "GymOS" wordmark (Outfit Bold) centered.
- `favicon.png` — 256×256 (web).

Icons are baked into the native build — run `eas build` after any change.
