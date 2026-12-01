---
name: sprite-motion
description: Plan pixel-art sprite motion, edit uneven frame holds in milliseconds, or compose independently timed child sprite projects into one editable scene. Use for bounce, idle, walk cycles, key poses, animated stamps, tiles, seeded scatter, phase offsets and delayed one-shots; not for CSS/SVG animation or video editing.
---

# Sprite Motion

Before running sprite operations, use [sprite setup](../sprite-setup/SKILL.md) for
first-time installation and version sync after plugin updates. Always invoke this
plugin's absolute scripts/run-managed.js with Node; never use a PATH executable,
checkout CLI, or plugin-cache CLI. All sprite.js examples mean that launcher.

CLI examples use the invocation from [sprite editing](../sprite-editing/SKILL.md);
load that setup before running commands and stop on command failure.

Principles for multi-frame pixel-art animation on top of the cell-based sprite sheet.
For pixel-scale polish rules of thumb (timing holds, one-frame anticipation, stable clusters between frames) and their confidence, see [sprite craft](../sprite-craft/references/small-sprite-motion.md).

## Compose independent animations

For several animated objects in one scene, use the inline `animation` build source.
Read [animation composition](references/animation-composition.md) before authoring its
config: source project groups or explicit frame lists retain their exact durations,
and stamps, tiles and seeded scatter can offset each instance independently. The
build emits named shapes inside editable isolated layers, plus an animation report.
Copy `examples/animated-composition` into the user's asset source directory, excluding
generated output; build there through the managed launcher and inspect both contact
sheet and full playback. Change source projects/config and rebuild for repeatable
revisions; copy the generated project outside its output directory before manual edits.

## Exact frame holds

For uneven holds, read [frame timing](references/frame-timing.md). Set, inspect or
clear a cell's millisecond override through the managed CLI or the browser's Timing
tab. One cell owns its duration across every group and repeated occurrence; group
FPS supplies timing only when that cell has no override. Preview the chosen group
and inspect the exported atlas. GIF timing is quantized separately from source ms.

## Repeatable humanoid characters

For adult/child casts start with the 16×32 `examples/native-character` generators (primary; see
[sprite character](../sprite-character/SKILL.md)). Their right/left walks plant the support foot in
`createWalker`'s `authored-contact` mode (measured per-frame `frameDistances`); front/back walks use a
uniform stride and claim no planting. For nonhuman humanoids, multipart faces or pressure-suit
variants, use the built-in 40×56 `character` build source before writing a game-local drawing generator.
Read the [recipe contract](../../examples/nonhuman-wayfinder/README.md), copy its JSON
config, and run the managed `build` command. Head kind, two/four arms, body profiles, paired boots, forward
knee hinges and shared eye layers live in the tool; a correction should improve
the shared recipe instead of being copied between games. Inspect the exported
contact sheet at 1× and 4×, scrub contact/passing poses, and compare
`character-report.json` joint guides. Passing geometry checks does not establish
that motion looks natural. Use ordinary named-shape operations for bespoke art;
preserve intentional overrides in source, because rebuilding replaces exports.

## Frame Planning

Lay frames linearly across a row. Name cells or use a cell group so playback order is explicit:

```
sprite.js group create bounce 0,0 0,1 0,2 0,3 0,4 0,5 0,6 0,7
```

Build **one frame completely** first (composition, lighting, details), then `copy` to the remaining cells and adjust. Adjusting per-frame is cheaper than composing eight times.

