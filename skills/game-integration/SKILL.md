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

For bitmap lettering, inventory panels, dialogue and pixel controls, read the
[UI recipe and runtime contract](../../examples/ui/README.md). Build separate
`ui` recipes with `kind: "font"` and `kind: "skin"` through the managed launcher.
Use the exported glyph metrics, tone frames, panel insets and `ui-runtime.mjs`;
keep font masks and skin drawing in the tool rather than copying them into a game.

For common dialogs, menus, forms, lists, reading views, notices and HUDs, read the
[shared native component contract](../../examples/ui/native-components.md) directly.
It shipped in 0.96.0; each game accepts its own pin through its own native checks.
Use its `ui-index.mjs` components/families, `defineTheme`, layout,
interaction and `createPhaserUi` host for stock UI. Pin the complete software
closure from Node-only `publishUiSoftware`: eight `.mjs` plus eight `.d.mts` files
and `ui-software-manifest.json`. Verify all files and producer identity against the
accepted source, preserving independent historical font/skin receipts.

When integrating a custom measurement hook, check two adjacent children in a
row. Each contributes its preferred width when measured. A callback that runs
for the second child must leave the first contribution intact, even when both
children use the same pixel scale.

Require a positive integer physical-pixel footprint per authored source pixel.
For an aligned whole-camera path, integer local scales remain valid. For native
UI in another resolution context, declare its exact uniform local-to-physical
camera mapping `S` and integer footprint `P`; local scale `P / S` may be fractional.
Use the [pure placement and resolution helpers](../../examples/ui/text-metrics.md#explicit-mixed-resolution-projection)
to quantize physical paint, then project back to local space. Keep semantic hit,
focus and clip bounds continuous and independent of painted bounds. Portable
Canvas drawing and raster export APIs retain their integer scale/position guards.
The game binding compares effective mapping values before publication, advances
revision and cancels held activation on changes, and rejects stale contexts as
described in the UI README.
Pin helper software separately from font/skin artwork as the UI README describes.
Check the actual text repertoire
with `missingGlyphs`, including punctuation, changing quantities and error text.
Phaser games load `ui-phaser.json` for per-tone `BitmapFontData` and nine-slice metadata;
keep native resolution bindings in the game rather than rewriting the exported format.
Use `ui-boot.mjs` when loading/failure messages must also use the exported font.
For a logo, banner or boss name build a third font with `face: "display"` (2x lettering with outline, bevel and shadow) and draw it
at the selected physical footprint; never enlarge the regular face to imitate it. For a title screen build a `kind: "logo"` recipe: one `logo` frame with the lettering, sun and wheat, drawn as one image; `banner_boss` is a nine-slice plate for boss-name banners. Hearts, skulls, drops and other symbols are font glyphs
(`report.symbols`) and `sym_*` skin icons. Skin sheets are packed near-square; `verify --max-aspect 3` catches a strip.
For a strictly pixel interface, replace visible browser lettering, native form
art, tooltips, list markers, focus rings and world labels as well as main menus.
Retain semantic controls for keyboard and screen readers beneath the visual layer.
Games retain authored models/content, game action authority, immutable assets and
resolution mappings. The shared owner supplies stock components/families, themes,
layout, controller behavior, native paint and owned resource lifetimes. Implement
application-specific renderers through namespaced `registerExtension` definitions
and the game's narrow native facade; register owned resources with the supplied
scope and preserve borrowed assets. Route shared intents through the existing game
action/reveal owner. Verify native pixels, input and disposal in each consumer.

For independent low-level confirmation action allocation, read the
[measured action-group API](../../examples/ui/action-group.md). Consume its explicit
topology or authored slots in the native binding; do not repeat that calculation
in an unchanged local allocator. Equal-policy final height remains unknown until
native measurement. Pin the independent `ui-action-group.mjs` capability separately,
preserving existing core module/receipt and historical art. Keep focus, cancel,
payloads, appearance and input authorization in the game on that low-level path.
Historical core/action-group helpers remain independently usable; their individual
pins do not provide the full shared framework closure.
Drive dirty UI painting from the game's existing frame loop; use one-shot
invalidation during bootstrap rather than a second perpetual animation loop.

Verify long dialogue wrapping, scrolled/clipped content, focus and disabled states,
modal layering and phone hit targets in the running game. A loaded atlas or a
successful build does not establish that every visible UI pixel comes from it.

### UI colors, font proof surfaces and the UI runtime export

Full detail is in the [UI README](../../examples/ui/README.md); apply these rules.

- **Theme colors.** Give a `ui` recipe an optional `colors` map from role name to `#rrggbb`, merged over its base theme
  (`moss-brass` or `wasteland`) in the build config:
  `{"ui": {"name": "ui-font", "kind": "font", "theme": "moss-brass", "colors": {"gold": "#f2c14e"}}}`.
  The 16 roles are `ink deep edge cream muted gold moss light shadow orbitalInk instrumentTeal wornCopper seedGold mint paper
  specimenWell`. `report.colors` stays a flat map of all 16 resolved roles; `report.colorOverrides` lists the overridden
  roles and appears only when `colors` is given. An unknown role, a value that is not `#rrggbb`, or an equal pair among
  `cream`, `muted`, `gold` and `ink` fails the build with a message naming the role. There is no contrast gate; read the font
  proof. **Pads, HUD and symbols keep fixed colors**: the `pad_*`, `hud_*` and `sym_*` frames draw their own literal colors, which are not roles, and
  do not follow `colors`, so check them against the surfaces you chose.
- **Display ramps.** For a `face: "display"` font, `displayRamps` overrides ramp steps per tone (`cream`, `muted`, `gold`, `ink`)
  with any of `highlight`, `shade`, `outline` and `shadow`, each `#rrggbb`:
  `{"ui": {"name": "ui-display", "kind": "font", "face": "display", "characters": "AB!", "displayRamps": {"gold": {"highlight": "#fff0b0", "shade": "#a0661a", "outline": "#2a1608", "shadow": "#000000"}}}}`.
  The face stays the tone's `colors` role. An omitted step keeps the colour derived from the resolved `colors`: highlight mixes
  the face toward white (gold 55%, cream 60%, muted 45%) or, for `ink`, toward `specimenWell` 70%; shade mixes toward
  `wornCopper` 60% (gold), `edge` 55% (cream) or `shadow` (muted 50%, ink 40%); the outline is `shadow` (`light` for `ink`).
  `shadow` is the drop shadow, the ring cell below or to the right of a lit cell, and defaults to the resolved outline;
  the rest of the ring is the outline. `report.displayRamps` lists highlight, face, shade, outline and shadow per tone and
  appears only when the option is given. Errors name the field: `displayRamps applies only to fonts with face display.`,
  `Unknown displayRamps tone: <tone>`, `Unknown displayRamps step: displayRamps.<tone>.<step>` and
  `displayRamps.<tone>.<step> must be a #rrggbb value.` There is no contrast gate, and a pixel outside the declared ramp
  still fails with `UI font tone pixels differ: <tone>`.
- **Frame names.** `frameNames` is a template for the glyph frame names of the regular, compact and display fonts:
  `{"ui": {"name": "ui-font", "kind": "font", "characters": "AB!", "frameNames": "glyph-{tone}-{dec}"}}` names `!` in cream
  `glyph-cream-33`. Tokens: `{tone}`, `{dec}` (decimal code point), `{hex}` (lower-case, unpadded), `{hex4}` (padded to four
  digits). It must contain `{tone}` and a code token; literal text may use letters, digits, `_`, `.` and `-`. Unset keeps
  `glyph_<hex4>_<tone>` (`glyph_0021_cream`), and `glyph_{hex4}_{tone}` reproduces it. An unknown token, unmatched brace,
  unsafe character or empty or non-string value fails naming `frameNames`; skin and logo recipes reject it. Names land in
  `report.frames[].alias`, `report.glyphs[char].frames[tone]` and the atlas `filename`; `ui-phaser.json` for fonts is keyed
  by code point and holds no names. Look names up and never parse them. Skin frames (`sym_*`, `pad_*`, `hud_*`) keep their names.
- **Font proof surfaces.** The font proof draws `ink` on `paper` and every other tone on `deep`. To prove tones on the
  backgrounds the game really uses, add `proof.surfaces` at the top level of the build config, beside `ui` (the recipe
  rejects unknown fields): `"proof": {"surfaces": {"muted": "#2a3a44", "gold": "#1b2a30"}}`. `font-proof.json` then gains
  `pairings` (tone, surface, whether declared, contrast ratio). Without `proof.surfaces` the output is unchanged. A
  malformed value, an unknown tone or an unknown `proof` field fails with a message naming `proof.surfaces` or `proof`.
- **Tone failures name the pixel.** A glyph frame outside its tone's ramp fails the build before publication with
  `UI font tone pixels differ: <tone>; N mismatching pixels; samples (k of m): glyph "A" cell <alias> tone <tone> at (x,y)
  found #rrggbb, allowed <ramp>; ...`, at most 8 samples, one per glyph, tone and colour found. Fix the named glyph and tone.
- **Runtime export.** Games pin the exported UI software bytes; do not keep a copied sync script. Write the 16 files plus
  `ui-software-manifest.json` (LF line endings) into an empty directory, then verify a pinned directory read-only:

  ```powershell
  sprite.js ui-runtime-export --out ui-software
  sprite.js ui-runtime-export --out ui-software --verify
  ```

  Export refuses a directory that already holds any of the 17 names. `--verify` rebuilds in memory, compares the SHA-256 of
  every module file and validates `ui-software-manifest.json` integrity against those module digests (reporting informational
  `versionDrift` instead of failing on `producer.version` alone, so plugin releases that do not change UI module bytes keep
  pinned directories green; `publishUiSoftware` likewise preserves the on-disk manifest when all 16 module files match), and
  exits 1 naming each file that differs or is missing. `--json` prints JSON; unknown options are rejected. It needs no open
  project.

## Open-ended terrain (wasteland materials and overlays)

For a ground sandbox where any 1x1 tile can be any material, use an `environment` recipe with `kind: "terrain-overlay"`
(add `customMaterials` for game-specific ground; no code change). Draw every tile as its base `<material>_<variant>`,
then for each neighbour material of HIGHER priority stack `<material>_<mask>_<variant>` where the mask is the bit set of
this tile's neighbours that are that material (N=1 NE=2 E=4 SE=8 S=16 SW=32 W=64 NW=128; a diagonal counts only when
both adjacent cardinals are clear, so 8 neighbours normalise to 85). Priority is the game's choice. Play the exported
`water` tag for all water tiles. Read cells from `environment-report.json`, set the scale guard from `pixelScale`, and see
`examples/environment/wasteland/compose-map.mjs` for a reference composition. Details: `examples/environment/README.md`.
For edges that read as a border instead of a ragged strip add `overlayEdge: {rim: true, round: 4, soft: [...]}`: a 1 px rim in the overlay material's ramp (light step on top-left facing edges, a notch darker elsewhere), concave corners rounded where two bands meet, and (`soft`) a rimless `<material>-soft_<mask>_<variant>` twin for seams between two tones of one material. For a coast that does not repeat per tile add `overlayEdge.world` (crossing depth chosen per tile-corner vertex from a world function, `pairs` for per-pair depth, report `world.lookup` to pick cells), `overlayEdge.animate` (animated-material overlays in every phase) and top-level `overlays: {skip, masks}` to leave out cells never drawn; see `examples/environment/README.md`. `shade: {width: 2, materials: [...]}` adds `<material>-shade_<mask>_<variant>` contact bands cut from the same coverage as the overlays, so a shadow follows the ragged edge (shore, slab on dust) instead of a straight tile-edge line; draw them over the base, under the overlay, at one opacity. A flavour whose own colours differ from its parent can be a custom material too, so the neighbour wears the flavour's look.

