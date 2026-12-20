# Strict pixel UI

For bitmap lettering, inventory panels, dialogue and pixel controls, read the
[UI recipe and runtime contract](../../../examples/ui/README.md). Build separate
`ui` recipes with `kind: "font"` and `kind: "skin"` through the managed launcher.
Use the exported glyph metrics, tone frames, panel insets and `ui-runtime.mjs`;
keep font masks and skin drawing in the tool rather than copying them into a game.

For common dialogs, menus, forms, lists, reading views, notices and HUDs, read the
[shared native component contract](../../../examples/ui/native-components.md) directly.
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
Use the [pure placement and resolution helpers](../../../examples/ui/text-metrics.md#explicit-mixed-resolution-projection)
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
[measured action-group API](../../../examples/ui/action-group.md). Consume its explicit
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

## UI colors, font proof surfaces and the UI runtime export

Full detail is in the [UI README](../../../examples/ui/README.md); apply these rules.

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
