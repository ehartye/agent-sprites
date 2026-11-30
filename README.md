# agent-sprites

<a href="https://ehartye.github.io/agent-sprites/"><img src="site/assets/scenes/night-station/scene.gif" width="49%" alt="Rain and neon reflections at a quiet night station"></a>
<a href="https://ehartye.github.io/agent-sprites/"><img src="site/assets/scenes/glasshouse/scene.gif" width="49%" alt="Sunlit glasshouse with butterflies and a rippling fountain"></a>
<a href="https://ehartye.github.io/agent-sprites/"><img src="site/assets/scenes/ember-workshop/scene.gif" width="49%" alt="An ember-lit workshop with forge sparks and curling steam"></a>
<a href="https://ehartye.github.io/agent-sprites/"><img src="site/assets/scenes/dusk-shrine/scene.gif" width="49%" alt="A floating shrine with falling water, lanterns and drifting petals"></a>

**[Explore the interactive field guide →](https://ehartye.github.io/agent-sprites/)** · Eight marquee features, four animated worlds, and editable source for everything above.

A pixel-art sprite authoring toolset for coding agents and 2D game projects, with a CLI, a live web UI, and a Claude Code plugin. Human collaborators watch and edit through the web UI while their agent works the CLI.

Built and battle-tested by shipping real games with it (SNES-style dungeon crawlers, a rhythm brawler) — every tool exists because a real build needed it.

## Collaborative preview workbench

Open the server's localhost URL to work on the same live draft as your agent.
For phone or remote viewing, run `agent-sprites preview create` and share the returned `url`.
The existing Full Preview controls render the selected project with read-only, expiring access.
See [preview links](docs/preview-links.md) for lifetime, revocation and network limits.

- **Sessions** switches among saved drafts; **Copy for edits** creates an independent session with its own save destination. All viewers on one server follow its active session.
- **All palettes** displays every preset together. Selecting a library swatch uses its exact color without changing existing artwork.
- **ASCII** reads a bounded region as text, reports unmapped RGBA colors, and applies one undoable patch with explicit keep and erase symbols.
- **Lighting** edits retained shape normals, material flags and attached lamps, enables cell lighting with an explicit palette policy, and previews color/normal/light channels through the shared server.
- **All tools** provides searchable forms for drawing, shading, transformations, groups, animation, references, saving and exporting. JSON parameters expose advanced options. Build, trace, atlas proof and verification forms run file workflows from the server's localhost page; restart remains a terminal command.
- **Pass design** downloads editable project JSON, PNG and atlas, imports a project into a new session, and saves a review note and selected frame in the portable project. Copy the handoff to give your agent the exact server port and session ID. Agents can read metadata and review at `GET /api/workbench/project-summary`, then fetch pinned frames on demand; `GET /api/workbench/project` retains the complete legacy snapshot.
- **Large editable projects** upload JSON or gzip directly to an owned validation job with progress and cancellation. The editor loads selected and visible frames on demand, shares cached native renders, and preserves compact geometry through editing and saves. See the [large-project workflow](skills/sprite-editing/references/large-projects.md).
- Expanded CLI batch operations can be pasted into **Apply agent operations**. Session creation and disk publication use their separate controls. The batch stops on the first failure; earlier edits remain applied.

Draft changes persist automatically. **Save project** writes the editable file on disk. Copies preserve animation timing and shape groups. Session guards stop stale tabs or in-flight batches from editing a different design after a switch. Large traces fit the canvas and have searchable, paged shape lists.

**Show traced baseline** hides/shows the generated `trace-000001` rectangle shapes
throughout your local view, leaving newly drawn shapes visible. **Show reference
image** controls an attached tracing underlay. These are view-only switches: saved
artwork and exports retain all shapes. Renamed traced shapes no longer belong to
that automatically recognized baseline. A new session starts with both visible.

## The core idea

Sprites are **named parametric shapes** (circle `ball`, rect `bg`), not raw pixel buffers. Shapes carry z-order, live in grid cells, support per-cell undo/redo, and are addressable by name for later edits (`move-to`, `recolor`, `resize`, `clone`, `flip`, `rotate`, `tween`). This gives an LLM semantic handles instead of pixel coordinates — the affordance that makes agent-driven pixel art tractable.

## Highlights

- **Compact composition** — reusable named parts, stamps, tiling and explicitly seeded scatter expand into editable shapes. Revisions retain IDs, reconcile owned output and undo together. See [the create/revise example](examples/composition/README.md).
- **Independent animation composition** — combine timed child projects through stamps, tiles and seeded scatter, retaining exact frame durations, isolated editable layers and each child's palette. See [the lantern garden example](examples/animated-composition/README.md).
- **Editable surface lighting** — flat/grid/bevel/dome/luma normals, solid/wall/unlit materials and attached colored lamps with bounded offline 2D diffusion. Color and normal atlases share packing, timing and pivots. See [the lighting example](examples/surface-lighting/README.md).
- **Original character study** — meet [Tessel, the Foldback](https://ehartye.github.io/agent-sprites/tessel.html): a six-footed creature with an unfolding shell, eight actions in both directions, editable geometry, paired normal maps and verified GIFs. See [the original art and motion source](examples/tessel/README.md).
- **Two cozy animated scenes** — [Marmalade’s little morning](https://ehartye.github.io/agent-sprites/cat.html) follows a cat tumbling from its wicker bed to play with yarn, then licking a paw and washing its face. Inspect the detailed 384×256 art at 20 fps, or [build both editable scenes](examples/cozy-cat-detail/README.md).
- **Regional text edits** — canonical ASCII readback and patches preserve source shapes; `.` keeps, `_` erases and `?` discloses unmapped pixels. See [ASCII region editing](skills/sprite-editing/references/ascii-regions.md).
- **Reusable characters** — a built-in JSON character source fits adult/child and rangy bodies, human/insectoid heads, two/four arms, expressive faces, eight-pose walks, travel clothing and fitted pressure suits; exports remain named editable shapes with an anatomical report. See [character recipes](examples/nonhuman-wayfinder/README.md).
- **Native 16×32 mannequins** — editable adult/child/large mannequins with eight-direction walk cycles and face-construction references, four-direction fitted wardrobes and animated wigs, and a synchronized browser reviewer. See [native character templates](examples/native-character/README.md) and the [eight-pose adult diagonal walk](examples/native-character/diagonal-walk/README.md).

- **Lighting automation** — `highlight` / `shadow` / `sphere-shade` place ramp-aware lighter/darker pixels along curved arcs inside the form (with optional `--dither`), compensating for the thing LLMs are worst at: hand-placing individual pixels
- **Pattern fills** — any filled rect/circle/ellipse/polygon takes `--pattern checker|stripes|sparse|scatter --color2 <hex>` for two-color dither fills in one op (pointillism, texture, gradients by band); `recolor --color2` swaps the second color later
- **Feedback loop** — `view` renders any cell/group/sheet to PNG (`--scale` for nearest-neighbor upscales, `--out` to a chosen path) that the agent reads back; the web UI mirrors every operation in real time over WebSocket
- **Game-ready export** — gapless sheet PNG + Aseprite JSON atlas (`meta.frameTags` from cell groups, per-frame durations from group fps, pivot slice; a one-shot tag carries `loop: false` and `repeat: "1"`, and counted loops are not supported). Phaser reads it directly but reads neither `loop` nor `repeat`. Unity and Godot have no importer for it (Unity's 2D Aseprite Importer reads `.aseprite` files, and the Godot Aseprite Wizard runs Aseprite itself), so copy a tested loader from [`examples/godot`](examples/godot/README.md) (Godot 4.7.2) or [`examples/unity`](examples/unity/README.md) (Unity 6000.6.0f1). Both honour the tag range, per-frame durations, all four directions, the loop flag (and `repeat: "1"` when `loop` is absent), trimmed offsets and the pivot, and are checked against the shared [`examples/atlas-fixtures`](examples/atlas-fixtures/README.md)
- **Batch mode + recipes** — JSON op arrays with `{{var}}` substitution and per-frame vars files; generate large builds from a small JS script (see `recipes/` and the `game-integration` skill)
- **Animation** — cell groups with fps, server-side `tween` with easing, cell mirror/rotate for direction variants, repeated cells for 4-beat walk cycles
- **Palettes** — pico8, gameboy, nes, cga; ramp-aware: pico8, db-16, db-32

## Install

### Managed CLI for coding agents and people

Install Node.js with npm, then use the `sprite-setup` skill from your installed
plugin. A checkout can run the same bootstrap:

```powershell
node ./scripts/setup.js
if ($LASTEXITCODE -ne 0) { throw 'CLI setup or version sync failed' }
node ./scripts/setup.js --check --json
if ($LASTEXITCODE -ne 0) { throw 'Version sync check failed' }
```

Setup copies this release's runtime into `~/.agent-sprites/releases/`, installs
lockfile dependencies there with `npm ci --omit=dev`, verifies the native `canvas`
and `better-sqlite3` bindings, and runs `npm link` from that managed copy. It does
not install dependencies in the plugin cache or link your checkout. No published
npm package is required. The global link uses your configured npm prefix; setup
reports its PATH directory if it is missing from the current environment.
The package's `allowScripts` policy permits dependency install scripts for
`canvas` and `better-sqlite3` so npm can prepare their native bindings for the
active Node ABI.

Run setup again after a plugin update. Releases are identified by version, content,
platform and Node ABI; matching installs are reused, and old releases are retained.
An optional `AGENT_SPRITES_HOME` overrides the managed home and must be consistent
between setup and use. Saved sessions live in the managed home too, at
`~/.agent-sprites/session.db` (see [where sessions live](#where-sessions-live)).

**Every sprite skill uses the checked launcher** from its loaded plugin:
`node "<plugin-root>/scripts/run-managed.js" <command> ...`. It requires the
matching external install and never falls back to PATH, a checkout, or the plugin's
bundled CLI. The linked `agent-sprites` command is also available for shell users.
Run commands from your game/project directory to preserve relative asset paths.

The version sync check compares plugin/package/lockfile metadata, runtime contents,
native dependencies, npm link target, and a running server's version and install
root. A stopped server is valid. A mismatched server blocks operations; stop the
known old server when safe or choose an unused `SPRITE_PORT`, then rerun the check.
Setup never stops an existing server automatically.

### Optional Claude Code plugin

```
/plugin marketplace add ehartye/agent-sprites
/plugin install agent-sprites@agent-sprites
```

Then invoke `/agent-sprites:sprite-setup`, or run
`node "<plugin-install-dir>/scripts/setup.js"`. The setup skill installs and links
the external runtime and performs the version sync check.

### Upgrading from claude-sprites

The repository and plugin are now named `agent-sprites`. Install the new plugin name above, then disable the old `claude-sprites` plugin to avoid duplicate commands. Saved sessions move to the managed home automatically (see [where sessions live](#where-sessions-live)), and the default project output remains `assets/claude-sprites/<name>/` for compatibility. Existing local checkouts can keep their folder name; update their remote with:

```
git remote set-url origin https://github.com/ehartye/agent-sprites.git
```

## Quickstart

Run from the project where assets belong. This PowerShell example creates two
named frames of a blinking robot, exports only PNG + atlas into `public/art`,
and writes a 4× contact sheet into `review`. The helper stops on command failure.

```powershell
function Invoke-Sprite {
    agent-sprites @args
    if ($LASTEXITCODE -ne 0) { throw 'agent-sprites command failed' }
}
Invoke-Sprite new robot --size 16 --rows 1 --cols 2 --palette pico8
Invoke-Sprite draw rect --cell '0,0' --x 3 --y 3 --w 10 --h 10 --color '#c2c3c7' --name body
Invoke-Sprite draw rect --cell '0,0' --x 5 --y 6 --w 2 --h 2 --color '#1d2b53' --name eye_l
Invoke-Sprite draw rect --cell '0,0' --x 9 --y 6 --w 2 --h 2 --color '#1d2b53' --name eye_r
Invoke-Sprite clone-cell --from '0,0' --to '0,1'
Invoke-Sprite resize eye_l --cell '0,1' --updates '{"h":1}'
Invoke-Sprite resize eye_r --cell '0,1' --updates '{"h":1}'
Invoke-Sprite name --cell '0,0' --as robot_open
Invoke-Sprite name --cell '0,1' --as robot_blink
Invoke-Sprite group create blink '0,0' '0,1' --fps 2
Invoke-Sprite export --dest .\public\art
Invoke-Sprite view --sheet --scale 4 --out .\review\robot-contact-sheet.png
```

Inspect both frames in the contact sheet and play `Invoke-Sprite view-anim blink
--loops 3`. For a supplied `ops.json`, inspect its lifecycle/destination commands,
then use `Invoke-Sprite batch .\ops.json --json` instead of duplicating its build.

Export is 2D only: this plugin has no route to 3D meshes. For mesh building, use the separate agent-meshes plugin.

With dependencies installed, the sprite server starts on the first CLI call.
The UI at `http://localhost:3377` shows every operation. If another app owns that
port, set `$env:SPRITE_PORT = '3378'` to an unused port and use its matching URL.
A service identity mismatch fails clearly; leave the other application running.
Different ports do not isolate the shared session database.

For a separate workbench database, set `SPRITE_DB_PATH` to an absolute SQLite
file path before starting the server. Tests supply a private temporary database per
test file, inherited by CLI-spawned servers, and remove it after shutdown.

### Where sessions live

Saved sessions are kept in `session.db` in the managed home: `~/.agent-sprites/session.db`,
or `$AGENT_SPRITES_HOME/session.db` when that is set. `SPRITE_DB_PATH` overrides both.

Releases 0.106.0 and earlier kept them in `~/.claude-sprites/session.db`. The first time
a newer server starts with the default location and finds no `session.db` in the managed
home, it copies the old database there through SQLite, so writes still in its `-wal` file
come too, checks the copy, and leaves a `MOVED.txt` note in the old folder. The old sessions
are left in place, never emptied or removed, because older releases still use them. Delete
`~/.claude-sprites` yourself once no release 0.106.0 or earlier runs on the machine.
After the copy the two databases are separate: sessions saved by an older release later
do not appear in the new one. If the copy cannot be made or checked (for example, an
older server wrote during it), the server logs why and uses the old database for that
run, then tries again on its next start.

For POSIX shells, run sequences with `set -e` and call `agent-sprites` directly.
For host-specific paths and setup, see [CLI setup](skills/sprite-editing/references/cli-setup.md).

### Batches and output files

- `batch ops.json` stops at the first failure; `--continue-on-error` attempts the
  remaining operations and still exits 1 when any operation fails.
- `--quiet` prints the final summary and artifact paths without successful-op
  chatter. `--json` emits one JSON summary with `ok`, `total`, `attempted`,
  `succeeded`, `failed`, `errors`, `session`, `artifacts`, and `exports`.
- `new --dest public/art` stores `public/art/<name>` as the session destination;
  `export --dest public/art` writes directly into `public/art` for that export.
- Edits are drafted automatically in SQLite. `save` explicitly writes project
  JSON, normally into the session destination. Omit `save` when assets should
  contain only `<name>.png` and `<name>.atlas.json`.

Do not publish outputs from a failed batch, even if some export operations ran.

### Rebuild a project's complete asset set

Keep one list of build configs, including character, suit and wardrobe variants,
instead of separate shell loops that can miss assets after a tool update:

```json
{
  "version": 1,
  "projects": [
    "asset-src/cast/sprite-project.json",
    "asset-src/player-suit/sprite-project.json",
    "asset-src/ui-font/sprite-project.json"
  ]
}
```

Save this as `sprite-projects.json`. Paths resolve relative to that list, while
each build config retains its own relative source and output paths.

```powershell
agent-sprites build-set ./sprite-projects.json --check --json
agent-sprites build-set ./sprite-projects.json --json
```

`--check` reads files without executing generators, starting a sprite server or
writing outputs. It exits 1 if any project needs attention and reports why: a
different tool version or declared source/toolchain identity, changed inputs or artifact bytes, missing artifacts,
malformed or unsafe records, or legacy output without provenance or final-byte
integrity. Successful builds record tool/version and declared identity, SHA-256 input hashes, and exact
final artifact byte counts and SHA-256 hashes in `sprite-manifest.json`;
the existing version 1 manifest fields and file roles remain compatible.
An old receipt without `integrity` is explicitly uncertified
(`output-integrity-missing`); checking does not repair files or add a receipt.
Rebuild deliberately from the canonical inputs when adopting the new producer.

For one generator or ops project, save a new list beside its config (do not overwrite the config):
`{"version":1,"projects":["./sprite-project.json"]}`. Run
`agent-sprites build-set ./sprite-projects.json --check --json` after saving that list as `sprite-projects.json`.
Single-project `build --check` only validates inline tileset `.pxl` sources; it does not check generator syntax or
published-output freshness. A current build-set result does not prove that a generator will run successfully now;
normal build failures still fail. Both check routes are read-only and need no server.

`agent-sprites app-icons app-icons.json [--check]` builds the web app icon set (192 and 512 icons, maskable 512, apple-touch 180
without alpha, 16/32/48 favicons, `favicon.ico`, optional 1200x630 share card) from three tiles of a built tileset using whole-number
scales only. The config needs `version`, `atlas` and `output`:
`{"version": 1, "atlas": "built/icons.atlas.json", "output": "icons"}`. The [app icons recipe](examples/app-icons/README.md)
is a complete working example with the tile layout, every field, the output files and a matching web manifest.

To look at tiles composed into rooms, fence runs or icon boards, `agent-sprites tileset-preview layout.json --out sheets
[--scale N] [--night]` stamps built frames from a small JSON layout (autotile glyphs pick `<prefix>_<mask>` from
neighbours); see `examples/tileset/README.md`.

For tileset projects `--check` also parses the `.pxl` sources, so a row typed a
character short is reported as `source-invalid` with its file and line (status
`invalid`) instead of waiting for a rebuild. To check one project's sources
without building, run `agent-sprites build ./sprite-project.json --check [--json]`:
it lists every wrong-width row (file, line, tile, expected and actual width) and
unknown palette character, writes nothing, needs no server and exits 1 on any
problem, so it fits a CI step or a pre-commit hook. This single-project
`build --check` validates sources; use `build-set --check` to inspect published
artifact integrity.

The config and its ops file or generator script are tracked automatically.
Declare generator imports, palettes, source images and other dependencies in
the build config's optional `inputs` list (paths relative to that config):

```json
"inputs": ["../shared/palette.json", "./character-parts.mjs"]
```

Declare every external file that affects the result; imports are not discovered
automatically. Freshness checks compare recorded inputs, the tool name/version and declared identity,
and every recorded final artifact's byte count and SHA-256. Changed bytes report
`output-changed`; missing or unreadable files report `output-missing`.
`manifest-invalid` covers malformed, incomplete, extra, self-referencing, or
unsafe records, duplicate names, unlisted output files, and linked artifacts,
manifests or output directories. Same-version producer source changes report
`tool-source-changed`; Node/process or resolved package-version changes report
`toolchain-changed`. Missing legacy identity reports `tool-identity-missing`,
and malformed identity reports `tool-identity-invalid`. Checks never upgrade
receipts. A source/metadata change during inspection invalidates the whole set
with `tool-changed-during-check`. `verify` remains the structural PNG/atlas validation command. Neither
byte freshness nor structural validation certifies artwork quality or a game's
later transformations.

`build.tool.identity` is additive version 1 metadata: `source` records algorithm
`sha256-runtime-source-v1`, scope `package+lock+scripts+server`, and a full lowercase
SHA-256; `node` records the executing full Node version, modules ABI, platform and
architecture; `dependencies` records resolved `canvas`, `better-sqlite3` and `sharp`
npm versions. Resolution is anchored to the producer, including packages whose
exports hide package.json, and does not load native bindings to read metadata.
Source traversal starts with package.json, package-lock.json, scripts, server in
that order, sorts each directory, rejects source links, and hashes relative POSIX
name/NUL/content/NUL. js/mjs/cjs/json/html/css/svg/txt CRLF becomes LF; other bytes
remain exact. Root relocation preserves identity. Any byte change within that
broad source scope, even an unrelated helper/launcher change, can invalidate every
project; Node patch/platform differences can invalidate identical output pixels.

This declared scope does not fingerprint native binaries, system libraries,
fonts, transitive packages or exact loader-read bytes. Equal identity does not
promise pixel reproducibility or certify aesthetics. Builds capture an immutable
source/package baseline before loading the producer graph and fence each attempt
before publication. A long-lived producer whose disk source or package metadata
changes refuses builds with `restart required`; checks can inspect current disk
identity without rendering. Restart deliberately after development edits. A
change restored before the end hash is outside this bounded mutation fence.

Builds run in list order, so derived sheets can follow their base sheets. Each
project uses the existing isolated, verified publication path. A failure stops
the list and preserves that project's previous output; earlier successful
projects remain published and later projects are reported as skipped. Treat
the whole set as ready only when the command exits 0. Duplicate configs and
overlapping outputs/source directories are rejected before the first build.

Try the checked-in example with
`agent-sprites build-set examples/sprite-projects.json --json`, then run it with
`--check --json` to inspect the blink, font and skin outputs.

### Verify exported files

`Invoke-Sprite verify .\public\art\robot.atlas.json --expect-tags blink --contact-sheet review.png --report review.json --json`

For continuous-outline character art, add `--outline-colors "#39283f"` (0.22.0+).
The optional pixel check rejects exposed fill colors or translucent pixels along
the four-neighbor boundary of each distinct packed frame. It reports counts and
up to 16 packed-frame-local coordinates per failing rectangle. Multiple outline
tones may be comma-separated. Omit it for intentionally broken/no-outline styles.
Build configs can enforce the same check with `"outlineColors": ["#39283f"]`;
a contour failure preserves the last successful build.

Static art can declare its required frame aliases too:
`Invoke-Sprite verify .\public\art\garden.atlas.json --expect-frames seed,wingnut,planter --json`.
Frame names match exactly, including case. Missing names fail verification with
`missing-frame`; both array and JSON-hash Aseprite atlases are supported.

For a long list, use `--expect-frames-file .\required-frames.json` instead of
`--expect-frames`. The UTF-8 JSON file contains an array of exact, unique,
nonempty string IDs, with at most 100000 IDs and 2 MiB of file bytes. Names are
not trimmed, split on commas, or case-normalized; `[]` declares no required IDs.
The two options are mutually exclusive. File paths resolve from the working
directory. Missing, malformed, invalid-type, duplicate or oversized input fails
before verification or review writes. Report/contact destinations cannot
overwrite this input file, including through file links. Without explicit
report/contact destinations, verification only reads files.

This offline command reads the actual PNG and atlas without contacting a sprite
server. It checks image dimensions, frame and trim bounds, unique names, positive
durations, animation ranges/directions, and required tags. It accepts repeated
rectangles. The nearest-neighbor contact sheet shows each unique source rectangle
once as a bordered card: the art on top and its label band directly beneath it
(name, `+N` for further aliases, and every atlas index that uses it, `#0,8,16`),
with a gutter between cards so a label always belongs to the art above it, in a roughly square grid; the report's `contactSheet` records
`tiles` and `frames`. Every frame is still validated.
Empty frames produce warnings. Structural failures return a nonzero exit code;
passing does not certify artwork, facing, or animation quality. Inspect the
contact sheet and play the animations before integrating them.

Pixel-hygiene thresholds are off unless given, count only fully opaque pixels and
fail the run (exit 1) when they trip: `--orphan-pixels` (an opaque pixel with no
same-colour 8-neighbour; diagonal staircases pass; code `orphan-pixels`),
`--max-colors N` (`palette-budget`) and `--min-color-pixels N` (`rare-colors`).
`--allow-colors "#fffaf0"` exempts deliberate lone colours, such as an eye
highlight, from the orphan and rare-colour checks. Deliberate dithering and
anti-aliasing also trip `--orphan-pixels` and `--min-color-pixels`, so allow their
colours or leave those options off for such art.

`Invoke-Sprite verify public/art/hero.atlas.json --orphan-pixels --max-colors 12 --allow-colors "#ffffff"`

`--review` adds an advisory report: distinct opaque colours per frame and per tag,
a value ladder (distinct gray levels, lowest, highest and spread) and the WCAG
contrast ratio of pairs you declare with `--pairs "#a:#b,#c:#d"` or
`--pairs-file pairs.json` (a JSON array of `["#a","#b"]`; the two are mutually
exclusive and print only with `--review`). `--min-contrast 4.5` marks a pair below
that ratio `belowMin`; a pair naming a colour absent from the atlas shows
`present: false`. The review never adds an error or warning and never changes the
exit code. It does not include a colour-vision palette distance.

`Invoke-Sprite verify public/art/hero.atlas.json --review --pairs "#f0e0c0:#202030" --min-contrast 4.5`

```text
Review (advisory, not enforced):
  atlas: 4 colors, ladder 4 levels (33 to 255, spread 222)
  tag idle (frames 0 to 1, 2 rects): 4 colors, ladder 4 levels (33 to 255, spread 222)
  pair #f0e0c0:#202030: contrast 12.31:1, present true, belowMin false
```

To check that every layer of a game screenshot renders at the same whole-pixel
step, run `Invoke-Sprite pixel-step shot.png --crop 4,4,20,20 --coverage 0.9 --json`.
It counts same-colour runs along rows and columns (transparent pixels break a
run; crop `x1,y1` are exclusive) and prints the largest step k, searched down
from 12, for which at least the coverage share of runs are multiples of k, plus
the common run lengths and their counts.

```text
Pixel step: 2
Coverage: 0.9
Runs (length x count): 2 x 48, 12 x 24, 16 x 8
```

### Scrub source-linked construction

Enable `"replay": { "cells": ["0,0"], "maxSteps": 512 }` in a build config.
The build records selected-cell changes after actual operations, with source
hashes, operation identity and exact JSON pointers or explicit source positions.
Construction evidence is saved in the editable project and an integrity-tracked
`construction-replay.json` artifact. Final artwork pixels stay unchanged.

`Invoke-Sprite replay .\dist\hero.project.json --list --json` lists recorded
steps. To inspect one offline, run `Invoke-Sprite replay .\dist\hero.project.json
--cell 0,0 --step 3 --out .\step-review-01 --scale 4 --json` with a new output
directory. The result includes Before, After, Contribution and Changed-pixel
mask PNGs. Deletions are transparent in Contribution and visible in the mask.

Open the editable project and choose Workbench → **Replay** for the same views.
Scrubbing is read-only; live edits and undo remain separate. The panel compares
live pixels/state against final construction. See the
[contract and bounds](skills/sprite-editing/references/construction-replay.md)
and [diagnosis example](examples/construction-replay/README.md).

### Preview exported base and overlay atlases

`Invoke-Sprite atlas-proof .\proof.json --out .\review-01 --json`

Compose exported atlas tags or explicit frames into a verified GIF, complete PNG
frames, contact sheet and timing/color report. It restores trim offsets and packed
rotation, supports source-size anchors and frame-specific pivots, and includes
the complete joint period of looping tracks. One-shot tracks hold their last pose.
The output directory must be new, inside an existing parent directory. Inputs
are hash-checked again before publication; the active session stays unchanged.

The browser's **Preview base and overlay atlases** tool runs the same service,
with an animated preview, pause/play and GIF download. See the
[proof config and limits](skills/sprite-export/references/atlas-proof.md) and
[two-source example](examples/atlas-proof/README.md). GIF timing has 10 ms
resolution and palette colors can change; the report measures both after decoding.
Partial alpha requires an explicit matte. PNG frames retain canonical colors.

### Author editable surface lighting

For retained normals, lamps and an offline color bake, use the browser's Lighting
tab or `surface`/`lighting` CLI commands. An explicit `rgb` or `nearest` policy
controls palette conversion. Visible authored normals automatically export a
matching `.normal.png` and `.normal.atlas.json`; `--normal true|false` overrides
automatic inclusion. Normal directions retain source alpha and use green-up
encoding. Read [surface authoring and paired exports](skills/sprite-shading/references/surface-lighting.md)
for complete schemas, transform behavior, bounds and review steps.

### Trace a reference into editable shapes

`Invoke-Sprite trace .\reference.webp --out .\reference-baseline --name reference --json`

Trace accepts a local static PNG or WebP and writes a **new** directory containing
an editable project, rendered PNG, Aseprite atlas, replayable `operations.json`,
pixel-comparison report and standalone preview. Open `reference.project.json`
with `Invoke-Sprite open` to edit it in the live browser UI. Tracing itself is
offline and leaves the active session untouched.

Every horizontal color run becomes a named filled rectangle; identical runs on
adjacent rows merge vertically. The tool retains the delivered image's resolution,
background and decoded 8-bit sRGB colors. It does not infer the original pixel
grid, remove backgrounds, quantize colors, or identify anatomical parts. A large
resampled reference can therefore produce thousands of shapes. Its portable
project loads directly; replaying that many operations through `batch` or `build`
is substantially slower.

Before publishing, trace decodes the actual rendered PNG and compares every pixel
with the decoded source. Invisible RGB at alpha zero is ignored. Canvas rounding
can change semitransparent RGB; such inputs fail without publishing a purported
exact baseline. Limits are 32 MiB input, 4 million pixels, 8192 pixels per side and
100,000 shapes. Animated inputs and existing output paths are rejected. Use a new
output directory for each variant; the source is never changed.

To trace a reference at its native grid and a stated colour budget, convert it
first with the [reference conversion recipe](recipes/reference-conversion/README.md).
It is a documented recipe, not a command: its `check.mjs` decodes the converted PNG
and refuses a colour count above the budget, a fractional grid or an unstated alpha
policy before the PNG is traced. Trace itself stays lossless.

### Build a repeatable asset project

Copy `examples/blink` into your game project's source tree, then run
`Invoke-Sprite build .\asset-src\blink\sprite-project.json --json`.
Paths in the config resolve relative to that file, regardless of your shell's directory:

```json
{
  "version": 1,
  "ops": "operations.json",
  "output": "dist",
  "expectedTags": ["blink"],
  "expectedFrames": ["open", "closed"],
  "scale": 4
}
```

Use `"generator": "generate.mjs"` instead of `ops` for a Node script that writes
an operations array to stdout. Optional `args` is an array of string arguments;
the generator runs in the config directory, with a 60-second timeout. Run only
generators you trust: they execute as ordinary local code. Generator diagnostics
belong on stderr. Both inputs use existing batch operations, beginning with one
`new`; omit `save`, `export`, `ref`, and further `new` operations.

Generator stdout streams to owned temporary storage with a 512 MiB default bound;
the complete operations document is parsed after capture. Build progress goes to
stderr while `--json` keeps the final report on stdout. The browser's **All tools
→ Build a project** shows streamed phases, bytes and operation progress. A cancel
request stops work at supported boundaries; once publication is committing, wait
for the receipt to learn whether it committed or restored the previous output.
An interrupted browser request alone cannot confirm rollback.

Add `"projectFormat": "shared"` to write a compact V2 editable project artifact.
Existing configs default to expanded V1. File imports retain V2 in drafts and
default saves; **Pass design → Expanded (V1)** produces a separate file for older
consumers. See [large editable projects](skills/sprite-editing/references/large-projects.md)
for import limits, explicit save formats and progressive loading behavior.

Build uses a fresh in-memory session and a temporary loopback API (a refused loopback listen is reported with the
operating system's error code and address), independent of
your editing server and its database. Operations run sequentially through the
same routes over a reusable native HTTP connection. Isolated builds skip per-operation draft
snapshots and serialize the final editable project once; interactive sessions
continue to autosave each edit. It stages and structurally verifies all
outputs before publishing: PNG, Aseprite atlas, editable `.project.json`, labeled
contact sheet, verification report, captured operations, and `preview.html`.

Every build also writes `sprite-manifest.json`: `format`, `version: 1`, the project
`name`, its `source` (`ops`, `generator`, `character`, `environment`, `native`, `creature`, `ui`, `tileset` or `animation`), the recipe
`kind` when it has one (for example `furniture` or `font`), the recipe `report` file, and a
`files` map using the same keys as the build's `artifacts` result (`sheet`, `atlas`,
`environmentReport`, `uiRuntime` and so on). Every name is relative to the manifest,
so a game can copy the output directory anywhere and load the sheet, atlas and report
from the manifest instead of guessing URLs from the recipe kind.
Its additive `integrity` map records `{bytes, sha256}` for each unique portable
basename in `files`, plus the fixed `.agent-sprites-build.json` ownership marker.
`bytes` is a nonnegative safe integer; `sha256` is 64 lowercase hexadecimal
characters.
The snapshot covers all final emitted bytes, including verification, reports,
editable project, operations, preview, and any runtime or bootstrap files;
omitted artifacts have no records. The marker is covered as emitted ownership
metadata, without promising identical metadata across machines. Before
publication, the final staged inventory must match the declared artifacts and
marker exactly, with regular files and no links or duplicate names. The manifest
is excluded from its own integrity map and serialized last to avoid a hash cycle.
Copy the complete output directory to retain its portable receipt. Existing
output names, file roles, and independent game software pins stay unchanged;
upgrading the producer does not regenerate game art automatically.
Open the self-contained preview directly in a browser to play tags at their
exported durations, pause, step, and zoom. Saved projects retain cell groups,
animation speeds, shape groups, names and pivots when reopened.

Optional `trim: true` publishes a trimmed atlas (opaque bounding boxes with real
`spriteSourceSize` offsets, the layout Phaser honors; the loaders in `examples/godot` and `examples/unity` apply the offsets);
it needs a transparent background and is not available for UI builds. `export
--trim true` does the same for a live session.

Optional `expectedFrames` lists the exact static aliases your game consumes;
`expectedTags` lists its animations. Both default to no required names. Use these
contracts to catch a renamed or omitted crop, prop, or animation before integration.
A missing frame fails the staged build and leaves the previous export untouched.

Output must be a new directory or an existing empty one: a build claims an empty
directory and writes its ownership marker there. A directory that holds anything,
even a hidden file such as `.gitkeep`, is refused with `Output directory is not
owned by this build config. Choose a new or empty output directory.` Rebuilds
replace only a directory marked as owned by the same config, refuse extra files,
and preserve the last successful build on failure. For example, with `"output": "out"` in the config:

```powershell
mkdir out
Invoke-Sprite build .\sprite-project.json --json
```

A `.build-lock` beside the output prevents concurrent
builds; after a crashed process, confirm it has stopped before removing that lock.
Ownership follows the config's relative path from the output, so copying a project
and its output together preserves rebuilds when their layout stays the same.
Outputs created before 0.15.2 must be rebuilt once at their original location to
upgrade ownership before copying; otherwise choose a new output directory.
Configs and outputs on different Windows drives retain absolute ownership.
On Windows, transient `EPERM`, `EACCES`, and `EBUSY` errors during publication
renames receive up to five asynchronous retries (50, 100, 200, 400, and 800 ms).
The same bounded retry covers moving the previous output aside and restoring it
if publication fails. Other errors fail immediately. No destination is deleted
to force a rename; if restoration also fails, the error identifies the retained
backup directory so the previous build remains recoverable.
On Windows, build before starting the game dev server when possible. If these
retries exhaust, the previous output remains intact; the error identifies paths,
not the process holding them. Pause only a positively identified, authorized
related reader, rerun the build once, then resume it regardless of the result.
Preserve unknown shared services. If the retry still fails, inspect the path and
its handle owner; do not retry indefinitely or copy generated files into place.
The config plus its source files (including referenced child projects for `animation`) is canonical: edits to the generated project are
overwritten on rebuild. Copy it elsewhere before making a separate hand-edited variant.

For shared adult/child body profiles, expressions and suits, use the built-in
[`character` source](examples/nonhuman-wayfinder/README.md). For non-humanoid animals, insects, arachnids,
birds and crawlers use the [`creature` source](examples/creature/README.md). Choose exactly one source:
`ops`, `generator`, `character`, `environment`, `native`, `creature`, `ui`, `tileset`, or
[`animation`](examples/animated-composition/README.md). No game-local generator is required.
For 16×32 Stardew-style costumes (wasteland motif library, tool-swing, watering, hurt and
collapse poses, presets), declare an inline [`native` source](examples/native-character/README.md#inline-native-build-source):
JSON only, no copied scripts. A game that ships the output sets `"omit": ["project", "operations",
"preview", "contactSheet"]` to publish just the sheet, atlas, manifest, report and playback runtime.
Review a true idle pose before judging a paused walk frame. The character report
includes profile shoulder/hip measurements and actual heel/ball/toe landmarks; its
neutral standing checks do not constrain moving feet to the same vertical line.
Paired anatomy, a separate pelvic mass, and heel/flat/toe shapes are shared across
the cast. Consume the exported stride and cadence for distance-driven playback;
profile contact is calibrated, while front/back views retain projected depth cues.
Follow the [character review procedure](examples/nonhuman-wayfinder/README.md#review-and-iterate)
for separate raw blind reviews, guided measurement, silhouettes and playback.

For repeatable terrain, aligned pressure-habitat layers and furniture, use the
[`environment` source](examples/environment/README.md). It exports editable named
shapes plus `environment-report.json` with floor, door, wall and furniture collision
geometry. Games can consume that geometry alongside the atlas to keep walkable
space aligned with the art. Terrain recipes provide deterministic variants;
`terrain-transition` supplies 47 neighbor-aware path masks with rounded corners,
irregular shoulders and four seam-compatible variants. The wasteland set (dust, sand,
gravel, rubble, concrete, asphalt, ash, mud, slag, fused-glass, salt-crust, clay, animated water, tilled-soil and
tilled-soil-wet), inline `customMaterials` (a four or five colour ramp with `deep`, `grain` none, soft or lattice, `rimRoles`, the `bedding`, `crystals` and `sheen` patterns, and 1 to 4 `variants` of an animated material, which grows the tile set to at most 4 frames times the variants, and the atlas by two frame entries per tile), and `terrain-overlay` (alpha-edged 47-mask encroachment overlays plus base
tiles from one build, optionally with a 1 px lit rim, rounded concave corners and rimless `-soft` twins via `overlayEdge`) give an open-ended ground sandbox; see
[wasteland terrain](examples/environment/README.md#wasteland-terrain-custom-materials-and-overlays). World-space coasts (`overlayEdge.world`, `animate`, top-level `overlays`, 0.87.0) are in [the overlayEdge.world section](examples/environment/README.md). The
habitat kit offers cottage, workshop, kitchen and barn styles with distinct roof
silhouettes and matching interiors, alongside the historical default pressure
vessel. Each style keeps the same reported navigation geometry.

For regular grids of tiles, props, item icons and crop growth stages, use the [`tileset` source](examples/tileset/README.md):
plain-text `.pxl` art, recolour templates, animations and procedural 47-mask wall, floor and roof sets in selectable
materials, with a name-to-index report.

For bitmap text and reusable nine-slice controls, use the [`ui` source](examples/ui/README.md).
Font and skin recipes export editable named pixel rectangles, tone variants, metrics,
`ui-report.json`, and a portable `ui-runtime.mjs` compositor that draws atlas images
without platform fonts. Font builds also publish `font-proof.png` (every glyph in all
four tones at 3×, then wrapped multiline sample text, drawn through the portable
runtime) with `font-proof.json` glyph boxes, and an embedded `ui-boot.mjs` for
loading/error UI. For Phaser `BitmapText`, `resolveFontText` maps unsupported display
characters to the exported fallback; keep the original string for storage and game
semantics. Message skin families include `message` (utility), `speech`, `specimen`,
`specimen_mount`, `specimen_label` (mint label with ink text), `note` (paper),
`notification`, and `warning`. Their report metrics include six-pixel fixed
insets, twelve-pixel content padding, minimum dimensions, and `textTone`.
Use the exported metrics with a positive integer physical footprint per source
pixel. Native contextual UI may use fractional local scale `P / S` under its
declared uniform local-to-physical mapping; use the
[pure placement and resolution helpers](examples/ui/text-metrics.md#explicit-mixed-resolution-projection)
to quantize physical paint separately from semantic hit/focus/clip geometry.
Portable Canvas drawing retains its integer scale and position guards. The separate
`scrim_solid` frame is opaque pixel art; composite it at its reported `opacity`
(0.48) to quiet the world behind a dialog. Historical skin frames and regular /
compact font colors remain unchanged. A third `face: "display"` gives 2× logo and banner lettering, `kind: "logo"` builds a ready-made stacked title logotype (sun, wheat, lit lettering), every font draws symbols (heart, skull, check, star, moon, bolt, drop, wheat, lock) inline, the wasteland skin adds colour `sym_*` icons, and sheets pack near-square (`verify --max-aspect`). The portable runtime also exports
`getOpaqueBounds(imageData)` and pure `pixelFit(bounds, destination, {padding})`
to crop transparent padding and center artwork at a uniform integer scale.
`pixelFit` returns `{x, y, width, height, scale}` for native engines such as Phaser
without requiring a Canvas context. `drawPixelFit(ctx, image, bounds, destination,
{padding})` draws with the same fit. Empty art and boxes too small for 1× return
`null`; no fractional shrinking or overflow is introduced.

For common dialogs, menus, forms, lists, reading views, notices and HUDs, use the
[shared native component contract](examples/ui/native-components.md). This is an
producer-owned contract, verified by `npm run test:ui` and `npm run test:ui:native`. The native proof is a local command that no CI job runs; beyond the themed WebGL2 and Canvas cases it covers compressed tiling with the `readSourceRGBA` port (uniform and detailed art), wrong-period and wrong-density negative controls that must be detected, and prelaid text (a double space, and "Card 7B" at zoom 1.5).
Producer releases depend on these checks and the established plugin release checks;
each host independently pins and verifies its adoption. It supplies stock components/families, themes, layout, interaction
and a native Phaser host through `ui-index.mjs`. Games provide authored models,
content, action authorization, immutable assets, resolution mappings and application
extension renderers; the shared host owns stock painting and its resource lifetimes.
Pin the complete closure published by Node-only `server/build/ui-software.mjs`:
eight `.mjs` files, their eight `.d.mts` files and `ui-software-manifest.json`.
Verify its inventory, byte counts, hashes and producer identity against the accepted
source; a consistent manifest alone does not authenticate that source.

UI output may live in a game's `public/` directory as URL-served assets. For the
historical independent low-level helpers, bundled source loads its JSON/reports
through Phaser's loader/cache and imports one
unchanged canonical `server/build/ui-runtime.mjs` Git blob pinned outside `public/`
with commit/version/path/SHA-256 attribution and byte-preserving Git attributes.
Default builds verify that committed software pin without a producer installation;
explicit upgrades replace it independently of historical font/skin exports.
`resolveFontText`, `pixelFit` and `getOpaqueBounds` remain independently usable pure
helpers; that low-level path leaves native rendering, controls and lifecycle with
the game. Its single-file pin is not the shared framework's complete software pin.
See the [bundler layout and Phaser cache examples](examples/ui/README.md#bundlers-and-public-assets).

UI builds also publish the independent `ui-action-group.mjs` module as
`manifest.files.uiActionGroup`. Its [measured action-group API](examples/ui/action-group.md)
selects equal-width native row/grid/stack topology or places fixed authored-width
actions at the group's end. Pass explicit measurements and semantic, visual and
fallback orders; games retain widgets, final native measurement, appearance,
focus, input and save authorization when using this low-level planner independently.
That path pins this module separately from the unchanged core `ui-runtime.mjs` and
historical art. The shared closure includes it too; no art rebuild or relabeling of
historical receipts is needed for either software path.

UI recipes accept an optional `colors` map from role name to `#rrggbb`, merged over the base theme (`moss-brass` or
`wasteland`): `"ui": {"name": "ui-font", "kind": "font", "colors": {"gold": "#f2c14e"}}`. The 16 roles are `ink deep edge
cream muted gold moss light shadow orbitalInk instrumentTeal wornCopper seedGold mint paper specimenWell`. `report.colors`
stays a flat map of all 16 resolved roles and `report.colorOverrides` lists the overridden ones (only when `colors` is
given). An unknown role, a malformed value or an equal `cream`/`muted`/`gold`/`ink` pair fails naming the role; there is no
contrast gate. Pads, HUD and symbols keep fixed colours and do not follow `colors`. A top-level `proof.surfaces` map of
tone to `#rrggbb` in the build config (not in the recipe) draws the font proof's tones on the backgrounds a game really
uses and adds `pairings` to `font-proof.json`; omitted, the proof is unchanged. A font tone pixel mismatch now reads `UI
font tone pixels differ: <tone>; N mismatching pixels; samples (k of m): glyph "A" cell <alias> tone <tone> at (x,y) found
#rrggbb, allowed <ramp>; ...` with at most 8 samples. Details: [the UI README](examples/ui/README.md#colour-roles-colors).

A `face: "display"` font also accepts `displayRamps`, a map of tone (`cream`, `muted`, `gold`, `ink`) to any of `highlight`,
`shade`, `outline` and `shadow` as `#rrggbb`: `"ui": {"name": "ui-display", "kind": "font", "face": "display", "displayRamps":
{"gold": {"shade": "#a0661a", "shadow": "#000000"}}}`. The face stays the tone's `colors` role, an omitted step keeps the
derived colour, and `shadow` (the ring cell below or right of a lit cell) defaults to the outline. `report.displayRamps`
appears only when the option is given. Any font recipe also accepts `frameNames`, a glyph frame name template with the
tokens `{tone}`, `{dec}`, `{hex}` and `{hex4}` (it needs `{tone}` and a code token): `"frameNames": "glyph-{tone}-{dec}"`
names `!` in cream `glyph-cream-33`, while the default stays `glyph_0021_cream`. Skin frames keep their names. Details:
[display ramps](examples/ui/README.md#display-ramps-displayramps) and [frame names](examples/ui/README.md#glyph-frame-names-framenames).

Export or check the complete UI software bundle without a project or a copied sync script:

```powershell
agent-sprites ui-runtime-export --out ui-software
agent-sprites ui-runtime-export --out ui-software --verify
```

`--out DIR` writes the 16 files plus `ui-software-manifest.json` with LF line endings and refuses a directory that already
holds any of those 17 names. `--verify` writes nothing: it rebuilds in memory, compares the SHA-256 of every file with `DIR`
and exits 1 naming each file that differs or is missing; `--json` prints JSON and unknown options are rejected. Games pin the
exported bytes.

Custom Node generators can return `{operations, report}` with a UI `kind` of
`font`, `skin`, or `logo`, using the same report shape as the inline recipe. They
publish `uiReport`, `uiRuntime`, `uiPhaser`, and (for fonts) proof/bootstrap artifacts.
Reports declare `cellSize` and named `frames` with source-cell ink `bounds`
(`left,top,right,bottom`). The build checks those bounds against actual atlas pixels
before replacing owned output. `trim:true` preserves source offsets in native font
data; skins export the cropped `source` size/offset beside their insets.
Font reports can declare `tones:{name:'#rrggbb'}` and a frame for every tone of
every non-space glyph. Names, advances, aliases, bounds and palette pixels are
validated. Omit `tones` to retain the standard four tones. Phaser exports also
carry `cell`, pure per-character `metrics`, and `colors`, so consumers share
measurement data without estimating ink from texture cells. Layout policies
such as trailing spacing and shadow padding remain the game's responsibility.
Font `baseline` must be an integer inside both the source cell and line height.
Skin `content` is optional: either a positive `{x,y,w,h}` rectangle relative to
the cropped atlas frame, or nonnegative `{left,right,top,bottom}` interior insets
with an optional positive `capWidth` leaving a repeatable middle. Unknown content
shapes reject. Panel minima must leave room between the fixed border insets.
Logo reports contain exactly one named `logo` frame.

Grid dimensions have no product policy caps: use positive safe
integers with exactly representable sheet arithmetic. Available memory and the
underlying image renderer determine which sheets can actually be allocated.

For a small side-view courier, copy [`examples/character-walk`](examples/character-walk/README.md).
Its eight-pose 24×32 walk has heel strikes, weight shifts, single support and push-off
on each side, a planted baseline and restrained bob. Adjust stride, fps and colors in
`character.json`, then run one build to inspect the atlas, contact sheet and
playable preview. All generated parts remain editable named shapes.

### Invocable skills

With the optional plugin installed, `/sprite-new bouncer 32 1x8 db-32` starts a
project. These native skills call the same managed CLI:

| Skill | What it does |
|---|---|
| `/sprite-new` | Create a project (cell size, grid, palette) |
| `/sprite-open` | Reopen a stored project (SQLite-persisted) |
| `/sprite-export` | Export sheet PNG + Aseprite JSON atlas |

## Skills

| Skill | Craft it carries |
|---|---|
| `sprite-setup` | External CLI installation, npm linking, dependency checks and plugin/CLI/server version sync |
| `sprite-editing` | Full tool workflow: drawing, shape editing, groups, animation, export |
| `sprite-character` | Anime/16-bit RPG characters: adult/child proportions, faces, hair, outfits and consistent front/profile studies |
| `sprite-shading` | Painted shading plus editable normals, materials, lamps, offline lighting and paired normal exports |
| `sprite-motion` | Squash/stretch, shadow-as-elevation, timing, key poses, independent child animation composition |
| `sprite-palette` | Palette selection, ramp-aware base colors, headroom |
| `sprite-craft` | Expert craft rules and critique order: silhouette, value, outlines, clusters, dithering, small-sprite motion |
| `sprite-review` | Scores art against a written rubric, with an evidence kit (`pixel-step`, `verify --review`), and writes a prioritized remediation plan |
| `sprite-composition` | Draw order discipline, naming conventions, sheet layout |
| `game-integration` | Wiring exports into Phaser/Unity/Godot, full-game asset builds, app icons |
| `sprite-verification` | Source-cell and atlas checks, opt-in pixel-hygiene thresholds, advisory `verify --review`, per-frame inspection, animation review |

Agents can read the relevant `skills/<name>/SKILL.md` directly. The editing skill
explains invocation without requiring Claude-specific environment variables;
the art skills complement it. CSS/SVG logo animation does not need these tools.

## Architecture

- `server/engine/` — canvas/cell/shape/palette model; PNG + terminal renderers
- `server/handlers/` — tool handlers (draw, cell, shape, history, view)
- `server/web/` — Express 5 API + vanilla-JS live web UI
- `server/db/` — better-sqlite3 persistence
- `scripts/sprite.js` — CLI entry; thin mapper to the HTTP API; auto-starts the server
- `skills/`, `recipes/` — reusable agent guidance and build inputs
- `skills/sprite-new`, `skills/sprite-open`, `skills/sprite-export` — optional Claude Code shortcuts

## Development

```
npm install
npm test        # vitest — engine, handlers, CLI, web API, DB, browser UI (jsdom)
npm start       # run the server directly
```

## Releasing

There is no changelog; the GitHub release body is the record. This is the process
0.105.1 followed.

1. **Check what ships.** Everything on `main` since the last tag ships. Read
   `git log v<last>..origin/main --oneline` and the open pull requests first.
2. **Bump the version on a release branch**, in a clean checkout or worktree with a
   locked install (`npm ci`). Four files carry the version, in five places:
   `package.json`, `package-lock.json` (the top-level `version` and
   `packages[""].version`), `.claude-plugin/plugin.json` and the `agent-sprites`
   entry in `.claude-plugin/marketplace.json`.
3. **Run the gates** in that checkout:

   ```
   node scripts/native-admission.mjs check-identity   # the four files agree
   npm run test:ui                                    # UI runtime tests and the strict consumer type check
   npm run test:ui:native                             # real-browser proof (WebGL and Canvas) and the node:test files
   npm test                                           # the whole vitest suite, once
   ```

   No CI job runs `npm test` or the native proof, so they must be run locally.
4. **Open a pull request** titled `Release <version>` and wait for its checks. A
   version-only change gets the version identity check; a change that also touches
   source, tests or workflows gets the native matrix. Squash-merge when green.
5. **Tag the merge commit** with an annotated tag and push it:

   ```
   git tag -a v<version> -m "agent-sprites <version>" <merge commit>
   git push origin v<version>
   ```

   Tags are never moved or deleted.
6. **Publish a GitHub release** on that tag, titled `<version>: <short summary>`.
   The body says what changed, gives behaviour notes for consumers (or says there
   are none), records the validation that was run with its counts, and ends with
   "Installed hosts need a plugin update and a setup rerun to pick this up."
7. **Update the marketplace pin.** In the marketplace repository that lists this
   plugin, confirm the tag exists on the remote and resolves to the merge commit,
   then change the `agent-sprites` entry's `source.ref` (the tag), `source.sha`
   (the full commit id) and `version`, and nothing else, in one pull request.

## License

MIT

### Selectable reference skin tones

The [reference-grid example](examples/reference-grid/README.md) can deconstruct
striped palette demonstrations into skin shading groups. Open a normalized
project and use **All palettes > Skin tone** to apply any of seven ramps across
all poses, preserving eyes and geometry. `skin-tone <tone>` provides the same
operation from the managed CLI. Unprepared designs are not automatically
classified; generate the role groups first. Tone edits survive saves and copies,
with one undo step per affected cell.

### Previewing sheets without animation tags

In the live **Preview** tab, choose **Current row**, **All cells**, **Current cell**,
or a saved animation group from **Sequence**, then press **Play**. Current row is
the default, so an untagged pose sheet can be reviewed in motion. Selecting a cell
in another row changes that row preview. Saved groups retain their frame order,
repeated frames and FPS. These preview choices do not create exported animation
tags; use animation groups when defining a finished animation.

### Palette census (0.103.0)

Offline `verify --palette` reports exact off-palette pixel/color counts with explicit masks and fail/advisory modes. See the [census contract](skills/sprite-verification/references/palette-census.md). Existing assets are read only unless an existing explicit report/contact output is requested. Alpha-layer authoring is outside this release.
