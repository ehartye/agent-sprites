# Agent Sprites

Draw a sprite from the terminal, watch it change in a local browser, and export a PNG sheet with an Aseprite-compatible JSON atlas. Each part has a name, so you or your agent can move an eye or recolor a coat without redrawing the frame.

[Install](#install) · [Build your first sprite](#quickstart) · [Examples](examples/README.md) · [CLI and workbench guide](docs/workflows.md) · [Interactive gallery](https://ehartye.github.io/agent-sprites/)

<a href="https://ehartye.github.io/agent-sprites/"><img src="https://raw.githubusercontent.com/ehartye/agent-sprites/main/site/assets/scenes/night-station/scene.gif" width="49%" alt="Rain and neon reflections at a quiet night station"></a>
<a href="https://ehartye.github.io/agent-sprites/"><img src="https://raw.githubusercontent.com/ehartye/agent-sprites/main/site/assets/scenes/glasshouse/scene.gif" width="49%" alt="Sunlit glasshouse with butterflies and a rippling fountain"></a>
<a href="https://ehartye.github.io/agent-sprites/"><img src="https://raw.githubusercontent.com/ehartye/agent-sprites/main/site/assets/scenes/ember-workshop/scene.gif" width="49%" alt="An ember-lit workshop with forge sparks and curling steam"></a>
<a href="https://ehartye.github.io/agent-sprites/"><img src="https://raw.githubusercontent.com/ehartye/agent-sprites/main/site/assets/scenes/dusk-shrine/scene.gif" width="49%" alt="A floating shrine with falling water, lanterns and drifting petals"></a>

[Explore the four scenes](https://ehartye.github.io/agent-sprites/) or [open their editable sources](examples/showcase/README.md).

## Install

Use **Node.js 24 or newer** with npm. The CLI works independently of a coding agent. Codex, Gemini CLI, Antigravity and Claude Code share the same [skills](#skills).

### From a terminal

Run these commands one at a time. Stop if a command fails.

```sh
git clone https://github.com/ehartye/agent-sprites.git
cd agent-sprites
node scripts/setup.js
node scripts/setup.js --check --json
```

Look for `"ok": true` in the check report. Setup installs native dependencies in `~/.agent-sprites/releases/` and uses `npm link` to make `agent-sprites` available in your shell. [Setup details and troubleshooting](skills/sprite-setup/SKILL.md) cover permissions, native bindings and version mismatches.

### Agent plugins

Install with one of the following hosts. Use the full repository for local installs.
Setup requires the committed `package-lock.json`, which npm omits from its tarballs.

| Host | Install |
| --- | --- |
| Codex CLI | Run `codex plugin marketplace add ehartye/agent-sprites`, then `codex plugin add agent-sprites@sprites-local`. |
| Gemini CLI | Run `gemini extensions install https://github.com/ehartye/agent-sprites`. |
| Antigravity CLI | Run `agy plugin install https://github.com/ehartye/agent-sprites`. |
| Claude Code | Run `/plugin marketplace add ehartye/agent-sprites`, then `/plugin install agent-sprites@agent-sprites`. |

Start a fresh session and ask the agent to use **sprite-setup** to install the
managed CLI and check version sync. In Claude Code, use `/agent-sprites:sprite-setup`.
To check manually, run `node "<plugin-install-dir>/scripts/setup.js" --check --json`
from your project. Repeat setup after plugin updates. These commands install
from the project repository. They do not require a curated store listing.

## Quickstart

From the repository root, build the included two-frame robot and check the exported atlas.

```sh
agent-sprites build examples/blink/sprite-project.json --json
agent-sprites verify examples/blink/dist/blink.atlas.json --json
```

Open `examples/blink/dist/preview.html` to see the blink. The same folder contains the PNG, atlas and editable `blink.project.json`. Change the body color in [operations.json](examples/blink/operations.json) and rebuild to see the difference.

With only the plugin installed, try asking your agent to “Draw a blue 16×16 robot with a two-frame blink using the pico8 palette. Show both poses on a contact sheet and export the sheet and atlas.” The [step-by-step robot tutorial](docs/workflows.md#quickstart) works in your own project.

## Collaborative preview workbench

Drawing commands start the local server. Open [the workbench](http://localhost:3377) to edit the same session. Use **Save project** to keep an editable file on disk. See [workbench controls](docs/workflows.md#collaborative-preview-workbench), [session storage](docs/workflows.md#where-sessions-live) and [read-only preview sharing](docs/preview-links.md).

## Next steps

- Build [animated scenes](examples/animated-composition/README.md), [characters](examples/native-character/README.md) or [lit sprites](examples/surface-lighting/README.md).
- Inspect [Tessel](https://ehartye.github.io/agent-sprites/tessel.html) and [Marmalade](https://ehartye.github.io/agent-sprites/cat.html) frame by frame.
- [Trace a reference](docs/workflows.md#trace-a-reference-into-editable-shapes), [automate builds](docs/workflows.md#build-a-repeatable-asset-project) or [verify exports](docs/workflows.md#verify-exported-files).
- Generate [app icons](examples/app-icons/README.md) from a built tileset with `agent-sprites app-icons app-icons.json`. A minimal config uses `{"version": 1, "atlas": "built/icons.atlas.json", "output": "icons"}`.

## Skills

With the optional plugin installed, `/agent-sprites:sprite-new bouncer 32 1x8 db-32` starts a
project. These native skills call the same managed CLI:

| Skill | What it does |
|---|---|
| `/agent-sprites:sprite-new` | Create a project (cell size, grid, palette) |
| `/agent-sprites:sprite-open` | Reopen a stored project (SQLite-persisted) |
| `/agent-sprites:sprite-export` | Export sheet PNG + Aseprite JSON atlas |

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

## Development

See the [documentation index](docs/README.md) for development, gallery checks and release procedures.

## License

[MIT](LICENSE)