### Custom material options: deep ramp, grain, rim roles, patterns, animated variants

These are fields of a `customMaterials` entry (details and the full pattern list: `examples/environment/README.md`). Each omitted
option leaves the output byte-identical to earlier releases. Build any recipe below with `sprite.js build sprite-project.json --json`
from the directory that holds the config; read the cells from `environment-report.json`.

- **Five-colour ramp and `deep`.** `ramp` takes four colours (base, dark, light, bright) or five: the fifth is `deep`, the
  darkest step. It is drawn only where a pattern asks `tone: "deep"`, so existing marks never change. A `deep` pattern on a
  four-colour ramp, or a ramp of six colours, fails the build with a message naming `ramp`.
- **`grain`.** `none`, `soft` or `lattice` (the default, identical to omitting it). `lattice` shares the edge-ring marks across
  variants; `none` draws no edge-ring marks; `soft` seeds the edge marks per variant, which removes the fixed lattice.
  Opposite edges still match, so seams are closed between tiles of the same variant. Two different variants do not line up
  their edge marks, so a seam between mixed variants always has mismatched marks (half-width where one side has none). Use `none`, or `lattice` (identical across variants by
  design), when variants must mix without a visible seam. An unknown value fails naming `grain`.
- **`rimRoles`.** `{"light": "#rrggbb", "dark": "#rrggbb"}` sets the two rim colours of an overlay (`overlayEdge.rim`): rim
  pixels then use only those two plus the material ramp. Omitted, the rim is derived from the ramp as before. A malformed value
  fails naming `rimRoles`; the report gains `rimRoles` per material only when one sets it.
