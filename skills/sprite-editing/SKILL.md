---
name: sprite-editing
description: Create, edit, animate, import, and export pixel-art sprites with agent-sprites. Use for sprite drawing, large editable project files, ASCII region readback and patches, reusable parts, stamps, tiling, seeded scatter, source-aware construction replay, named frames, JSON operation batches, sprite sheets, and Aseprite atlases. Not for CSS/SVG animation or editing an existing vector logo.
---

# Sprite Sheet Editing

CLI tools for pixel art creation in a cell-based sprite sheet. First use or plugin
update: run [sprite setup](../sprite-setup/SKILL.md), including its version sync check.
Always invoke `node "<this-plugin-root>/scripts/run-managed.js"` using the root
resolved from this loaded skill. Never use a PATH executable, checkout CLI, or
plugin-cache CLI. The launcher requires the matching external managed install.

Read [CLI setup](references/cli-setup.md) for path resolution and checked shell
examples. Below, `sprite.js` means that managed launcher. Stop after a failed command.

With dependencies installed, the CLI starts the server when needed. The web UI
at `http://localhost:3377` shows updates; `SPRITE_PORT` changes the port. An
unrelated service is an identity error: choose an unused port, do not stop that
service. Ports do not isolate the shared session database.

For phone or remote viewing, use the same managed launcher to run
`preview create [--seconds 3600]` against the existing server. Share the returned
`url` when `tailscaleUrl` is available; `localUrl` works on the server host only.
Links are read-only, expire after one hour by default, and stop when the project
changes or the server exits. Keep the returned share `id` for
`preview revoke --id <share-id>`. Do not share the bare editor address remotely.
An advertised address does not prove phone reachability; ask the intended device
owner to check it. No network setup or server replacement is implied.
See [preview links](../../docs/preview-links.md).

## Project Setup

```
sprite.js new myproject --size 16 --rows 4 --cols 4 --palette pico8
```

- Default: 16x16 cells, 4x4 grid, pico8 palette
- Non-square cells: `--size 16x32` (width x height) — the usual shape for tall characters
- Built-in palettes: `pico8`, `gameboy`, `nes`, `db-16`, `db-32`
- Name cells immediately: `sprite.js name --cell 0,0 --as idle_1`
- Check project state: `sprite.js status`
- `new --dest <parent>` stores the destination as `<parent>/<name>`;
  `export --dest <folder>` writes directly into that folder for one export.
