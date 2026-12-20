---
name: game-integration
description: Integrate agent-sprites exports into a 2D game, build pixel UI with bitmap text, inventory panels, themed colors, display ramps and frame names, export or verify the UI runtime, or export sprite-based app icons. Use for atlas loading, animation tags, terrain materials (ramps, grain, rim roles, animated variants), and repeatable game asset builds; not for CSS/SVG animation.
---

# Game Integration

Before running sprite operations, use [sprite setup](../sprite-setup/SKILL.md) for
first-time installation and version sync after plugin updates. Always invoke this
plugin's absolute scripts/run-managed.js with Node; never use a PATH executable,
checkout CLI, or plugin-cache CLI. All sprite.js examples mean that launcher.

Patterns for taking agent-sprites exports into a game project, covering replayable builds, atlas loading and runtime drawing.

`sprite.js` means the invocation resolved by [sprite editing](../sprite-editing/SKILL.md).
Stop on failed CLI commands; see its PowerShell helper before running a build sequence.

## Custom engine GPU effects

For runtime shaders in an owned game renderer (Canvas/WebGL lighting, warps,
color effects or trails), use `agent-engine:engine-custom-shaders` from
[agent-engine](https://github.com/ehartye/agent-engine). Custom is an engine type;
the shader skill owns pass integration and GPU verification. Resolve that skill
from the available agent-engine plugin or development checkout; if unavailable,
use the renderer's official documentation and disclose the missing guidance.
Keep sprite PNG/atlas and playback metadata as the asset contract. For highlights
and shadows painted into the sprite instead, use [sprite shading](../sprite-shading/SKILL.md).

## Creatures (animals, insects, mutants)

Build non-humanoid creatures with the inline `creature` source ([README](../../examples/creature/README.md)),
one project per creature, never a game-local generator. Load the atlas with `anims.createFromAseprite`; tags are
`idle_<dir>`, `walk_<dir>`, `attack_<dir>`, `hurt_<dir>` for `front`, `back`, `right`, `left`, plus `down`. Place
sprites with the report: origin is bottom centre (`groundAnchor`), collide with `footprint` (source pixels, scale by
the game zoom), and read `animations` for fps and loop. `playback-runtime.mjs` accepts the report as-is for
distance-driven walking. Look at the 8x contact sheet and the walk/attack previews before integrating: silhouettes
should read at the game zoom, and a small creature (16x16) needs strong palette contrast against the ground.

## Strict pixel UI

For bitmap text, inventory panels, themed controls and runtime exports, read the [pixel UI guide](references/pixel-ui.md) before building or loading the interface.

## Open-ended terrain (wasteland materials and overlays)

For interchangeable terrain tiles, read the [terrain guide](references/terrain.md) before choosing materials, ramps, animated variants or overlays.

## Tilesets, props, item icons and crop stages

For a regular grid where frame index equals cell index (Phaser tilemap tilesets, Tiled), item icon sheets and crop
growth stages, use the `tileset` recipe: [tileset recipe](../../examples/tileset/README.md). Draw tiles as `.pxl`
text, recolour templates for tool tiers or seed packets, and let `@autotile` generate 47-mask wall, floor and roof
sets and 16-mask fences in selectable materials (`ragged=N seed= offset=X,Y` makes crumbled ruin twins: hard-alpha broken top and sides, base flush, shifted brick courses), `@shadow` for stepped contact-shadow silhouettes (draw them at one
opacity in the game) and `agent-sprites tileset-preview <layout.json> --out dir` to compose rooms, fence runs and icon boards from built frames with the same neighbour-mask rules instead of a per-game contact-sheet script, `@crop` (with `tileset.imports`) to cut item icons out of another set's built tiles instead of a script that reads the atlas back, `@pips` for meter frames (`meter_<kind>_0..N`, n pips lit) and `@cracks` for cumulative damage overlays (`wall_crack_1..N`) instead of a per-game generator script, `@shade` for the edge-occlusion tiles beside walls, fences and roofs (add `s=N` for the south contact line so wall bases read seated). Load the PNG as a tileset image and map names to indices with
`tileset-report.json`. Wrong-size `.pxl` rows or row counts fail the build with file, line, tile name and expected/actual;
`agent-sprites build <config> --check` only parses inline tileset sources and exits 1 on errors. It does not check
generator syntax or published-output freshness. For freshness of generator, ops or tileset builds, use
`build-set <manifest> --check --json`: it checks recorded inputs, build tool identity and published artifact integrity without
executing generators or starting a server. For target CI freshness checks where unrelated plugin semver, Node, OS or native
dependency updates should not fail builds whose inputs and artifacts are intact, pass `--content-only`
(`build-set <manifest> --check --content-only --json`): it skips tool-drift failures while keeping input-hash and artifact
integrity verification active. Save a new manifest beside its config, such as
`{"version":1,"projects":["./sprite-project.json"]}`; paths resolve relative to the manifest. Neither check turns a failing
normal build into a success. List the frame names the game requests in `expectedFrames` so a missing one fails the build.
Masks are clockwise from north (N=1 ... NW=128) with a diagonal kept only when both adjacent
edges are set; do not reuse an encroachment mask normaliser for them. `"omit"` in the build config keeps megabytes of
editable project JSON out of a game repo. For a farming or survival HUD use the `wasteland` UI theme (meters,
minimap frame, tabs, colour need and weather icons, controller prompts `pad_<xbox|ps|switch|deck>_<id>` of at most
13 px for hint rows beside small text, and `cursor_tile`/`cursor_aim`; list the ones you use in `expectedFrames`).

## Export layout convention

One sheet per character family / tileset / UI set, exported into the game repo:

```
<game-repo>/
  asset-src/gen-build.mjs        # generator script (source of truth)
  asset-src/build.json           # emitted ops — reviewable, replayable
  assets/claude-sprites/<name>/  # one folder per sheet
    <name>.png
    <name>.atlas.json
```

Export each sheet with `sprite.js export --dest <game-repo>/assets/claude-sprites/<name>`.
This writes directly into the supplied directory; `new --dest` instead takes a
parent and appends the project name. The legacy `assets/claude-sprites` default
is compatible with existing games; `public/art` is equally valid when requested.
Omit `save` when no project JSON should enter assets; drafts persist automatically.

## Full-game asset builds: generate, don't hand-write

A larger asset set can contain hundreds of operations across several sheets. Keep one
build config per sheet and use the managed `sprite.js build <config> --json`.

**Pure data-only handoffs (recommended when the game owns its runtime).** By default, character,
native, environment, creature and UI builds also emit helper `.mjs`/`.d.mts` modules (`playback-runtime.mjs`,
`ui-boot.mjs`, and the 17-file UI software closure). When a game consumes only pure data assets, set
`"dataOnly": true` in `sprite-project.json` (the durable setting, tracked in build inputs), pass
`--data-only` to `sprite.js build` for a one-off override, or use `sprite.js export` for direct sheet
and atlas exports. With `"dataOnly": true`, builds emit `<name>.png`, `<name>.atlas.json`,
`ui-phaser.json`, `*-report.json`, `font-proof.*` and `sprite-manifest.json` with zero `.mjs`/`.d.mts`
files or `ui-software-manifest.json`.

For human casts start with the inline `native` source (16×32, primary; JSON only, with motif library,
presets and swing/water/hurt/down poses: see [sprite character](../sprite-character/SKILL.md));
set `"omit": ["project", "operations", "preview", "contactSheet"]` when the output is
committed into the game (those files are megabytes) and rebuild a whole directory of profiles with
`build-set`; for expression sheets, nonhuman humanoids and fitted
pressure suits use the built-in 40×56 [`character` recipe](../../examples/nonhuman-wayfinder/README.md). It needs only JSON,
exports ordinary editable shapes plus a joint report, and shares fixes across
projects. The custom generator workflow below remains useful for other assets.

1. Write a project-local `generate.mjs` that prints an operations array to stdout,
   beginning with one `new` and omitting `save`/`export`/`ref`.
2. Create `sprite-project.json` with `version: 1`, `generator: "generate.mjs"`,
   explicit `output`, and `expectedTags` for the game animations.
3. Run the managed build; stop on nonzero exit. It isolates the session, stages and
   verifies artifacts, and preserves previous output on failure. On Windows, build
   before starting the game dev server when possible. If publication retries for
   `EPERM`, `EACCES`, or `EBUSY` exhaust, the previous output remains intact; the
   error identifies paths, not their owner. Pause only a positively identified,
   authorized related reader, rerun once, then resume it regardless of the result.
   Preserve unknown shared services. If it still fails, inspect the path and handle
   owner; never retry indefinitely or copy staged files into generated output.
4. Inspect the emitted contact sheet and play `preview.html`. Load its PNG and
   atlas in the engine through `sprite-manifest.json` (`files.sheet`, `files.atlas`,
   `report`), resolved relative to the manifest; never derive paths from the recipe kind.
   For characters and furniture, draw at the report's ground with the published
   `playback-runtime.mjs` (`drawAtGround`, `createWalker`) instead of the cell bottom;
   if you drive walks yourself, honor `frameDistances` when a gait has them (the frame is the first
   whose running total exceeds `distance % cycleDistance`); see the [character walking rules](../../examples/nonhuman-wayfinder/README.md#anatomy-and-distance-driven-walking-0214). The output directory may be new or an existing empty one (a build claims it); a directory that holds anything, even a hidden file, is refused as not owned, and a directory a previous build owns is rebuilt. Keep it dedicated to build outputs.
   A build with `trim: true` (or `export --trim true`) packs frames tightly: draw each at its
   `spriteSourceSize.x/y` offset inside the cell (engines' Aseprite importers and `drawAtGround` do).

Copy `<plugin-root>/examples/blink` into the game source tree for an ops-file
example. See the [build config and ownership rules](../../docs/workflows.md#build-a-repeatable-asset-project).
Generator/config files are canonical; manually editing the generated project does
not update the generator. Save a separate variant if those edits must survive.

For an existing multi-sheet generator that intentionally edits a live session,
the lower-level workflow remains:

1. Write `asset-src/gen-build.mjs` — a small JS script with helper functions (`draw()`, per-archetype recipes) that emits `build.json`
2. Run `node asset-src/gen-build.mjs > asset-src/build.json` and check its exit status
3. Replay with `sprite.js batch asset-src/build.json --json`; continue only on exit 0
4. Export each sheet

The generator is the maintainable artifact; the emitted `build.json` is the reviewable one. Rebuilding a sheet after a tweak is a re-run, not an archaeology dig.

**Variant tiers via recolor, not redraw.** For enemy tiers / palette swaps (5 zombie tiers from one drawn set): draw the base variant, `clone-cell` its frames, put the recolorable shapes in a pattern shape-group, then `recolor-group` per tier. One drawn set, N variants — see the [palette-swap example](../sprite-editing/references/tool-reference.md#shape-groups).

## Phaser (proven wiring)

Animated sheets load as Aseprite; every cell group becomes a named animation with correct per-frame durations:

```js
// preload — animated sheets (characters, fx)
for (const k of ['dancer', 'zombie', 'gfx']) {
  this.load.aseprite(k, `assets/claude-sprites/${k}/${k}.png`,
                        `assets/claude-sprites/${k}/${k}.atlas.json`);
}
// static sheets (tiles, ui, props) — plain atlas, frames by name
this.load.atlas('gtiles', 'assets/claude-sprites/gtiles/gtiles.png',
                          'assets/claude-sprites/gtiles/gtiles.atlas.json');

// create — one call registers all frameTags as animations
for (const k of ['dancer', 'zombie', 'gfx']) this.anims.createFromAseprite(k);

// use
sprite.play({ key: 'walkd', repeat: -1 });   // 'walkd' = cell group name
img.setFrame('tomb');                          // named cell = named frame
```

Two gotchas:

- **Phaser ignores the pivot slice** — call `sprite.setOrigin(0.5, 1)` in code for bottom-center characters. For Unity and Godot, check where the pivot lands after loading.
- Frames carry both numeric indices and name aliases, so named-cell lookups (`setFrame('tomb')`) and tag playback both work from the same atlas. Aliases sit after every tag range, so they never disturb tag lookup.

### Phaser 4.2.1 tag playback

Checked with real Phaser 4.2.1 by `npm run test:atlas-phaser` (fixtures `examples/atlas-fixtures/directions` and `blink`). `createFromAseprite` reads each tag's name, from, to and direction. It reads neither `loop` nor `repeat`, so it ignores a one-shot tag's `loop: false` and `repeat: "1"`; every animation is created with repeat 0, and animation frame keys are atlas array indices:

- `forward` plays `4,5,6,7`, repeat 0, yoyo false.
- `pingpong` plays `8,9,10,11`, repeat 0, yoyo true.
- `pingpong_reverse` plays forward `12,13,14`, repeat 0, no yoyo. A game that needs a reverse ping-pong lists the frames itself.
- `reverse` plays `18,17,16,15`, repeat 0.
- Flipping `loop` or `repeat` on every tag changes nothing, so the game sets repetition itself: `sprite.play({ key: 'walkd', repeat: -1 })` to loop, the default (repeat 0) for a one-shot.
- A tag followed by named alias frames (`blink` plays `2,3,4,5`; aliases `open` and `closed`) still plays the same, and the aliases stay addressable with `setFrame('open')`.

Unity/Godot: the vendors' Aseprite importers take `.aseprite` source files (Unity's 2D Aseprite Importer) or run the Aseprite program (the Godot Aseprite Wizard), and their documentation does not describe reading `<name>.atlas.json`. Copy a tested loader instead: [`examples/godot`](../../examples/godot/README.md) (Godot 4.7.2) or [`examples/unity`](../../examples/unity/README.md) (Unity 6000.6.0f1). Both honour the tag range, per-frame durations, all four directions, the loop flag (a tag is a one-shot when `loop` is false, or when `loop` is absent and `repeat` is `"1"`), trimmed offsets and the pivot, and are checked against the shared [`examples/atlas-fixtures`](../../examples/atlas-fixtures/README.md). Still check tag names and where the pivot lands in your own scene.

## App icons from sprites

Draw the icon as a normal cell (32×32 works well), then export crisp nearest-neighbor upscales straight from the CLI — never let an image editor resample pixel art:

```
sprite.js view --cell 0,0 --scale 1  --out icon-32.png     # favicon
sprite.js view --cell 0,0 --scale 6  --out icon-192.png    # 32 × 6
sprite.js view --cell 0,0 --scale 16 --out icon-512.png    # 32 × 16
```

Reference the PNGs from the web manifest (192 + 512, `"purpose": "any maskable"` — keep important detail inside the inner ~80% for maskable) and `<link rel="icon">`. Proven on two shipped PWAs.

### A complete pixel-art brand set

When the icon is a real picture rather than a glyph, build it as a `tileset` project with `"cell": 64` and let `agent-sprites app-icons` scale it, by whole numbers only. Save the config beside the project as `app-icons.json`. `version`, `atlas` and `output` are all required, and `version` is always `1`:

```json
{"version": 1, "atlas": "built/icons.atlas.json", "output": "icons"}
```

`atlas` is the `<name>.atlas.json` the tileset build wrote and `output` the folder for the icons, both relative to the config. Build the tileset, then run `sprite.js app-icons app-icons.json`. It reads three opaque tiles from the top left of their cells: `icon_master` (64x64), `icon_32` and `icon_16`; in the `.pxl` source place the small ones with `@tile icon_32 x=0 y=0 w=32 rows=32` and `@tile icon_16 x=0 y=0 w=16 rows=16`. It writes icon-192.png, icon-512.png, icon-maskable-512.png, apple-touch-icon.png (RGB, no alpha), favicon-16/32/48.png and favicon.ico; it does not write the web manifest or the page's link tags. Read the [app icons recipe](../../examples/app-icons/README.md), a complete working example, before renaming tiles (`tiles`), adding the share card (`card`, six required fields, writes og-card.png) or writing the manifest. The rules it applies:

- **Master 64×64** (drawn full-bleed: flat sky and soil along the border, the subject inside a circle of radius 34 around the centre). 192 = 3×, 512 = 8×.
- **Maskable 512**: platforms crop to a circle of 40% of the side, so do not reuse the "any" image. Extend the master's own edge pixels to 86×86, scale 6× (516) and crop 2 px off each side; the art is then 75% of the side and everything outside it is flat bleed.
- **apple-touch-icon 180**: iOS fills transparency with black and wants no alpha at all. Crop the master's 60×60 centre (the border is bleed, so nothing is lost) and scale 3×; write the PNG as 8-bit RGB (`pngjs`: `colorType: 2`), not RGBA.
- **Favicons 16 / 32 / 48** are *drawn again* at 16×16 and 32×32 (a 64 px picture does not survive halving: keep only the 3 or 4 shapes that read, such as sun, roof with a lit window, one ear, a sprout); 48 = the 16 tile at 3×. `favicon.ico` is a 6-byte directory plus one 16-byte entry per size in front of the PNG bytes (PNG entries are valid in every current browser).
- **Share card 1200×630** (`og:image`, `twitter:card` = `summary_large_image`, absolute `https://` URLs in the meta tags): 630 = 70 × 9, so compose a 134×70 scene at 9× (crop 3 px per side) with the master extended sideways by its edge pixels; a logo at 3× lines up on that grid.
- `app-icons app-icons.json --check` writes nothing and exits 1 when a file is stale or missing (use it in a test). It compares **decoded pixels**, not bytes (deflate output differs between Node versions). Also test the committed files: sizes, no alpha on the touch icon, the maskable safe zone, the manifest resolving under the site's base path.

Look at the result at 16, 32 and 60 px (area-averaged, as an OS draws it) and on a home-screen mock, not only at 512.

## Sourcing art from image models

If assets come from an image-generation model rather than the parametric
toolset, read [generated sprite guidance](../sprite-editing/references/generated-sprites.md) first. The
short version: the model will not hold character height across runs, so
calibrate every run to one canonical standing height before the frames reach
an atlas; never request a transparent background, request a flat key colour;
and slice on whitespace gutters, never by grid division.

## Verify before wiring

Before any sheet reaches game code, run the `sprite-verification` skill: per-
frame contact-sheet inspection, baseline alignment, and an in-engine loader
check. Frame counts and registered animations are not verification.

## QA loop

Judge art at scale before shipping it into the game:

```
sprite.js view --sheet --scale 8 --out qa.png    # then read qa.png back
```

Review the rendered PNG after every few draw operations, not just at the end — composition mistakes compound across cloned frames.

## Port hygiene

The sprite server defaults to port 3377. If occupied, set `SPRITE_PORT` to an
unused port (PowerShell: `$env:SPRITE_PORT = '3378'`) and use the matching UI URL.
This separates HTTP endpoints, not session storage: the SQLite database remains
shared. A service identity mismatch is a clear error; leave the unrelated app running.