- **Pattern kinds `bedding`, `crystals`, `sheen`.** `bedding` draws wavering lit and shade hairlines, `crystals` small lit clusters
  each with a shade pixel, `sheen` a thin glint line (at most two pixels thick). `bedding` and `crystals` accept only `light`,
  `bright` or `mixed` as `tone`. Their marks use a per-variant noise seed, so a material's variants differ: at the default
  density variants usually share well under half of their mark positions, but this is not guaranteed: in 12000 sampled pairs
  one exceeded half (worst 0.57), and bedding at `density` 1 exceeded it in 9 of 12000 pairs (worst 0.63). The unit test
  checks fixed seeds only. Keep density below 1 for a pool that must look varied.
- **`variants` on an animated material (1 to 4).** Each look is its own four-frame loop. Tiles are named
  `<material>_f<k>_<v>` (k the frame, v the variant) with one tag `<material>_v<v>` per look, listed in the report's
  `animations`; overlays and `worldReport` handle the names. **Growth:** an animated material is at most 4 frames times
  its variant count, so three variants is up to twelve tiles instead of four. Each tile is exported twice in the atlas (a
  numbered frame and a named one), so atlas frame entries grow by twice the tile count: in the example below, against the same config without murk's `variants`, the report lists
  8 more tiles (432 instead of 424) and the atlas holds 16 more frame entries (914 instead of 898). Without `variants` the names (`<material>_<k>`
  and tag `<material>`) and bytes are unchanged. The generator only emits the tiles; the game picks a variant per tile and plays
  that tag for the whole map so neighbours stay in step.

