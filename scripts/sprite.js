#!/usr/bin/env node
// scripts/sprite.js — CLI entry point for agent-sprites
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join, resolve, basename } from 'path';
import { readFileSync, existsSync, mkdtempSync, openSync, closeSync, fstatSync, readSync, realpathSync, statSync } from 'fs';
import { tmpdir } from 'os';

const __dirname = dirname(fileURLToPath(import.meta.url));
const BASE_URL = `http://localhost:${process.env.SPRITE_PORT ?? 3377}`;
const runtimeRoot = realpathSync(join(__dirname, '..'));
const managed = existsSync(join(runtimeRoot, 'managed-install.json'));
const packageVersion = () => JSON.parse(readFileSync(join(runtimeRoot, 'package.json'), 'utf8')).version;

async function health() {
  let response;
  try {
    response = await fetch(`${BASE_URL}/health`, { signal: AbortSignal.timeout(500), redirect: 'manual' });
  } catch { return 'offline'; }
  try {
    const body = await response.json();
    if (response.ok && body.ok === true && body.service === 'agent-sprites' && body.protocol === 1) {
      const sameRoot = typeof body.runtimeRoot === 'string' && (process.platform === 'win32'
        ? body.runtimeRoot.toLowerCase() === runtimeRoot.toLowerCase()
        : body.runtimeRoot === runtimeRoot);
      if (managed && (body.version !== packageVersion() || !sameRoot)) return 'mismatch';
      return 'ready';
    }
  } catch { /* A response without the identity is an occupied, incompatible port. */ }
  return 'occupied';
}

function occupiedPortError() {
  return new Error(`${BASE_URL} is occupied by an unrelated or older unidentifiable service. Set SPRITE_PORT to a free port, or stop the old server manually before retrying. No commands were sent to that service.`);
}

function versionMismatchError() {
  return new Error(`${BASE_URL} has a sprite server version or installation mismatch. Run sprite-setup's version sync check. Stop the known old server when safe, or set SPRITE_PORT to an unused port. No commands were sent to that server.`);
}

function startupFailure(reason, logPath) {
  let tail = '';
  let fd;
  try {
    fd = openSync(logPath, 'r');
    const size = fstatSync(fd).size;
    const bytes = Buffer.alloc(Math.min(size, 4096));
    const length = readSync(fd, bytes, 0, bytes.length, Math.max(0, size - bytes.length));
    tail = bytes.subarray(0, length).toString('utf8').trim();
  } catch { /* The log location still helps if a startup race prevents reading it. */ }
  finally { if (fd !== undefined) closeSync(fd); }
  return new Error(`Server failed to start: ${reason}.\nStartup log: ${logPath}${tail ? `\n${tail}` : ''}\nIf the port is occupied, set SPRITE_PORT to a free port or stop the old server manually.`);
}

async function ensureServer() {
  const current = await health();
  if (current === 'ready') return;
  if (current === 'mismatch') throw versionMismatchError();
  if (current === 'occupied') throw occupiedPortError();
  const root = join(__dirname, '..');
  if (!existsSync(join(root, 'node_modules'))) {
    // Fresh marketplace install: the CLI runs on builtins but the server can't.
    throw new Error(`Server dependencies are not installed.\nRun: npm install --prefix "${root}"`);
  }
  const serverPath = join(root, 'server', 'index.js');
  const logPath = join(mkdtempSync(join(tmpdir(), 'agent-sprites-startup-')), 'server.log');
  const logFd = openSync(logPath, 'a');
  let child;
  try {
    child = spawn(process.execPath, [serverPath], {
      detached: true, windowsHide: true, stdio: ['ignore', logFd, logFd],
      env: { ...process.env },
    });
  } finally { closeSync(logFd); }
  let failure;
  child.once('error', error => { failure = error.message; });
  child.once('exit', (code, signal) => { failure = signal ? `process exited on ${signal}` : `process exited with code ${code}`; });
  child.unref();
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    await new Promise(r => setTimeout(r, 100));
    if (failure) throw startupFailure(failure, logPath);
    const status = await health();
    if (failure) throw startupFailure(failure, logPath);
    if (status === 'ready') return;
    if (status === 'mismatch') throw versionMismatchError();
    if (status === 'occupied') throw occupiedPortError();
  }
  throw startupFailure('timed out waiting for verified service health', logPath);
}

const invocation = parseArgs(process.argv.slice(3));

async function api(method, path, body, { sessionId = invocation.args.session } = {}) {
  const opts = { method, headers: { 'Content-Type': 'application/json' } };
  if (sessionId) opts.headers['X-Sprite-Session'] = sessionId;
  if (body) opts.body = JSON.stringify(body);
  const r = await fetch(`${BASE_URL}${path}`, opts);
  return r.json();
}

function parseArgs(argv) {
  const args = {};
  const positional = [];
  let i = 0;
  while (i < argv.length) {
    if (argv[i].startsWith('--')) {
      const key = argv[i].slice(2);
      const next = argv[i + 1];
      // A flag followed by another flag (or nothing) is a bare boolean:
      // `view --sheet --scale 2` means sheet=true, not sheet='--scale'.
      if (next === undefined || next.startsWith('--')) {
        args[key] = true;
        i += 1;
      } else {
        args[key] = next;
        i += 2;
      }
    } else {
      positional.push(argv[i]);
      i++;
    }
  }
  return { args, positional };
}

function num(v) { return v !== undefined ? Number(v) : undefined; }
function bool(v) { return v === 'true' || v === true; }
function explicitBoolean(value) {
  if (value === 'true' || value === true) return true;
  if (value === 'false' || value === false) return false;
  throw new Error('Animation loop must be true or false');
}
function timingNumber(value, label) {
  if (typeof value !== 'string' || !value.trim() || !Number.isFinite(Number(value))) throw new Error(`${label} must be a finite number`);
  return Number(value);
}

const ladderText = l => `ladder ${l.levels} level${l.levels === 1 ? '' : 's'}${l.levels ? ` (${l.lowest} to ${l.highest}, spread ${l.spread})` : ''}`;
function printReview(review) {
  console.log('Review (advisory, not enforced):');
  console.log(`  atlas: ${review.atlas.colors} colors, ${ladderText(review.atlas.ladder)}`);
  for (const tag of review.tags) console.log(`  tag ${tag.name} (frames ${tag.from} to ${tag.to}, ${tag.rects} rect${tag.rects === 1 ? '' : 's'}): ${tag.colors} colors, ${ladderText(tag.ladder)}`);
  for (const pair of review.pairs ?? []) console.log(`  pair ${pair.foreground}:${pair.background}: contrast ${pair.ratio}:1, present ${pair.present}${pair.belowMin === undefined ? '' : `, belowMin ${pair.belowMin}`}`);
}

// A file transports exact IDs without the operating system's argv length cap.
// Bound the actual read, including growth after fstat, rather than only its size.
function expectedFramesFromFile(path, outputs) {
  if (typeof path !== 'string' || !path.length) throw new Error('--expect-frames-file requires a nonempty file path.');
  const limit = 2 * 1024 * 1024;
  let fd;
  try {
    fd = openSync(path, 'r');
    const input = fstatSync(fd, { bigint: true });
    if (!input.isFile()) throw new Error('input must be a regular file.');
    if (input.size > BigInt(limit)) throw new Error('input exceeds the 2 MiB limit.');
    const bytes = Buffer.alloc(limit + 1);
    let length = 0;
    while (length < bytes.length) {
      const count = readSync(fd, bytes, length, bytes.length - length, null);
      if (!count) break;
      length += count;
    }
    if (length > limit) throw new Error('input exceeds the 2 MiB limit.');
    const frames = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, length)));
    if (!Array.isArray(frames) || frames.length > 100000 || frames.some(name => typeof name !== 'string' || !name.length)) throw new Error('input must be a JSON array of at most 100000 nonempty string IDs.');
    if (new Set(frames).size !== frames.length) throw new Error('input IDs must be unique.');
    const canonicalInput = realpathSync(path);
    for (const output of outputs.filter(Boolean)) if (existsSync(output)) {
      const target = statSync(output, { bigint: true });
      if (realpathSync(output) === canonicalInput || (target.dev === input.dev && target.ino === input.ino)) throw new Error('review output must differ from the input file, including file links.');
    }
    return frames;
  } catch (error) { throw new Error(`--expect-frames-file: ${error.message}`, { cause: error }); }
  finally { if (fd !== undefined) closeSync(fd); }
}

function parseVarsFlag(s) {
  // Split on commas that precede "<ident>=", so values like "0,0" are preserved.
  // Null-prototype object so keys like __proto__ become own data, not silent no-ops.
  const out = Object.create(null);
  const str = String(s);
  const parts = [];
  const re = /,(?=\w+=)/g;
  let last = 0;
  let m;
  while ((m = re.exec(str)) !== null) {
    parts.push(str.slice(last, m.index));
    last = m.index + 1;
  }
  parts.push(str.slice(last));
  for (const kv of parts) {
    if (!kv) continue;
    const eq = kv.indexOf('=');
    if (eq < 0) continue;
    const k = kv.slice(0, eq).trim();
    const v = kv.slice(eq + 1);
    if (!k) continue;
    const n = Number(v);
    out[k] = (v !== '' && !Number.isNaN(n)) ? n : v;
  }
  return out;
}