- Changes are drafted automatically in SQLite. `save` explicitly writes project
  JSON (by default into the session's asset folder); omit it when assets should
  contain only the PNG and atlas. Inspect supplied ops for `save` and destinations.

## Import a large editable project

For a large editable JSON/gzip project, streamed generator output, compact saved
geometry or an expanded V1 handoff, read [large editable projects](references/large-projects.md)
before choosing an import or build command. Import the file into a new session;
do not send it through the ordinary JSON request body. Inspect the authoritative
completion receipt before retrying an interrupted activation or publication.

## Trace a supplied reference

For an exact baseline, use `sprite.js trace reference.webp --out new-folder --name baseline --json`.
It accepts static PNG/WebP, verifies decoded pixels against the rendered PNG, and
emits editable named rectangles, operations, atlas and a standalone preview. Use
`sprite.js open new-folder/baseline.project.json` for live browser editing;
replaying a large trace is slower. Preserve the
source and use a new output directory. Trace preserves supplied resolution and
background; it does not reconstruct the native grid or identify body parts.
For a dim non-exporting underlay instead, use `ref set` under Cell Operations.
See [trace limits and alpha behavior](../../docs/workflows.md#trace-a-reference-into-editable-shapes).

To convert a reference to a native grid first, follow the
[reference conversion recipe](../../recipes/reference-conversion/README.md). It is a
recipe, not a command: state the grid, palette budget, dither and alpha policy,
convert, run its `check.mjs` against the decoded PNG (exit nonzero on too many
colours, a fractional grid or an unstated alpha policy), then trace the converted
file. Trace has no grid or colour option and never quantizes.

## Replaying an ops file

For a repeatable asset build, use `sprite.js build sprite-project.json --json`.
Copy `<plugin-root>/examples/blink` into the user's project as a starting point;
never generate build outputs in the plugin cache. The config selects an `ops` file,
a Node `generator` or an inline `character`, `environment`, `native` (16×32 costumes and action poses), `creature` or `ui` recipe (`creature` builds quadruped, insect, arachnid, bird and blob animals with walk, attack, hurt and down tags; see its [README](../../examples/creature/README.md)), an explicit `output`, and `expectedTags`. Build isolates state
from live editing, verifies before publishing, and emits PNG, atlas, editable
project, contact sheet and self-contained preview. Inspect both contact sheet and
animation before integration. See the [build config](../../docs/workflows.md#build-a-repeatable-asset-project).

For source-linked construction steps and pixel contributions, enable bounded
`replay` in the build config, then read [construction replay](references/construction-replay.md).
This is immutable build evidence, separate from live editing and undo.

The config/ops/generator is canonical. Rebuild replaces its generated directory;
copy the editable project elsewhere before making a separate manual variant.
For operations on the existing live session, use `batch` below.

Use `sprite.js batch ops.json --json` for a machine-readable summary, or `--quiet`
for a concise summary and artifact paths. Both stop on the first failed op by
default. `--continue-on-error` attempts the remaining ops but still exits 1 if
anything failed. Never publish partial exports from a failed batch. See
[batch flags and summary fields](references/tool-reference.md#batch-mode).

## Core Drawing Workflow

For repeated motifs or compact source, use [part composition](references/composition.md).
`compose --file composition.json` expands named parts through stamps, tiles or
explicitly seeded scatter. It can snapshot selected shapes from another cell;
reapplying a prefix revises its owned output with stable IDs and one undo entry.
The browser exposes the same operation under **Tools → Compose reusable parts**.

For anime/16-bit RPG heroes, NPC casts, modular hair or outfit studies, load
[sprite character](../sprite-character/SKILL.md) before constructing the character.
It covers reference interpretation, proportions and front/profile consistency;
this skill supplies the drawing commands.

**Name every shape as you draw** — use the `--name` flag. Names enable later lookup by `move`, `recolor`, etc.

Draw order: background/large shapes first (lower z), details on top. Shapes outside the cell boundary render dimmed in the UI and are masked at export.

```
sprite.js draw rect    --cell 0,0 --x 0 --y 0 --w 5 --h 5 --color "#ff0000" --name bg
sprite.js draw circle  --cell 0,0 --cx 8 --cy 8 --r 5 --color "#00ff00" --name body
sprite.js draw ellipse --cell 0,0 --cx 8 --cy 8 --rx 6 --ry 3 --color "#0000ff" --name shadow
sprite.js draw line    --cell 0,0 --x1 0 --y1 0 --x2 15 --y2 15 --color "#ff0000" --name limb
sprite.js draw point   --cell 0,0 --x 5 --y 3 --color "#ffffff" --name highlight
sprite.js draw fill    --cell 0,0 --x 0 --y 0 --color "#0000ff" --name flood
sprite.js draw polygon --cell 0,0 --points "2,2 12,4 8,12" --filled true --color "#ff0000" --name blade
sprite.js draw polyline --cell 0,0 --points "0,8 4,4 8,8 12,4" --color "#ffffff" --name zigzag
```

Polygons/polylines move, flip, rotate, and group like any other named shape — prefer one named polygon over a pile of line/point shapes for angular forms.

To cut a hole or notch, draw the cutting shape with `--erase true` (point, line, rect, circle, ellipse, polygon or polyline; no color needed). An erase shape clears every shape below it in z-order, so `draw circle` then `draw polygon --points "8,8 15,3 15,13" --erase true --name mouth` gives Pac's wedge. It stays a named shape you can move, tween, hide or delete; shapes drawn after it paint over the hole. The background (transparent or chroma) shows through, never erased.

For brush strokes 2–4px thick, add `--width 2`–`4` to `line`, `polyline` or `arc`. A square brush is stamped along the 1px path (odd widths centered, even widths extend toward +x/+y) and emitted as named points `<name>_<i>`, so a wide stroke no longer moves as one shape. Width 1, the default, is unchanged.

Use `sprite.js view --cell 0,0` or check the web UI frequently to verify your work. The web editor, cell thumbnails and animation preview draw with the export's own shape rules, so patterns, ellipses, fills and erase shapes look as they will in the PNG; select and delete in the editor pick the shape that paints the clicked pixel (polygons included).

## Animation Workflow

The efficient pattern for multi-frame animation:

1. **Draw one frame completely** — get the composition right
2. **Copy to remaining frames** — `sprite.js clone-cell --from 0,0 --to "0,1 0,2 0,3"`
3. **Group for playback** — `sprite.js group create walk 0,0 0,1 0,2 0,3 --fps 8`
4. **Tween the motion** — `sprite.js tween ball --group walk --to 12,8 --ease out` interpolates position (and/or params via `--to-updates '{"ry":2}'`) across all frames in one call; fall back to per-frame `move-to` only for non-interpolatable adjustments
5. **Outline last, per frame** — outline points are a snapshot of each frame's edge and do not follow
   later moves or tweens. After the final edit, run `outline` on every frame; one batch op with a
   `--vars-file` list of cells (`{"command":"outline","cell":"{{cell}}","color":"#222034"}`) does it in
   one call. Copied outlines are recognized, so rerunning replaces them. A `border` cannot be rerun
   under the same name: on a moving part, add it after the motion, or delete its points and redraw it per frame.

For position-only changes across frames, `sprite.js clone` copies a single shape from one cell to another — useful when only one element moves.

Prefer `move-to` over relative offsets when you know the target coordinate — it's idempotent and easier to reason about.

## Shape Editing

For small pixel corrections, read the bounded region as text with `ascii read`,
then apply an `ascii patch`. Read [ASCII region editing](references/ascii-regions.md)
before using it: `.` keeps a pixel, `_` erases artwork, and `?` reports an unmapped
color that must be resolved explicitly. One patch is one undo entry; owned pixel
overlays remain named and editable. The browser's **ASCII** workbench uses the same
server operations.

```
sprite.js shapes   --cell 0,0                          # inspect shapes (z-ordered)
sprite.js move-to  ball --cell 0,0 --x 8 --y 4         # absolute position
sprite.js move     ball --cell 0,0 --dx 2 --dy -1       # relative offset
sprite.js resize   ball --cell 0,0 --updates '{"r":5}'  # change dimensions
sprite.js recolor  ball --cell 0,0 --color "#00ff00"    # swap color
sprite.js clone    ball --from 0,0 --to 0,1 --as ball2  # copy across cells
sprite.js delete   ball --cell 0,0                      # remove shape
sprite.js flip     limb --cell 0,0 --axis horizontal    # mirror in place (--about cell to mirror position too)
sprite.js rotate   bar  --cell 0,0 --deg 90             # 90° CW steps (--about cell to orbit cell center)
sprite.js undo     --cell 0,0                           # step back
sprite.js redo     --cell 0,0                           # step forward
```

## Cell Operations

```
sprite.js copy     --from 0,0 --to 0,1         # deep copy all shapes
sprite.js ref set art.png --cell 0,0            # tracing underlay in view/UI (never exported)
sprite.js mirror   --cell 0,0 --axis horizontal # flip whole cell (walk-left from walk-right)
sprite.js rotate-cell --cell 0,0 --deg 90       # rotate whole cell (spin frames from one pose)
sprite.js outline --cell 0,0 --color "#222034"  # outline the rendered silhouette (rerun to refresh)
sprite.js clear    --cell 0,0                   # remove all shapes
sprite.js name     --cell 0,0 --as idle_1       # name a cell
sprite.js view     --cell 0,0                   # render cell preview
```

## Groups

Cell groups organize frames into animation sequences. Shape groups let you move/recolor multiple shapes at once.

```
sprite.js group create walk 0,0 0,1 0,2 0,3    # create cell group
sprite.js group list                            # list all cell groups
sprite.js group add walk 0,4 0,5                # add cells to group
sprite.js group remove walk 0,4                 # remove cells from group
sprite.js group delete walk                     # delete cell group

sprite.js shape-group create --cell 0,0 face eye_l eye_r mouth   # create shape group
sprite.js shape-group list --cell 0,0                             # list shape groups
sprite.js move-group face --cell 0,0 --dx 2 --dy 0               # move all shapes in group
sprite.js recolor-group face --cell 0,0 --color "#ff0000"         # recolor all shapes
```

## Pixel technique notes

Hard-won recipes from real builds:

- **Outline a finished figure with `outline`, not per-shape strokes.** It traces the
  rendered silhouette of the whole cell, so overlapping parts get one outline.
  `--place inside` recolors the edge instead of growing the sprite; `--exclude`
  keeps accents such as eyes unoutlined. Rerun the same `--prefix` after edits;
  `border` remains the halo around chosen shapes. See [outline](references/tool-reference.md#outline).
- **Outline a filled circle with a same-radius unfilled circle drawn after it**
  — not a bigger backing disc. The renderer trims the 1px N/S/E/W tips of
  filled circles/ellipses; a backing disc one radius larger leaves nub
  artifacts at the cardinals where the trims disagree.
- **Thick arcs: `--width` for strokes, polygons for shaped crescents.** Concentric 1px arcs leave
  diagonal raster gaps. `draw arc --width 2`–`4` gives an even-thickness stroke. For a tapering crescent (sword slash, moon, rainbow),
  compute a filled polygon: outer arc swept one way, inner arc traced back.
  A build-script helper makes this a one-liner (see the generator-script
  pattern in the tool reference).
- **Repeat cells in a group for 4-beat walk cycles.** Groups accept the same
  cell more than once and export emits one frame per occurrence — so
  `group create walkd 0,1 0,0 0,2 0,0` plays `step-L, pass, step-R, pass`
  from three drawn frames. No duplicate art. For a plain back-and-forth
  (`closed, half, wide, half`), `group create chomp 0,0 0,1 0,2 --direction pingpong`
  exports an Aseprite `pingpong` tag instead; `reverse` is also accepted. Engines
  that honor tag directions (Phaser `createFromAseprite`, Aseprite importers) play
  it natively, as do the build `preview.html` and the editor preview. Terminal
  `view-anim` still plays groups forward.

## Detail tiers — when to use what

Match effort to on-screen size before drawing anything:

- **Game sprites (16×16–16×32, many frames):** simple forms, 5–20 shapes/cell;
  the auto lighting tools (`highlight`/`shadow`/`sphere-shade`) shine here;
  clone + tween across frames.
- **Showcase characters (32×48+):** 50–100 shapes; silhouette first; replace
  auto lighting with hand-placed 1px seam lights (auto blobs read as noise at
  this density); selective outlines in a darker step of the local color.
- **Environment cells (96×96+):** 300–1000+ ops; generator script mandatory;
  paint in depth bands back-to-front; single-phase dither rows for gradients;
  lead the batch with `clear` so rebuilds are idempotent.

Full recipes and the reasoning: [high-detail guide](references/high-detail.md) — read it before
attempting either of the higher tiers.

## Export

```
sprite.js pivot --anchor bottom-center   # set sprite origin (do this before export for characters)
sprite.js group fps walk 10              # animation speed -> atlas frame durations
sprite.js group direction chomp pingpong # tag direction: forward (default), reverse, pingpong
sprite.js export                         # gapless sheet PNG + Aseprite JSON atlas (<name>.atlas.json)
```

For explicit paths, use `sprite.js export --dest public/art` and
`sprite.js view --sheet --scale 4 --out review/contact-sheet.png`; then inspect
the PNG. When a game composites cells as layers at runtime (sky, swirl, land),
inspect the composite with `sprite.js view --stack sky,swirl_0,land --scale 4 --out
review/stack.png`: cell names or `R,C`, first at the bottom, each cell's erase
shapes staying within its own layer. Run previews separately from the batch. The atlas is Aseprite-format
JSON: cell groups become `meta.frameTags` (with their `direction`), group fps becomes per-frame `duration`,
and the pivot ships as a slice. Phaser needs an explicit origin in game code;
see [game integration](../game-integration/SKILL.md).

## Additional Resources

- [Tool reference](references/tool-reference.md) — complete flags, anchor points per shape type, group details
- [Sprite shading](../sprite-shading/SKILL.md) — multi-tier lighting technique, pillow-shading anti-pattern
- [Sprite motion](../sprite-motion/SKILL.md) — squash/stretch, shadow-as-elevation, timing, key poses
- [Sprite palette](../sprite-palette/SKILL.md) — palette selection, ramp-aware base colors, headroom, tradeoffs
- [Sprite composition](../sprite-composition/SKILL.md) — draw order, naming conventions, groups, sheet layout
- [Game integration](../game-integration/SKILL.md) — Phaser/Unity/Godot, full-game asset builds, app icons
- [Generated sprites](references/generated-sprites.md) — working with image-generation models:
  height calibration across runs, chroma instead of transparency, prompt
  construction, and the canonical walk/run pose vocabulary
- [Sprite verification](../sprite-verification/SKILL.md) — per-frame inspection, baseline alignment, in-engine loader checks before game integration