```json
{ "version": 1, "output": "./dist", "scale": 1,
  "environment": { "name": "ridge", "kind": "terrain-overlay", "seed": 7, "pixelScale": 2, "variants": 3,
    "materials": ["dust", "slate", "murk"], "overlayEdge": { "rim": true, "round": 4 },
    "customMaterials": [
      { "name": "slate", "ramp": ["#5a6470", "#3c4650", "#8a96a2", "#c4ccd4", "#222a32"],
        "rimRoles": { "light": "#b8c2cc", "dark": "#1a2028" }, "grain": "soft", "seed": 5,
        "patterns": [{ "kind": "bedding", "density": 0.5, "tone": "light" },
                     { "kind": "crystals", "density": 0.4, "tone": "bright" },
                     { "kind": "sheen", "density": 0.4 },
                     { "kind": "clusters", "tone": "deep", "size": "small" }] },
      { "name": "murk", "animated": true, "fps": 4, "variants": 3,
        "ramp": ["#2f4a55", "#1f3640", "#4f7a88", "#9ac4d0"], "patterns": [{ "kind": "ripples", "density": 0.6 }] }] } }
```

`node examples/environment/pattern-contact-sheet.mjs` regenerates `examples/environment/pattern-contact-sheet.png`, six variants
of each new pattern kind side by side and joined as in a map (`--zoom N --out path` change the scale and destination).

**Craft note.** Keep a material's ramp small (four or five tones), use a pool of three or four variants, and let marks loop
across the tile edge so seams do not show. Keep key clusters from touching edge to edge, and avoid strong contrast inside a
repeating texture: it reads as a grid at map scale.

**Isometric floors.** `"projection": "diamond"` on a `terrain` or `terrain-overlay` recipe draws every cell as a 64 by 32
pixel diamond for a 2:1 isometric floor: same aliases, masks and edge options, texture and rims made in screen pixels.
Draw a tile at `((x - y) * 32, (x + y) * 16)`; masks keep their map meaning. Limits and the report fields:
[diamond tiles](../../examples/environment/README.md#diamond-tiles-for-an-isometric-floor).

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