function substituteVars(value, vars) {
  if (value == null) return value;
  if (typeof value === 'string') {
    const whole = value.match(/^\{\{(\w+)\}\}$/);
    if (whole) {
      if (!(whole[1] in vars)) throw new Error(`variable "${whole[1]}" not defined`);
      return vars[whole[1]];
    }
    return value.replace(/\{\{(\w+)\}\}/g, (_, k) => {
      if (!(k in vars)) throw new Error(`variable "${k}" not defined`);
      return String(vars[k]);
    });
  }
  if (Array.isArray(value)) return value.map(v => substituteVars(v, vars));
  if (typeof value === 'object') {
    const o = {};
    for (const k of Object.keys(value)) o[k] = substituteVars(value[k], vars);
    return o;
  }
  return value;
}

function describeBatchCommand(cmd) {
  switch (cmd.command) {
    case 'new': return `new ${cmd.name}`;
    case 'clone-cell': return `clone-cell ${cmd.from} -> ${Array.isArray(cmd.to) ? cmd.to.join(' ') : cmd.to}`;
    case 'pivot': return `pivot ${cmd.anchor ?? `${cmd.x},${cmd.y}`}`;
    case 'ref': return `ref ${cmd.sub} (${cmd.cell})`;
    case 'save': return 'save';
    case 'export': return 'export';
    case 'shape-group': return `shape-group ${cmd.sub} ${cmd.name}`;
    case 'duplicate': return `duplicate ${cmd.shape}${cmd.mirror ? ` mirror-${cmd.mirror}` : ''} (${cmd.cell})`;
    case 'tween': return `tween ${cmd.shape} across ${cmd.group}`;
    case 'move-group': return `move-group ${cmd.name} (${cmd.cell})`;
    case 'recolor-group': return `recolor-group ${cmd.name} (${cmd.cell})`;
    case 'draw': return `draw ${cmd.type}${cmd.name ? ` -> ${cmd.name}` : ''} (${cmd.cell})`;
    case 'move': return `move ${cmd.shape} (${cmd.cell})`;
    case 'move-to': return `move-to ${cmd.shape} (${cmd.cell})`;
    case 'resize': return `resize ${cmd.shape} (${cmd.cell})`;
    case 'recolor': return `recolor ${cmd.shape} (${cmd.cell})`;
    case 'delete': return `delete ${cmd.shape} (${cmd.cell})`;
    case 'clone': return `clone ${cmd.shape} ${cmd.from} -> ${cmd.to}`;
    case 'flip': return `flip ${cmd.shape} ${cmd.axis} (${cmd.cell})`;
    case 'rotate': return `rotate ${cmd.shape} ${cmd.deg}deg (${cmd.cell})`;
    case 'mirror': return `mirror ${cmd.axis} (${cmd.cell})`;
    case 'outline': return `outline${cmd.remove ? ' remove' : ''} ${cmd.prefix ?? 'outline'} (${cmd.cell})`;
    case 'rotate-cell': return `rotate-cell ${cmd.deg}deg (${cmd.cell})`;
    case 'copy': return `copy ${cmd.from} -> ${cmd.to}`;
    case 'clear': return `clear (${cmd.cell})`;
    case 'rename': return `rename ${cmd.shape_id} -> ${cmd.name} (${cmd.cell})`;
    case 'name': return `name ${cmd.cell} -> ${cmd.as}`;
    case 'undo': return `undo (${cmd.cell})`;
    case 'redo': return `redo (${cmd.cell})`;
    case 'group': return `group ${cmd.sub} ${cmd.name}`;
    default: return `${cmd.command}`;
  }
}