Outlines are the exception: run `outline` on every frame after the motion is final, because outline pixels do not follow moved or tweened shapes. See the animation workflow in [sprite editing](../sprite-editing/SKILL.md#animation-workflow).

## Key Poses, Breakdowns, In-Betweens

A solid cycle has three layers:
1. **Key poses** — extremes of the motion. For a bounce: *impact squash* and *apex*.
2. **Breakdowns** — the "favoring" frame between keys that establishes the arc. For a bounce: *mid-air* (round, neutral).
3. **In-betweens** — drawn last, fill the gaps between keys and breakdowns.

Draw key poses first, then breakdowns, then in-betweens. This prevents compounding small errors into a broken arc.

## Squash & Stretch

Deform shapes on motion extremes to sell weight and speed. **Base volume must stay constant** — if the ball squashes wider, it must also flatten shorter.

| Moment | Shape |
|---|---|
| Impact (ground contact) | Wide + flat (`rx↑ ry↓`) |
| Rising / falling at speed | Tall + narrow, stretched along motion vector (`ry↑ rx↓`) |
| Apex (top of arc) | Near-neutral or slightly stretched vertically (gravity slowest here) |
| Mid-air coasting | Full neutral shape |

Use `resize <name> --updates '{"rx":5,"ry":3}'` — not `delete` + redraw — so the shape keeps its name and accumulated lighting references.

## Shadow as Elevation

The ground shadow is the audience's elevation cue. Scale it inversely to height:

| Height | Shadow rx | Shadow ry |
|---|---|---|
| On ground (impact) | largest (~0.75 × ball width) | largest |
| Mid-air | medium | thin |
| Apex | smallest (~0.25 × ball width) | thinnest |

Always pin the shadow's `cy` to the ground line — it doesn't move vertically, only scales.

## Timing & Easing

Even frame spacing produces *linear* motion, which reads as mechanical. Real motion eases.

- **Slow in / slow out** — cluster frames near the extremes (apex, impact). For a bounce, spend more frames near the apex (gravity is slowest there) than mid-fall.
- **Snap on impact** — impact squash lasts 1 frame. Faster → more weight.
- **Hold the apex** — 1–2 frames at apex reads as gravity turnaround.
- **Asymmetric frame counts** — 8-frame bounce might split: 1 impact, 2 rising, 1 mid-rise, 2 apex, 1 mid-fall, 1 pre-impact. Avoid perfect symmetry unless the motion is literally symmetric.

## Playback

Inspect a group in the terminal with `view-anim`:

```
sprite.js view-anim bounce --fps 8 --loops 3
```

Lower inherited FPS (6–10) for weighty motion, higher (12–16) for zippy motion.
Explicit cell milliseconds still take precedence over a preview FPS override.
The web UI at `localhost:3377` (or the selected `SPRITE_PORT`) previews the same
resolved timing; use its Timing tab to edit holds.

## Common Cycles

### Bounce (8 frames)
```
0: impact squash       (shadow wide,   ball flat-wide)
1: rising stretch      (shadow medium, ball tall)
2: mid-rise neutral    (shadow small,  ball round)
3: apex stretch up     (shadow tiny,   ball slightly tall)
4: apex peak           (shadow tiny,   ball neutral)
5: falling stretch     (mirror of 3)
6: mid-fall neutral    (mirror of 2)
7: pre-impact stretch  (mirror of 1)
```

### Idle (4–6 frames)
Subtle bob — ball moves up 1–2px mid-cycle, shadow shrinks 1px, easing slow-in/slow-out. Avoid large motion; it should be hypnotic.

### Walk (8 frames)
Contact / down / passing / high-point for each leg (×2 legs = 8 frames). Same squash/stretch principles apply to the body — it should rise/fall 1–2px with each step.

### Small side-view walk (eight poses)

For a top-down adult, build the [eight-pose diagonal walk](../../examples/native-character/diagonal-walk/README.md). Each half-second loop shows contact, load, passing and heel rise for both legs.

Use the bundled `<plugin-root>/examples/character-walk` as a starting point for a
small humanoid. Resolve the root two parents above this loaded skill and copy the
example's source files (`generate.mjs`, `character.json`, `sprite-project.json`)
into the user's asset source directory. Exclude any existing `dist` directory:
its build ownership belongs to the original config path. Keep generated output
out of the plugin cache. Read its [parameters and anatomy](../../examples/character-walk/README.md).

1. Adjust `character.json`: stride 2–5 pixels, bob 0–1, fps 4–12, and color ramps.
2. Run the absolute managed launcher: `build <copied-folder>/sprite-project.json --json`.
3. Inspect the emitted contact sheet and play `preview.html` through a full loop.
   Follow the `walk` tag through heel contact, load, single support and toe-off
   on each leg. Check a grounded boot at y=29, a lifted swing boot, and arm
   swing opposing the same-side leg.
4. Keep `right_*` (near) and `left_*` (far) anatomical names across the cycle.
   Accessories follow a fixed named hand; screen-left/right changes during swing.

The generator emits ordinary named rectangles/polygons and shape groups. It is
24×32 source art, not a rig or arbitrary-size template. For different proportions,
author new keyed poses; use nearest-neighbor scaling for display. Do not rotate
thin limbs to synthesize a walk. Edit the generator/parameters for repeatable builds;
copy the generated editable project outside `dist` before manual-only refinements.

## Naming Conventions for Animation

Use `name` to label each frame semantically:

```
sprite.js name --cell 0,0 --as impact
sprite.js name --cell 0,4 --as apex
```

Names survive edits and make `shapes --cell impact` legible later.

## Anti-Patterns

- **Copying without adjusting** — 8 identical frames is not animation.
- **Volume-violating squash** — ball grows wider on impact but stays the same height. Reads as inflation, not compression.
- **Shadow stays the same size** — kills the depth cue; sprite reads as sliding, not bouncing.
- **Linear timing** — even frame spacing makes motion feel robotic. Plan slow-ins.
- **Outlining before the motion** — an outline or border copied from the first frame stays put while the body moves. Outline each frame last.
- **Matching highlight across every frame unchanged** — for a bouncing ball the light direction is constant so this is actually *correct*; but for rotating objects, highlights must orbit. Know which case you're in.

## Reference

Use `sprite-shading` for per-frame lighting. Use `sprite-editing` for the raw commands.