const HELP_TEXT = `sprite — CLI for agent-sprites (server at ${BASE_URL})

SESSION
  new <name> [--size N | --size WxH] [--rows N --cols N --palette pico8|gameboy|nes|db-16|db-32]
             positive safe-integer dimensions; no grid policy caps (actual allocation depends on memory/renderer)
             [--dest <folder>]   parent folder for exports (default: <cwd>/assets/claude-sprites)
  open <path>            open saved project file
  import <path> [--name NAME] [--session ID]  stream JSON or gzip as a new session
  open --session <name|id>  reopen an earlier project from its stored draft
  sessions               list recent projects (id, name, last updated)
  save [--format shared|expanded]  write editable project JSON (default: current storage format)
  export [--dest <folder>] [--trim true] [--normal true|false]  color atlas plus automatic authored normal atlas
                         --trim packs each cell's opaque bounds with spriteSourceSize offsets
                         atlas has frameTags from cell groups, per-group fps durations, pivot slice
  pivot [--x N --y N | --anchor center|top-center|bottom-center|bottom-left|bottom-right]
                         set the sprite pivot/origin exported in the atlas
  status                 show active project info
  skin-tone <tone>       apply rose|peach|apricot|terracotta|umber|plum|espresso to skin role groups
  preview create [--seconds 3600]  create a read-only, expiring project link (server must be running)
  preview revoke --id ID  revoke that link and opened browser access
  restart                graceful shutdown + respawn of sprite server

OFFLINE VERIFICATION (does not start or contact a server)
  build <sprite-project.json> [--check] [--data-only] [--json]
                         --check only parses a tileset's .pxl sources (no output written, exit 1 on any
                         mistyped row, naming file, line and expected width); usable in CI
                         --data-only skips emitting .mjs/.d.mts runtimes and ui-software-manifest.json
  build-set <sprite-projects.json> [--check [--content-only]] [--json]
                         rebuild every listed project; --check inspects recorded inputs and published artifact integrity,
                         including generator/ops builds, without running generators or writing outputs
                         --content-only (with --check) skips tool-version/toolchain drift while keeping input and artifact checks
                         one-project manifest beside its config: {"version":1,"projects":["./sprite-project.json"]}
  tileset-preview <layout.json> --out <directory> [--scale N] [--night] [--json]
                         compose built frames into contact sheets (rooms, fence runs, icon boards) from a JSON layout,
                         using the same neighbour-mask rules as a game: autotile glyphs pick <prefix>_<mask>;
                         whole-number nearest-neighbour scale, optional night tint; no server needed
  app-icons <app-icons.json> [--check] [--json]
                         build the web app icon set (192/512, maskable, apple-touch, favicons, .ico, optional share
                         card) from 64/32/16 px tiles of a built tileset, by whole-number scales only; --check
                         compares decoded pixels with the files on disk and writes nothing. Minimal config, paths
                         relative to it: {"version":1,"atlas":"built/icons.atlas.json","output":"icons"}
  trace <image.png|image.webp> --out <new-directory> [--name reference] [--json]
    Convert source pixels to editable shapes; verify exact rendering before writing.
  atlas-proof <proof.json> --out <new-directory> [--json]
    Composite exported atlas tracks into verified GIF, PNG frames and a contact sheet.
  ui-runtime-export --out <directory> [--verify] [--json]
    Write the 16 UI runtime files plus ui-software-manifest.json (LF line endings) into an empty directory,
    refusing any directory that already holds one of them; --verify writes nothing, checks all 16 module bytes
    and manifest integrity (reporting versionDrift without failing on producer.version alone), and exits 1 naming
    each file in the directory that differs from the producer's bytes or is missing. Needs no open project.
  replay <project.json> --list [--json]
  replay <project.json> --cell R,C --step N --out <new-directory> [--scale N] [--json]
    Inspect recorded construction sources or export a step and its actual pixel contribution.
                         isolated build of PNG, atlas, editable project and playable preview
  verify <atlas.json> [--expect-tags idle,walk] [--expect-frames seed,planter | --expect-frames-file expected.json] [--contact-sheet review.png] [--contact-frames idle_front_0,walk_right_*]
                      [--outline-colors "#39283f,#573858"] [--report report.json] [--scale 4] [--json]
                      [--orphan-pixels] [--max-colors 12] [--min-color-pixels 4] [--allow-colors "#fffaf0"]
                      [--review [--pairs "#fff:#000,#ccc:#222" | --pairs-file pairs.json] [--min-contrast 4.5]]
                         inspect actual PNG + metadata; optional continuous-outline check
                         --orphan-pixels, --max-colors, --min-color-pixels fail the run (exit 1) only when given;
                         --allow-colors exempts the listed colors from those checks
                         --review adds advisory numbers (colors, value ladder, contrast of declared pairs); it never
                         adds an error or changes the exit code
  pixel-step <image.png> [--crop x0,y0,x1,y1] [--coverage 0.9] [--json]
                         measure the whole-pixel step k of an upscaled sprite from same-color runs; x1,y1 exclusive

DRAWING  (draw <type> --cell R,C --color <hex|name> [--name <shape_name>])
  draw point     --x --y
  draw line      --x1 --y1 --x2 --y2
  draw rect      --x --y --w --h [--filled true]
  draw circle    --cx --cy --r [--filled true]
  draw ellipse   --cx --cy --rx --ry [--filled true]
  draw fill      --x --y                                       flood-fill
  draw polygon   --points "x,y x,y x,y ..." [--filled true]    closed; scanline fill
    filled rect/circle/ellipse/polygon accept --pattern checker|stripes|sparse|scatter --color2 <hex>
    (two-color dither fill: color2 paints the pattern pixels; outlines stay --color)
  draw polyline  --points "x,y x,y ..."                        open stroke
    point/line/rect/circle/ellipse/polygon/polyline accept --erase true: the shape clears
    everything below it (by z) to the background; it stays named and editable.
    line/polyline/arc accept --width 1-4: a square brush along the 1px path, emitted as
    named points <name>_<i> (default width 1 keeps a single editable line/polyline)
  draw highlight --shape <target> [--direction top-left|top|top-right|left|right|bottom-left|bottom|bottom-right] [--strength N] [--name <base>]
  draw shadow    --shape <target> [--direction ...] [--strength N] [--name <base>]
    highlight/shadow auto-compute lighter/darker color from palette ramps
    and place pixels along the target shape's bounding box edge.
    Off-ramp colors (custom hex, flat palettes) get an HSL-derived step instead:
    lighter+warmer / darker+cooler, reported in the result's derived list.
  draw sphere-shade --shape <target> [--intensity low|med|high|auto] [--coverage true] [--name <base>]
    compound 2–5 tier highlight+shadow lighting on a circle/ellipse in one call.
    auto picks by target size (r<=6 low, 7-12 med, >12 high).
    --coverage true paints whole crescents and a highlight disc (small forms, r 4-7).
  draw arc     --cx --cy (--r | --rx --ry) --from-deg --to-deg --color [--clip-to <mask>] [--name <base>]
    partial ellipse outline (CW, y-down: 0=east, 90=south). emits one point shape per pixel.
  draw ring    --shape <target> --color [--clip-to <mask>] [--name <base>]
    single-target sugar over border — 4-neighbor halo around the target shape.
  draw border  (--shapes a,b | --shape-prefix <p>) --color [--clip-to <mask>] [--name <base>]
    4-neighbor halo around several shapes. Any draw also takes --group <shape-group>
    (adds emitted names) and --cell-group <name> (enrolls the cell).

SHAPES
  shapes      --cell                                list shapes z-ordered
  move    <name> --cell --dx --dy                   relative offset
  move-to <name> --cell --x --y                     absolute (anchor-dependent)
  resize  <name> --cell --updates '{"rx":5,"ry":3}' or --rx --ry --r --w --h
  recolor <name> --cell --color [--color2 <hex>]   color2 updates a pattern fill's second color
  clone   <name> --from R,C --to R,C [--as new]
  delete  <name> --cell
  duplicate <name> --cell [--as new] [--mirror horizontal|vertical]   copy in place, e.g. wing_l -> wing_r
  flip    <name> --cell --axis horizontal|vertical [--about self|cell]
  rotate  <name> --cell --deg 90|180|270 [--about self|cell]   CW, y-down

CELLS
  copy  --from R,C --to R,C        clear --cell         name --cell --as <name>
  ascii read --cell --x --y --w --h [--colors '{"R":"#ff0000"}']
  ascii patch --cell --file patch.json [--session ID]   (. keep, _ erase; JSON x,y,rows,colors,prefix)
  outline --cell --color <ink> [--place outside|inside] [--matrix circle|square]
          [--exclude "#c1,#c2"] [--include "#c1,#c2"] [--prefix outline] [--remove true]
          rerun the same prefix to recompute after edits; one undo entry
  duration read --cell <ref> [--group <name>] [--session ID]
  surface read|clear --cell <ref> --shape <name> [--session ID]
  surface set --cell <ref> --shape <name> --file surface.json [--session ID]
    Use --shape-id <ID> instead of --shape for an unnamed shape.
  lighting read|clear --cell <ref> [--session ID]
  lighting set --cell <ref> --file lighting.json [--session ID]
  duration set <ms> --cell <ref> [--session ID]   positive safe-integer milliseconds
  duration clear --cell <ref> [--session ID]       restore group FPS or default 8 FPS
  compose --file composition.json [--plan] [--cell R,C] [--session ID]   parts, stamps, tile, seeded scatter
  layer list --cell R,C             inspect retained child layers and member names
  layer edit <id> --cell R,C [--dx N --dy N --z N] [--session ID]
                                    move/order a whole isolated child as one undoable edit
  clone-cell --from R,C --to "R,C R,C ..."  (atomic fan-out; all-or-nothing)
  mirror --cell --axis horizontal|vertical      flip every shape across the cell
  rotate-cell --cell --deg 90|180|270           rotate every shape about cell center
  ref set <image.png> --cell [--opacity 0.35]   attach a tracing reference image
  ref clear --cell                              shown under shapes in view + web UI, never exported
  view  --cell [--channel color|normal|light] [--png true] [--scale N] [--out f.png]
  view --sheet [--channel color|normal|light] [--scale N] [--out f.png]
  view  --stack sky,swirl_0,land [--scale N] [--out f.png]   composite cells as layers, first at the bottom
  view-anim <group> [--fps N] [--loops N] [--session ID]   exact frame ms; 0 loops means infinite
    persisted order/direction and loop policy; --fps changes only frames without explicit ms
  undo/redo --cell

TWEEN
  tween <shape> --group <cellgroup> [--to X,Y] [--from X,Y] [--ease linear|in|out|in-out]
                [--to-updates '{"r":1}'] [--from-updates '{"r":4}']
                Polygon/polyline points: --to-updates '{"points":[{"x":0,"y":0},...]}'
                (equal vertex counts; absolute coordinates; no --to/--from)
                interpolate a shape's position and/or numeric params across every
                frame of a cell group (draw frame 1, clone-cell fan-out, then tween)

GROUPS (cells)
  group create <name> R,C R,C ... [--fps N] [--direction forward|reverse|pingpong|pingpong_reverse] [--loop true|false]
  group add/remove <name> R,C ...
  group delete <name>                 group list
  group fps <name> <N>                set playback fps (exported as frame durations)
  group loop <name> true|false [--session ID]   repeat or play once
  group direction <name> forward|reverse|pingpong|pingpong_reverse   Aseprite tag direction

SHAPE GROUPS (within a cell)
  shape-group create <name> <shapes...> --cell
  shape-group create <name> --all-cells true --pattern <regex>
                              bulk-group matching shape names across every cell
  shape-group add/remove/delete <name> [--cell]      shape-group list --cell
  move-group    <name> --cell --dx --dy [--all-cells true]
  recolor-group <name> --cell --color [--color2 <hex>] [--all-cells true]

BATCH
  batch <path.json>           execute an array of commands; fails fast on first error
                              (stderr: "ERROR at op N/M: <label> — <message>", exit 1)
                              add --continue-on-error true to run all ops and summarize
                              any failed operation exits 1, even when continuing
                              --quiet  summary and artifact paths only
                              --json   one JSON report with counts, failures, session and exports
                              --vars k=v,k2=v2  substitute {{k}} placeholders in ops
                                                (numeric when value parses as a number)
                              --vars-file <json>  array of var dicts; ops replay once per dict

Full reference: skills/sprite-editing/references/tool-reference.md
`;

function emptyBatchReport() {
  return { ok: true, total: 0, attempted: 0, succeeded: 0, failed: 0, errors: [], session: null, artifacts: [], exports: [] };
}

async function run() {
  const cmd = process.argv[2];
  if (cmd === '--version' || cmd === '-v') {
    console.log(packageVersion());
    return;
  }
  if (!cmd || cmd === '--help' || cmd === '-h' || cmd === 'help') {
    console.log(HELP_TEXT);
    return;
  }

  const { args, positional } = invocation;
  if (cmd === 'replay') {
    for (const key of Object.keys(args)) if (!['list', 'cell', 'step', 'out', 'scale', 'json'].includes(key)) throw new Error(`Unknown replay option: --${key}`);
    const listing = bool(args.list);
    if (positional.length !== 1 || (listing ? ['cell', 'step', 'out', 'scale'].some(key => args[key] !== undefined)
      : typeof args.cell !== 'string' || args.step === undefined || typeof args.out !== 'string')) {
      throw new Error('Usage: agent-sprites replay <project.json> --list OR --cell R,C --step N --out <new-directory> [--scale N] [--json]');
    }
    const { Project } = await import('../server/engine/project.js');
    const { constructionReplayMetadata, renderConstructionReplay } = await import('../server/engine/construction-replay.js');
    const project = Project.load(positional[0]);
    if (listing) { console.log(JSON.stringify(constructionReplayMetadata(project))); return; }
    const { images, ...report } = renderConstructionReplay(project, { cell: args.cell, step: Number(args.step), scale: args.scale === undefined ? 1 : Number(args.scale) });
    const { writeArtifactDirectory } = await import('../server/engine/write-artifacts.js');
    const replayOutput = resolve(realpathSync(dirname(resolve(args.out))), basename(resolve(args.out)));
    report.artifacts = Object.fromEntries([...Object.keys(images).map(name => [name, resolve(replayOutput, `${name}.png`)]), ['report', resolve(replayOutput, 'replay.json')]]);
    writeArtifactDirectory(args.out, { ...Object.fromEntries(Object.entries(images).map(([name, png]) => [`${name}.png`, png])), 'replay.json': JSON.stringify(report, null, 2) + '\n' });
    if (bool(args.json)) console.log(JSON.stringify(report));
    else {
      console.log(`Construction step ${args.step}: ${report.changedPixels} changed pixels. Live pixels ${report.current.samePixels ? 'match' : 'differ from'} the final construction.`);
      for (const [name, path] of Object.entries(report.artifacts)) console.log(`${name}: ${path}`);
    }
    return;
  }
  if (cmd === 'atlas-proof') {
    for (const key of Object.keys(args)) {
      if (!['out', 'json'].includes(key)) throw new Error(`Unknown atlas-proof option: --${key}`);
    }
    if (positional.length !== 1 || typeof args.out !== 'string' || !args.out.trim()) {
      throw new Error('Usage: agent-sprites atlas-proof <proof.json> --out <new-directory> [--json]');
    }
    const { renderAtlasProof } = await import('../server/engine/atlas-proof.js');
    const report = await renderAtlasProof(positional[0], { output: args.out });
    if (bool(args.json)) console.log(JSON.stringify(report));
    else {
      console.log(`Atlas proof: ${report.frameCount} frames, ${report.durationMs} ms, ${report.width}×${report.height}, ${report.loop ? 'looping' : 'once'}.`);
      for (const [kind, path] of Object.entries(report.artifacts)) console.log(`${kind}: ${Array.isArray(path) ? `${path.length} PNG files` : path}`);
    }
    return;
  }
  if (cmd === 'trace') {
    for (const key of Object.keys(args)) {
      if (!['out', 'name', 'json'].includes(key)) throw new Error(`Unknown trace option: --${key}`);
    }
    if (positional.length !== 1 || typeof args.out !== 'string' || (args.name !== undefined && typeof args.name !== 'string')) {
      throw new Error('Usage: agent-sprites trace <image.png|image.webp> --out <new-directory> [--name reference] [--json]');
    }
    const { traceImageFile } = await import('../server/engine/image-trace.js');
    const report = await traceImageFile(positional[0], { output: args.out, name: args.name });
    if (bool(args.json)) console.log(JSON.stringify(report));
    else {
      console.log(`Exact trace: ${report.width}×${report.height}, ${report.shapeCount} editable shapes, ${report.differingPixels} differing pixels.`);
      for (const [kind, path] of Object.entries(report.artifacts)) console.log(`${kind}: ${path}`);
    }
    return;
  }
  if (cmd === 'tileset-preview') {
    if (positional.length !== 1 || !args.out || Object.keys(args).some(key => !['out', 'scale', 'night', 'json'].includes(key))) {
      throw new Error('Usage: agent-sprites tileset-preview <layout.json> --out <directory> [--scale N] [--night] [--json]');
    }
    const { renderTilesetPreview } = await import('../server/build/tileset-preview.js');
    const report = await renderTilesetPreview(positional[0], { outDir: String(args.out), scale: args.scale === undefined ? undefined : Number(args.scale), night: bool(args.night) });
    if (bool(args.json)) console.log(JSON.stringify(report));
    else {
      console.log(report.ok ? `${report.sheets.length} sheets written` : 'Preview failed');
      for (const item of [...report.errors, ...report.warnings]) console.log(`${item.code}: ${item.message}`);
      for (const sheet of report.sheets) console.log(`${sheet.name}: ${sheet.file} (${sheet.width}x${sheet.height})`);
    }
    if (!report.ok) process.exitCode = 1;
    return;
  }
  if (cmd === 'app-icons') {
    if (positional.length !== 1 || Object.keys(args).some(key => !['check', 'json'].includes(key))) throw new Error('Usage: agent-sprites app-icons <app-icons.json> [--check] [--json]');
    const { buildAppIcons } = await import('../server/build/app-icons.js');
    const report = await buildAppIcons(positional[0], { check: bool(args.check) });
    if (bool(args.json)) console.log(JSON.stringify(report));
    else {
      console.log(report.ok ? (report.mode === 'check' ? `${report.files.length} icon files current` : `${report.files.length} icon files written to ${report.output}`) : 'App icons failed');
      for (const item of report.errors) console.log(`${item.code}: ${item.message}`);
      for (const file of report.files) console.log(`${file.status}: ${file.name} (${file.width}x${file.height})`);
    }
    if (!report.ok) process.exitCode = 1;
    return;
  }
  if (cmd === 'ui-runtime-export') {
    for (const key of Object.keys(args)) {
      if (!['out', 'verify', 'json'].includes(key)) throw new Error(`Unknown ui-runtime-export option: --${key}`);
    }
    if (positional.length !== 0 || typeof args.out !== 'string' || !args.out.trim() || [args.verify, args.json].some(value => value !== undefined && ![true, 'true', 'false'].includes(value))) {
      throw new Error('Usage: agent-sprites ui-runtime-export --out <directory> [--verify] [--json]');
    }
    const { exportUiSoftware, verifyUiSoftware } = await import('../server/build/ui-software.mjs');
    if (bool(args.verify)) {
      const report = verifyUiSoftware({ output: args.out });
      if (bool(args.json)) console.log(JSON.stringify(report));
      else if (report.ok) console.log(`UI runtime current: ${report.checked} files match the producer.${report.versionDrift ? ` (manifest version ${report.versionDrift.manifest}, current ${report.versionDrift.current})` : ''}`);
      else {
        console.log(`UI runtime out of date: ${report.differing.length} differ, ${report.missing.length} missing.`);
        for (const name of report.differing) console.log(`differs: ${name}`);
        for (const name of report.missing) console.log(`missing: ${name}`);
      }
      if (!report.ok) process.exitCode = 1;
      return;
    }
    const receipt = exportUiSoftware({ output: args.out });
    if (bool(args.json)) console.log(JSON.stringify({ ok: true, manifest: receipt.manifest, files: Object.keys(receipt.artifacts).length + 1, version: receipt.receipt.producer.version }));
    else {
      console.log(`UI runtime written: ${Object.keys(receipt.artifacts).length} files plus the manifest in ${resolve(args.out)}`);
      console.log(`manifest: ${receipt.manifest}`);
    }
    return;
  }
  if (cmd === 'build-set') {
    if (positional.length !== 1 || Object.keys(args).some(key => !['check', 'content-only', 'json'].includes(key)) || Object.values(args).some(value => ![true, 'true', 'false'].includes(value))) {
      throw new Error('Usage: agent-sprites build-set <sprite-projects.json> [--check [--content-only]] [--json]');
    }
    const check = bool(args.check), contentOnly = bool(args['content-only']);
    if (Object.hasOwn(args, 'content-only') && !check) {
      throw new Error('Usage: --content-only requires --check (agent-sprites build-set <sprite-projects.json> --check --content-only [--json])');
    }
    // Capture startup identity before dynamically loading the producer graph.
    await import('../server/build/producer-identity.js');
    const { buildProjectSet } = await import('../server/build/project-set.js');
    const report = await buildProjectSet(positional[0], { check, contentOnly });
    if (bool(args.json)) console.log(JSON.stringify(report));
    else {
      console.log(report.mode === 'check' ? `${report.total - report.stale}/${report.total} projects current; ${report.stale} need attention.` : `${report.succeeded}/${report.total} projects built; ${report.failed} failed.`);
      for (const project of report.projects) {
        console.log(`${project.status}: ${project.config}`);
        for (const item of [...(project.reasons ?? []), ...(project.errors ?? [])]) console.log(`  ${item.code}: ${item.message}`);
      }
      for (const error of report.errors.filter(error => !error.config)) console.log(`${error.code}: ${error.message}`);
    }
    if (!report.ok) process.exitCode = 1;
    return;
  }
  if (cmd === 'build' && bool(args.check)) {
    if (!positional[0]) throw new Error('Usage: agent-sprites build <sprite-project.json> --check [--json]');
    if (Object.hasOwn(args, 'data-only')) throw new Error('Usage: --check and --data-only are mutually exclusive (agent-sprites build <sprite-project.json> --check [--json])');
    const { checkBuildSources } = await import('../server/build/source-check.js');
    const report = checkBuildSources(positional[0]);
    if (bool(args.json)) console.log(JSON.stringify(report));
    else {
      console.log(report.ok ? `Sources parse: ${report.tiles} tiles` : `${report.errors.length} source problem${report.errors.length === 1 ? '' : 's'}`);
      for (const item of report.errors) console.log(`${item.code}: ${item.message}`);
    }
    if (!report.ok) process.exitCode = 1;
    return;
  }
  if (cmd === 'build') {
    if (!positional[0]) throw new Error('Usage: agent-sprites build <sprite-project.json> [--data-only] [--json]');
    if (args['data-only'] !== undefined && ![true, 'true', 'false'].includes(args['data-only'])) {
      throw new Error('Usage: --data-only must be true or false (agent-sprites build <sprite-project.json> [--data-only] [--json])');
    }
    const dataOnly = args['data-only'] === undefined ? undefined : bool(args['data-only']);
    const abort = new AbortController(), interrupted = () => abort.abort();
    process.on('SIGINT', interrupted);
    let report, publicationStarted = false, lastPhase = '', lastProgress = 0;
    try {
      await import('../server/build/producer-identity.js');
      const { buildProject } = await import('../server/build/project-build.js');
      report = await buildProject(positional[0], { ...(dataOnly === undefined ? {} : { dataOnly }), signal: abort.signal, onProgress: progress => {
        if (progress.phase === 'committing' || progress.phase === 'committed') publicationStarted = true;
        const now = Date.now();
        const complete = progress.completed !== undefined && progress.completed === progress.total;
        if (progress.phase === lastPhase && now - lastProgress < 250 && !complete) return;
        console.error(`${progress.phase}${progress.bytes !== undefined ? ` · ${progress.bytes.toLocaleString()} bytes` : ''}${progress.completed !== undefined ? ` · ${progress.completed} / ${progress.total} operations` : ''}`);
        lastPhase = progress.phase; lastProgress = now;
      } });
    } finally { process.off('SIGINT', interrupted); }
    if (bool(args.json)) console.log(JSON.stringify(report));
    else {
      console.log(report.ok ? 'Build published' : 'Build failed');
      for (const item of [...report.errors, ...report.warnings]) console.log(`${item.code}: ${item.message}`);
      for (const [kind, path] of Object.entries(report.artifacts)) console.log(`${kind}: ${path}`);
      const diagnostic = report.generatorStderr ?? report.generatorInput?.stderr;
      if (diagnostic?.totalBytes > 0) {
        console.error(`Generator stderr (${diagnostic.totalBytes} bytes total${diagnostic.truncated ? '; truncated' : ''}):`);
        process.stderr.write(diagnostic.text + (diagnostic.text.endsWith('\n') ? '' : '\n'));
      }
    }
    if (!report.ok) {
      const canceled = abort.signal.aborted && !publicationStarted;
      process.exitCode = canceled ? 130 : 1;
      if (canceled) console.error('Build canceled; previous output preserved.');
    }
    return;
  }
  if (cmd === 'pixel-step') {
    const usage = 'Usage: agent-sprites pixel-step <image.png> [--crop x0,y0,x1,y1] [--coverage 0.9] [--json]';
    if (positional.length !== 1 || Object.keys(args).some(key => !['crop', 'coverage', 'json'].includes(key))) throw new Error(usage);
    let crop;
    if (args.crop !== undefined) {
      const parts = typeof args.crop === 'string' ? args.crop.split(',').map(x => x.trim()) : [];
      if (parts.length !== 4 || parts.some(x => !/^\d+$/.test(x))) throw new Error('--crop must be four whole numbers x0,y0,x1,y1 (x1 and y1 are exclusive).');
      crop = parts.map(Number);
    }
    if (args.coverage !== undefined && (typeof args.coverage !== 'string' || !args.coverage.trim() || !Number.isFinite(Number(args.coverage)))) throw new Error('--coverage must be a number above 0 and at most 1.');
    const coverage = args.coverage === undefined ? undefined : Number(args.coverage);
    if (!existsSync(positional[0]) || !statSync(positional[0]).isFile()) throw new Error(`pixel-step: ${positional[0]} is not a readable image file.`);
    const { pixelStep, readImagePixels } = await import('../server/engine/pixel-step.js');
    let image;
    try { image = await readImagePixels(positional[0]); }
    catch (error) { throw new Error(`pixel-step: could not decode ${positional[0]} as a PNG: ${error.message}`); }
    const result = pixelStep(image, { crop, ...(coverage === undefined ? {} : { coverage }) });
    if (bool(args.json)) console.log(JSON.stringify(result));
    else {
      console.log(`Pixel step: ${result.k}`);
      console.log(`Coverage: ${result.coverage}`);
      console.log(result.runs.length ? `Runs (length x count): ${result.runs.map(r => `${r.length} x ${r.count}`).join(', ')}` : 'Runs: none (no opaque pixels)');
    }
    return;
  }
  if (cmd === 'verify') {
    if (!positional[0]) throw new Error('Usage: agent-sprites verify <atlas.json> [--expect-tags idle,walk] [--expect-frames seed,planter | --expect-frames-file expected.json] [--outline-colors "#39283f"] [--orphan-pixels] [--max-colors 12] [--min-color-pixels 4] [--allow-colors "#fffaf0"] [--palette file.json|.hex|.gpl] [--palette-extra "#rrggbb,..."] [--palette-mode fail|advisory] [--mask-frame name] [--review] [--pairs "#fff:#000" | --pairs-file pairs.json] [--min-contrast 4.5] [--max-aspect 3] [--contact-sheet review.png] [--report report.json] [--json]');
    if (Object.hasOwn(args, 'pairs') && Object.hasOwn(args, 'pairs-file')) throw new Error('--pairs and --pairs-file are mutually exclusive.');
    const optionNumber = name => {
      if (args[name] === undefined) return undefined;
      if (typeof args[name] !== 'string' || !args[name].trim() || !Number.isFinite(Number(args[name]))) throw new Error(`--${name} must be a number.`);
      return Number(args[name]);
    };
    const maxColors = optionNumber('max-colors'), minColorPixels = optionNumber('min-color-pixels'), minContrast = optionNumber('min-contrast');
    for (const name of ['allow-colors', 'pairs']) if (Object.hasOwn(args, name) && (typeof args[name] !== 'string' || !args[name].trim())) throw new Error(`--${name} needs a value.`);
    for (const name of ['palette', 'palette-extra', 'palette-mode', 'mask-frame']) if (Object.hasOwn(args, name) && (typeof args[name] !== 'string' || !args[name].trim())) throw new Error(`--${name} needs a value.`);
    const allowColors = args['allow-colors'] === undefined ? [] : String(args['allow-colors']).split(',').map(x => x.trim()).filter(Boolean);
    let pairs;
    if (args.pairs !== undefined) {
      pairs = String(args.pairs).split(',').map(x => x.trim()).filter(Boolean).map(item => {
        const parts = item.split(':').map(x => x.trim());
        if (parts.length !== 2 || !parts[0] || !parts[1]) throw new Error(`--pairs entries must look like "#foreground:#background", got "${item}".`);
        return parts;
      });
    } else if (Object.hasOwn(args, 'pairs-file')) {
      if (typeof args['pairs-file'] !== 'string' || !args['pairs-file'].length) throw new Error('--pairs-file requires a nonempty file path.');
      try { pairs = JSON.parse(readFileSync(args['pairs-file'], 'utf8')); }
      catch (error) { throw new Error(`--pairs-file could not be read as JSON: ${error.message}`); }
      if (!Array.isArray(pairs)) throw new Error('--pairs-file must contain a JSON array of [foreground, background] pairs.');
    }
    const review = bool(args.review);
    const fileFrames = Object.hasOwn(args, 'expect-frames-file');
    if (fileFrames && Object.hasOwn(args, 'expect-frames')) throw new Error('--expect-frames-file and --expect-frames are mutually exclusive.');
    const expectedFrames = fileFrames ? expectedFramesFromFile(args['expect-frames-file'], [args.report, args['contact-sheet']]) : args['expect-frames'] ? String(args['expect-frames']).split(',') : [];
    const { verifyAtlasFile } = await import('../server/engine/atlas-verifier.js');
    const report = await verifyAtlasFile(positional[0], {
      expectedTags: args['expect-tags'] ? String(args['expect-tags']).split(',') : [],
      expectedFrames,
      outlineColors: args['outline-colors'] === undefined ? undefined : String(args['outline-colors']).split(',').map(c=>c.trim()),
      contactPath: args['contact-sheet'], contactFrames: args['contact-frames'] ? String(args['contact-frames']).split(',').map(x=>x.trim()).filter(Boolean) : [], reportPath: args.report, scale: num(args.scale) ?? 4, maxAspect: num(args['max-aspect']),
      orphanPixels: bool(args['orphan-pixels']), maxColors, minColorPixels, allowColors, review, pairs, minContrast,
      palettePath: args.palette, paletteExtra: args['palette-extra'] === undefined ? [] : args['palette-extra'].split(',').map(c => c.trim()),
      paletteMode: args['palette-mode'], maskFrame: args['mask-frame'],
    });
    if (bool(args.json)) console.log(JSON.stringify(report));
    else {
      console.log(`${report.ok ? 'PASS' : 'FAIL'}: ${report.frameCount} atlas frames (${report.outlineColors || report.pixelHygiene || report.paletteCensus ? 'structural' + (report.outlineColors ? ', outline' : '') + (report.pixelHygiene ? ', pixel-hygiene' : '') + (report.paletteCensus ? ', palette' : '') + ' checks' : 'structural checks only'})`);
      for (const item of [...report.errors, ...report.warnings]) console.log(`${item.code}: ${item.message}`);
      for (const [kind, path] of Object.entries(report.artifacts)) console.log(`${kind}: ${path}`);
      if (report.paletteCensus) for (const row of report.paletteCensus.frames) {
        console.log(`Palette (${report.paletteCensus.mode}) ${row.filename}: ${row.offPalettePixels} off-palette pixels, ${row.offPaletteColors} colors; ${row.maskedPixels} masked.`);
        for (const c of row.colors) console.log(`  ${c.color}: ${c.pixels} pixels; samples ${JSON.stringify(c.samples)}${c.samplesTruncated ? ' (truncated)' : ''}`);
      }
      if (report.review) printReview(report.review);
    }
    if (!report.ok) process.exitCode = 1;
    return;
  }
  if (cmd === 'preview') {
    if (!['create', 'revoke'].includes(positional[0])) throw new Error('Usage: preview create [--seconds 3600] | preview revoke --id <share-id>');
    if (await health() !== 'ready') throw new Error('Preview commands require an already running compatible sprite server. Start or update it separately when safe.');
    const status = await api('GET', '/api/previews/status').catch(() => null);
    if (!status?.ok || status.data?.protocol !== 1) throw new Error('This server does not support scoped previews. Update and restart it separately when safe.');
    const result = positional[0] === 'create'
      ? await api('POST', '/api/previews', { ...(args.seconds === undefined ? {} : { seconds: num(args.seconds) }), ...(args.feedback === undefined ? {} : { feedback: true }) })
      : await api('POST', '/api/previews/revoke', { id: args.id });
    if (!result.ok) throw new Error(result.error ?? 'Preview command failed');
    console.log(JSON.stringify(result.data, null, 2)); return;
  }
  try {
    await ensureServer();
  } catch (error) {
    if (cmd === 'batch' && bool(args.json)) {
      const report = emptyBatchReport();
      report.ok = false;
      report.failed = 1;
      report.errors.push({ index: null, command: 'startup', error: error.message });
      console.log(JSON.stringify(report));
    }
    throw error;
  }
  const sub = positional[0];
  const name = positional[1];
  let result;

  switch (cmd) {
    case 'status':
      result = await api('GET', '/api/session/status');
      break;
    case 'restart': {
      try { await api('POST', '/api/control/shutdown'); } catch {}
      const deadline = Date.now() + 3000;
      let stopped = false;
      while (Date.now() < deadline) {
        await new Promise(r => setTimeout(r, 200));
        const status = await health();
        if (status === 'occupied') throw occupiedPortError();
        if (status === 'offline') { stopped = true; break; }
      }
      if (!stopped) throw new Error('Server did not stop after the shutdown request; stop it manually before restarting.');
      await ensureServer();
      console.log('restarted');
      return;
    }
    case 'new': {
      // --size accepts "16" (square) or "16x32" (width x height)
      const sizeMatch = typeof args.size === 'string' ? args.size.match(/^(\d+)x(\d+)$/i) : null;
      result = await api('POST', '/api/session/new', {
        name: sub,
        ...(sizeMatch
          ? { width: Number(sizeMatch[1]), height: Number(sizeMatch[2]) }
          : { size: num(args.size) }),
        rows: num(args.rows),
        cols: num(args.cols), palette: args.palette,
        cwd: process.cwd(),
        dest: args.dest ? resolve(args.dest) : undefined,
      });
      break;
    }
    case 'open':
      // For open, --session selects the destination rather than pinning the active session.
      result = args.session
        ? await api('POST', '/api/session/open-session', { ref: args.session }, { sessionId: null })
        : await api('POST', '/api/session/open', { path: sub });
      break;
    case 'import': {
      if (positional.length !== 1 || Object.keys(args).some(key => !['name', 'session'].includes(key)) || (args.name !== undefined && typeof args.name !== 'string') || (args.session !== undefined && typeof args.session !== 'string')) throw new Error('Usage: agent-sprites import <path.json|path.json.gz> [--name NAME] [--session ID]');
      const { importProjectFile } = await import('./project-import-client.js');
      const abort = new AbortController(); const interrupted = () => abort.abort();
      process.on('SIGINT', interrupted);
      let lastPhase = '', lastProgress = 0;
      try {
        const receipt = await importProjectFile(resolve(sub), { baseUrl: BASE_URL, name: args.name, sessionId: args.session, signal: abort.signal,
          onProgress: progress => {
            const now = Date.now(), phase = progress.phase ?? progress.state;
            if (phase !== lastPhase || now - lastProgress >= 250) {
              console.error(`${phase}${progress.loaded !== undefined ? ` · ${progress.loaded.toLocaleString()} / ${progress.total.toLocaleString()} bytes` : ''}`);
              lastPhase = phase; lastProgress = now;
            }
          },
        });
        console.log(JSON.stringify(receipt, null, 2));
      } catch (error) {
        if (!abort.signal.aborted || (error.importState && error.importState !== 'canceled')) throw error;
        console.error('Import canceled.'); process.exitCode = 130;
      } finally { process.off('SIGINT', interrupted); }
      return;
    }
    case 'cast': {
      if (sub === 'start') {
        const spec = JSON.parse(readFileSync(resolve(args.file), 'utf8'));
        if (args.out) spec.out = resolve(args.out);
        result = await api('POST', '/api/casting', spec);
        if (result.ok) {
          console.log(`casting session ${result.data.id}`);
          console.log(`review at ${BASE_URL}${result.data.url}`);
          return;
        }
      } else if (sub === 'status') {
        result = await api('GET', `/api/casting/${args.id}/verdict`);
        if (result.ok) {
          const v = result.data;
          console.log(`decided ${v.decidedAt} — agreement ${v.agreement.matches}/${v.agreement.total} (${v.agreement.pct}%)`);
          for (const dg of v.agreement.disagreements) console.log(`  ${dg.slot}: predicted ${dg.predicted} -> selected ${dg.selected}`);
          return;
        }
        if (result.error === 'pending') { console.log('pending — selections not saved yet'); return; }
      } else {
        console.error('usage: cast start --file casting.json [--out verdict.json] | cast status --id <id>');
        (process.exitCode = 1);
        return;
      }
      break;
    }
    case 'sessions': {
      result = await api('GET', '/api/session/list');
      if (result.ok) {
        for (const s of result.data) {
          console.log(`${s.id}  ${s.project_name}  ${new Date(s.updated_at).toISOString()}`);
        }
        return;
      }
      break;
    }
    case 'save':
      result = await api('POST', '/api/session/save', { format: args.format });
      break;
    case 'export':
      result = await api('POST', '/api/session/export', {
        dest: args.dest ? resolve(args.dest) : undefined,
        trim: args.trim !== undefined ? bool(args.trim) : undefined,
        normal: args.normal !== undefined ? bool(args.normal) : undefined,
      }, { sessionId: args.session });
      break;
    case 'skin-tone':
      result = await api('POST', '/api/workbench/skin-tone', { tone: sub });
      break;
    case 'pivot':
      result = await api('POST', '/api/session/pivot', { x: num(args.x), y: num(args.y), anchor: args.anchor });
      break;

    case 'draw':
      result = await api('POST', '/api/draw', {
        type: sub, cell: args.cell, color: args.color, shape_name: args.name,
        x: num(args.x), y: num(args.y),
        x1: num(args.x1), y1: num(args.y1), x2: num(args.x2), y2: num(args.y2),
        cx: num(args.cx), cy: num(args.cy),
        r: num(args.r), rx: num(args.rx), ry: num(args.ry),
        w: num(args.w), h: num(args.h),
        points: args.points,
        filled: args.filled !== undefined ? bool(args.filled) : undefined,
        visible: args.visible !== undefined ? bool(args.visible) : undefined,
        z: num(args.z),
        pattern: args.pattern, color2: args.color2,
        // highlight/shadow params
        shape: args.shape, direction: args.direction,
        strength: num(args.strength),
        count: num(args.count),
        dither: args.dither !== undefined ? bool(args.dither) : undefined,
        span_deg: num(args['span-deg']),
        radius_factor: num(args['radius-factor']),
        intensity: args.intensity,
        coverage: args.coverage !== undefined ? bool(args.coverage) : undefined,
        width: num(args.width),
        erase: args.erase !== undefined ? bool(args.erase) : undefined,
        from_deg: num(args['from-deg']),
        to_deg: num(args['to-deg']),
        clip_to: args['clip-to'],
        shape_prefix: args['shape-prefix'],
        shapes: args.shapes,
        group: args.group,
        cell_group: args['cell-group'],
      });
      break;

    case 'shapes':
      result = await api('GET', `/api/shapes?cell=${args.cell}`);
      if (result.ok) {
        const lines = result.data.map(s =>
          `  ${s.name ?? s.id}: ${s.type} z=${s.zIndex} color=${s.color}`
        );
        console.log(lines.join('\n'));
        return;
      }
      break;

    case 'rename':
      result = await api('POST', '/api/shape/name', { cell: args.cell, shape_id: sub, name: args.as });
      break;
    case 'move':
      result = await api('POST', '/api/shape/move', { cell: args.cell, name: sub, dx: num(args.dx), dy: num(args.dy) });
      break;
    case 'move-to':
      result = await api('POST', '/api/shape/move-to', { cell: args.cell, shape: sub, x: num(args.x), y: num(args.y) });
      break;
    case 'resize': {
      // Collect individual shape-param flags into an updates object
      const individualFlags = {};
      for (const key of ['r', 'rx', 'ry', 'w', 'h', 'x1', 'y1', 'x2', 'y2']) {
        if (args[key] !== undefined) individualFlags[key] = num(args[key]);
      }
      if (args.filled !== undefined) individualFlags.filled = bool(args.filled);

      // Parse --updates JSON fallback, then merge individual flags on top (individual wins)
      let base = {};
      if (args.updates) {
        try { base = JSON.parse(args.updates); } catch { base = {}; }
      }
      const updates = { ...base, ...individualFlags };

      result = await api('POST', '/api/shape/resize', { cell: args.cell, shape: sub, updates });
      break;
    }
    case 'recolor':
      result = await api('POST', '/api/shape/recolor', { cell: args.cell, name: sub, color: args.color, color2: args.color2 });
      break;
    case 'delete':
      result = await api('POST', '/api/shape/delete', { cell: args.cell, name: sub });
      break;
    case 'clone':
      result = await api('POST', '/api/shape/clone', { from_cell: args.from, to_cell: args.to, shape: sub, new_name: args.as });
      break;
    case 'flip':
      result = await api('POST', '/api/shape/flip', { cell: args.cell, name: sub, axis: args.axis, about: args.about });
      break;
    case 'duplicate':
      result = await api('POST', '/api/shape/duplicate', { cell: args.cell, shape: sub, as: args.as, mirror: args.mirror });
      break;
    case 'rotate':
      result = await api('POST', '/api/shape/rotate', { cell: args.cell, name: sub, deg: num(args.deg), about: args.about });
      break;

    case 'copy':
      result = await api('POST', '/api/cell/copy', { from: args.from, to: args.to });
      break;
    case 'clone-cell': {
      const to = args.to?.split(/\s+/).filter(Boolean) ?? [];
      result = await api('POST', '/api/cell/clone-fanout', { from: args.from, to });
      break;
    }
    case 'clear':
      result = await api('POST', '/api/cell/clear', { cell: args.cell });
      break;
    case 'surface':
    case 'lighting': {
      if(typeof args.cell!=='string'||!args.cell.length)throw new Error(`${cmd} requires --cell <ref>`);
      const selection={cell:args.cell,...(cmd==='surface'?{
        ...(args.shape===undefined?{}:{shape:args.shape}),
        ...(args['shape-id']===undefined?{}:{shapeId:args['shape-id']}),
      }:{})};
      let operation;
      if(sub==='read')operation={command:cmd,sub:'read',...selection};
      else if(sub==='clear')operation={command:cmd,...selection,[cmd]:null};
      else if(sub==='set'){
        if(!args.file)throw new Error(`${cmd} set requires --file <JSON file>`);
        operation={command:cmd,...selection,[cmd]:JSON.parse(readFileSync(resolve(args.file),'utf8'))};
      } else throw new Error(`Usage: ${cmd} read|clear --cell <ref> | ${cmd} set --cell <ref> --file <JSON file>`);
      const {mapCommandToApi}=await import('./batch-commands.js'),mapped=mapCommandToApi(operation);
      result=await api(mapped.method,mapped.path,mapped.body,{sessionId:args.session});
      break;
    }
    case 'duration': {
      if (typeof args.cell !== 'string' || !args.cell.length) throw new Error('duration requires --cell <ref>');
      const { mapCommandToApi } = await import('./batch-commands.js');
      let operation;
      if (sub === 'read') operation = { command: 'duration', sub: 'read', cell: args.cell, ...(args.group === undefined ? {} : { group: args.group }) };
      else if (sub === 'clear') operation = { command: 'duration', cell: args.cell, ms: null };
      else if (sub === 'set') {
        const ms = timingNumber(name, 'Frame duration');
        if (!Number.isSafeInteger(ms) || ms < 1) throw new Error('Frame duration must be positive safe-integer milliseconds');
        operation = { command: 'duration', cell: args.cell, ms };
      } else throw new Error('Usage: duration read|clear --cell <ref> | duration set <ms> --cell <ref>');
      const mapped = mapCommandToApi(operation);
      result = await api(mapped.method, mapped.path, mapped.body, { sessionId: args.session });
      break;
    }
    case 'layer': {
      const {mapCommandToApi}=await import('./batch-commands.js');
      const mapped=mapCommandToApi({command:'layer',sub,cell:args.cell,...(sub==='edit'?{id:name,...(args.dx!==undefined?{dx:num(args.dx)}:{}),...(args.dy!==undefined?{dy:num(args.dy)}:{}),...(args.z!==undefined?{z:num(args.z)}:{})}:{})});
      result=await api(mapped.method,mapped.path,mapped.body,{sessionId:args.session});
      break;
    }
    case 'outline': {
      const { mapCommandToApi } = await import('./batch-commands.js');
      const params = { cell: args.cell };
      for (const key of ['color', 'place', 'matrix', 'include', 'exclude', 'prefix']) if (args[key] !== undefined) params[key] = args[key];
      if (args.remove !== undefined) params.remove = bool(args.remove);
      const mapped = mapCommandToApi({ command: 'outline', ...params });
      result = await api(mapped.method, mapped.path, mapped.body, { sessionId: args.session });
      break;
    }
    case 'compose': {
      if (!args.file) throw new Error('compose requires --file composition.json (cell,prefix,parts,placements)');
      const spec = JSON.parse(readFileSync(resolve(args.file), 'utf8'));
      if (args.cell) spec.cell = args.cell;
      const { mapCommandToApi } = await import('./batch-commands.js');
      const mapped = mapCommandToApi({ ...spec, command: bool(args.plan) ? 'compose-plan' : 'compose' });
      result = await api(mapped.method, mapped.path, mapped.body, { sessionId: args.session });
      break;
    }
    case 'ascii': {
      const { mapCommandToApi } = await import('./batch-commands.js');
      let params;
      if (sub === 'read') {
        params = { cell: args.cell, x: num(args.x), y: num(args.y), w: num(args.w), h: num(args.h),
          ...(args.colors ? { colors: JSON.parse(args.colors) } : {}) };
      } else if (sub === 'patch') {
        if (!args.file) throw new Error('ascii patch requires --file patch.json (x,y,rows,colors,prefix)');
        params = { ...JSON.parse(readFileSync(resolve(args.file), 'utf8')), cell: args.cell };
      } else throw new Error('Usage: ascii read --cell --x --y --w --h | ascii patch --cell --file patch.json');
      const mapped = mapCommandToApi({ command: 'ascii', sub, ...params });
      result = await api(mapped.method, mapped.path, mapped.body, { sessionId: args.session });
      break;
    }
    case 'mirror':
      result = await api('POST', '/api/cell/mirror', { cell: args.cell, axis: args.axis });
      break;
    case 'ref': {
      if (sub === 'set') {
        const refPath = positional[1];
        if (!refPath) { console.error('Usage: ref set <image.png> --cell R,C [--opacity 0.35]'); process.exitCode = 1; return; }
        result = await api('POST', '/api/cell/reference', {
          cell: args.cell, path: resolve(refPath), opacity: num(args.opacity),
        });
      } else if (sub === 'clear') {
        result = await api('POST', '/api/cell/reference', { cell: args.cell, path: null });
      } else {
        console.error('Usage: ref set <image.png> --cell R,C [--opacity 0.35] | ref clear --cell R,C');
        process.exitCode = 1;
        return;
      }
      break;
    }
    case 'rotate-cell':
      result = await api('POST', '/api/cell/rotate', { cell: args.cell, deg: num(args.deg) });
      break;
    case 'name':
      result = await api('POST', '/api/cell/name', { cell: args.cell, name: args.as });
      break;
    case 'view': {
      const out = args.out ? resolve(args.out) : undefined;
      if (bool(args.sheet)) {
        result = await api('POST', '/api/view/sheet', { scale: num(args.scale), out, channel: args.channel });
        break;
      }
      if (args.stack) {
        // Commas or spaces; R,C pairs survive: --stack sky,0,1,land
        result = await api('POST', '/api/view/stack', { cells: args.stack, scale: num(args.scale), out, channel: args.channel });
        break;
      }
      const format = (args.png || args.out) ? 'png' : 'terminal';
      result = await api('POST', '/api/cell/view', { cell: args.cell, format, scale: num(args.scale), out, channel: args.channel });
      if (result.ok && result.data?.terminal) {
        console.log(result.data.terminal);
        return;
      }
      break;
    }
    case 'undo':
      result = await api('POST', '/api/cell/undo', { cell: args.cell });
      break;
    case 'redo':
      result = await api('POST', '/api/cell/redo', { cell: args.cell });
      break;

    case 'group':
      switch (sub) {
        case 'create': result = await api('POST', '/api/group/cell/create', { name: name, cells: args.cells?.split(' ') ?? positional.slice(2), fps: num(args.fps), direction: args.direction, ...(args.loop===undefined?{}:{loop:explicitBoolean(args.loop)}) }, { sessionId: args.session }); break;
        case 'fps':    result = await api('POST', '/api/group/cell/fps', { name: name, fps: num(positional[2]) }, { sessionId: args.session }); break;
        case 'loop':   result = await api('POST', '/api/group/cell/loop', { name, loop: explicitBoolean(positional[2]) }, { sessionId: args.session }); break;
        case 'direction': result = await api('POST', '/api/group/cell/direction', { name: name, direction: positional[2] }, { sessionId: args.session }); break;
        case 'list':   result = await api('GET', '/api/group/cell/list',undefined, { sessionId: args.session }); break;
        case 'add':    result = await api('POST', '/api/group/cell/add', { name: name, cells: args.cells?.split(' ') ?? positional.slice(2) }, { sessionId: args.session }); break;
        case 'remove': result = await api('POST', '/api/group/cell/remove', { name: name, cells: args.cells?.split(' ') ?? positional.slice(2) }, { sessionId: args.session }); break;
        case 'delete': result = await api('POST', '/api/group/cell/delete', { name: name }, { sessionId: args.session }); break;
      }
      break;

    case 'shape-group':
      switch (sub) {
        case 'create': result = await api('POST', '/api/group/shape/create', {
          cell: args.cell, name: name,
          shapes: args.shapes?.split(' ') ?? positional.slice(2),
          all_cells: bool(args['all-cells']) || undefined,
          pattern: args.pattern,
        }); break;
        case 'list':   result = await api('GET', `/api/group/shape/list?cell=${args.cell}`); break;
        case 'add':    result = await api('POST', '/api/group/shape/add', { cell: args.cell, name: name, shapes: args.shapes?.split(' ') ?? positional.slice(2) }); break;
        case 'remove': result = await api('POST', '/api/group/shape/remove', { cell: args.cell, name: name, shapes: args.shapes?.split(' ') ?? positional.slice(2) }); break;
        case 'delete': result = await api('POST', '/api/group/shape/delete', { cell: args.cell, name: name }); break;
      }
      break;

    case 'move-group':
      result = await api('POST', '/api/group/shape/move', {
        name: sub, cell: args.cell, all_cells: bool(args['all-cells']),
        dx: num(args.dx), dy: num(args.dy),
      });
      break;

    case 'recolor-group':
      result = await api('POST', '/api/group/shape/recolor', {
        name: sub, cell: args.cell, all_cells: bool(args['all-cells']), color: args.color, color2: args.color2,
      });
      break;

    case 'tween': {
      const shapeName = sub;
      const groupName = args.group;
      if (!shapeName || !groupName) {
        console.error('Usage: tween <shape> --group <cellgroup> [--to X,Y] [--from X,Y] [--to-updates JSON] [--from-updates JSON] [--ease linear|in|out|in-out]');
        process.exitCode = 1;
        return;
      }
      const parseXY = (s) => {
        const m = String(s).match(/^(-?\d+),(-?\d+)$/);
        return m ? { x: Number(m[1]), y: Number(m[2]) } : null;
      };
      const to = args.to ? parseXY(args.to) : null;
      if (args.to && !to) { console.error('--to must be "X,Y"'); process.exitCode = 1; return; }
      const from = args.from ? parseXY(args.from) : null;
      if (args.from && !from) { console.error('--from must be "X,Y"'); process.exitCode = 1; return; }
      let toUpdates = null, fromUpdates = null;
      try { if (args['to-updates']) toUpdates = JSON.parse(args['to-updates']); }
      catch { console.error('--to-updates must be a JSON object'); process.exitCode = 1; return; }
      try { if (args['from-updates']) fromUpdates = JSON.parse(args['from-updates']); }
      catch { console.error('--from-updates must be a JSON object'); process.exitCode = 1; return; }

      result = await api('POST', '/api/shape/tween', {
        group: groupName, shape: shapeName,
        to, from, to_updates: toUpdates, from_updates: fromUpdates,
        ease: args.ease,
      });
      if (result.ok) {
        console.log(`Tweened "${shapeName}" across ${result.data.frames} frames of "${groupName}"`);
        return;
      }
      break;
    }

    case 'view-anim': {
      const groupName = sub;
      const { buildTerminalPlaybackPlan, waitForFrame } = await import('../server/engine/animation-playback.js');
      const fps = args.fps === undefined ? undefined : timingNumber(args.fps, 'Animation FPS');
      const loops = args.loops === undefined ? undefined : timingNumber(args.loops, 'Animation loops');
      const snapshot = await api('GET', '/api/workbench/project', undefined, { sessionId: args.session });
      if (!snapshot.ok) throw new Error(snapshot.error);
      const plan = buildTerminalPlaybackPlan(snapshot.data, groupName, { fps, loops });
      const sessionId = args.session ?? snapshot.session_id;
      const frames = [];
      for (const cellRef of plan.frames) {
        const viewResult = await api('POST', '/api/cell/view', { cell: cellRef, format: 'terminal' }, { sessionId });
        if (!viewResult.ok) { console.error(viewResult.error); process.exitCode = 1; return; }
        frames.push(viewResult.data.terminal);
      }
      const totalFrames = frames.length;
      let loopsPlayed = 0;
      while (plan.loops === 0 || loopsPlayed < plan.loops) {
        for (let i = 0; i < totalFrames; i++) {
          if (loopsPlayed > 0 || i > 0) {
            process.stdout.write('\x1b[H\x1b[2J');
          }
          process.stdout.write(frames[i]);
          process.stdout.write(`\nFrame ${i + 1}/${totalFrames} — ${groupName} · ${plan.frames[i]} · ${plan.durations[i]} ms\n`);
          await waitForFrame(plan.durations[i]);
        }
        loopsPlayed++;
      }
      return;
    }

    case 'batch': {
      const { mapCommandToApi } = await import('./batch-commands.js');
      const continueOnError = bool(args['continue-on-error']);
      const json = bool(args.json);
      const quiet = json || bool(args.quiet);
      const report = emptyBatchReport();
      const fail = (index, command, error) => {
        report.ok = false;
        report.failed++;
        report.errors.push({ index, command, error: error.message });
        process.exitCode = 1;
        console.error(`ERROR at op ${index ?? 0}/${report.total}: ${command} — ${error.message}`);
      };
      try {
        const inlineVars = args.vars ? parseVarsFlag(args.vars) : null;
        let frames = null;
        if (args['vars-file']) {
          const framesJson = JSON.parse(readFileSync(args['vars-file'], 'utf-8'));
          if (!Array.isArray(framesJson)) {
            throw new Error('--vars-file must contain a JSON array of variable dicts');
          }
          frames = framesJson;
        }
        let commands;

        if (args.stdin) {
          const data = await new Promise((resolve, reject) => {
            const chunks = [];
            process.stdin.on('data', chunk => chunks.push(chunk));
            process.stdin.on('end', () => resolve(Buffer.concat(chunks).toString('utf-8')));
            process.stdin.on('error', reject);
          });
          commands = JSON.parse(data);
        } else {
          const filePath = sub;
          if (!filePath) throw new Error('Usage: agent-sprites batch <file.json> or agent-sprites batch --stdin');
          commands = JSON.parse(readFileSync(filePath, 'utf-8'));
        }

        if (!Array.isArray(commands)) throw new Error('Batch input must be a JSON array');

        const runs = frames ?? [inlineVars];
        const total = commands.length * runs.length;
        report.total = total;

        runsLoop:
        for (const frameVars of runs) {
          for (let i = 0; i < commands.length; i++) {
            const opIndex = ++report.attempted;
            let cmd = commands[i];
            let label = cmd && typeof cmd === 'object' ? describeBatchCommand(cmd) : 'invalid operation';
            try {
              if (frameVars) cmd = substituteVars(cmd, frameVars);
              if (!cmd || typeof cmd !== 'object' || Array.isArray(cmd)) throw new Error('Batch operation must be an object');
              label = describeBatchCommand(cmd);
              const { method, path, body } = mapCommandToApi(cmd);
              const res = await api(method, path, body, { sessionId: args.session });
              if (!res.ok) throw new Error(res.error);
              if (!quiet) console.log(`[${opIndex}/${total}] ${label} -> ok`);
              report.succeeded++;
              if ((cmd.command === 'ascii' && cmd.sub === 'read') || (['duration','surface','lighting'].includes(cmd.command) && cmd.sub === 'read') || (cmd.command==='layer'&&cmd.sub==='list') || cmd.command === 'compose-plan') {
                (report.results ??= []).push({ index: opIndex, command: cmd.command, data: res.data });
                if (!quiet) console.log(JSON.stringify(res.data));
              }
              if (res.artifacts) report.artifacts.push(...res.artifacts);
              if (res.export) report.exports.push(res.export);
            } catch (e) {
              if (!quiet) console.log(`[${opIndex}/${total}] ${label} -> ERROR: ${e.message}`);
              fail(opIndex, label, e);
              if (!continueOnError) break runsLoop;
            }
          }
        }
      } catch (e) {
        fail(null, 'batch input', e);
      }
      // A report describes this server's active project, never another server's
      // most recently updated SQLite session. Preserve the batch failure if the
      // server became unavailable before we could retrieve this extra context.
      try {
        const status = await api('GET', '/api/session/status');
        if (status.ok) report.session = status.data;
      } catch { /* operation errors above remain authoritative */ }
      if (json) console.log(JSON.stringify(report));
      else {
        console.log(`Done: ${report.succeeded}/${report.total} succeeded${report.failed ? `, ${report.failed} failed` : ''}`);
        for (const artifact of report.artifacts) console.log(`${artifact.type}: ${artifact.path}`);
      }
      return;
    }

    default:
      console.error(`Unknown command: ${cmd}`);
      (process.exitCode = 1);
  }

  if (result) {
    if (result.ok) console.log(typeof result.data === 'string' ? result.data : JSON.stringify(result.data, null, 2));
    else { console.error(result.error); (process.exitCode = 1); }
  }
}

run().catch(e => { console.error(e.message); (process.exitCode = 1); });
