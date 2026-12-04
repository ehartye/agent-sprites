import { test, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, writeFileSync, readFileSync, readdirSync, rmSync, existsSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { buildProject } from '../../server/build/project-build.js';
import { buildProjectSet } from '../../server/build/project-set.js';
import { inspectArtifactIntegrity } from '../../server/build/artifact-integrity.js';

const exec = promisify(execFile);
const cli = fileURLToPath(new URL('../../scripts/sprite.js', import.meta.url));
let dir;

beforeEach(() => {
  dir = realpathSync(mkdtempSync(join(tmpdir(), 'sprite-data-only-')));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

function runCli(...args) {
  return exec(process.execPath, [cli, ...args], {
    cwd: dir,
    windowsHide: true,
    env: { ...process.env, SPRITE_PORT: '1' },
  }).then(r => ({ ...r, code: 0 }), e => e);
}

test('character build with dataOnly: true emits pure data assets with zero JS/TS runtime files', async () => {
  const configPath = join(dir, 'sprite-project.json');
  writeFileSync(configPath, JSON.stringify({
    version: 1,
    output: 'dist',
    scale: 1,
    dataOnly: true,
    character: {
      name: 'hero',
      mode: 'idle',
      fps: 10,
      people: [{ id: 'mara', body: 'adult-sturdy', hair: 'bun', skin: 'umber' }],
      outfits: ['casual'],
      directions: ['down'],
    },
    expectedFrames: ['mara_casual_down_idle'],
  }));
  const result = await buildProject(configPath);
  expect(result.errors).toEqual([]);
  expect(result.ok).toBe(true);

  const emitted = readdirSync(join(dir, 'dist'));
  expect(emitted.filter(name => /\.(?:mjs|d\.mts)$/.test(name))).toEqual([]);
  expect(emitted).not.toContain('playback-runtime.mjs');
  expect(emitted).not.toContain('ui-software-manifest.json');
  expect(emitted).toEqual(expect.arrayContaining(['hero.png', 'hero.atlas.json', 'character-report.json', 'sprite-manifest.json']));
  expect(result.artifacts.playbackRuntime).toBeUndefined();

  const manifest = JSON.parse(readFileSync(result.artifacts.manifest, 'utf8'));
  expect(manifest.files.playbackRuntime).toBeUndefined();
  expect(inspectArtifactIntegrity(join(dir, 'dist'), manifest)).toEqual([]);

  const listPath = join(dir, 'sprite-projects.json');
  writeFileSync(listPath, JSON.stringify({ version: 1, projects: ['./sprite-project.json'] }));
  const checked = await buildProjectSet(listPath, { check: true });
  expect(checked.ok).toBe(true);
}, 20000);

test('UI font build with dataOnly: true emits pure data assets with zero JS/TS runtime files or UI software manifest', async () => {
  const configPath = join(dir, 'sprite-project.json');
  writeFileSync(configPath, JSON.stringify({
    version: 1,
    output: 'dist',
    scale: 1,
    dataOnly: true,
    ui: { name: 'ui-font', kind: 'font', characters: ' Ag?' },
  }));
  const result = await buildProject(configPath);
  expect(result.errors).toEqual([]);
  expect(result.ok).toBe(true);

  const emitted = readdirSync(join(dir, 'dist'));
  expect(emitted.filter(name => /\.(?:mjs|d\.mts)$/.test(name))).toEqual([]);
  expect(emitted).not.toContain('ui-boot.mjs');
  expect(emitted).not.toContain('ui-software-manifest.json');
  expect(emitted).toEqual(expect.arrayContaining([
    'ui-font.png',
    'ui-font.atlas.json',
    'ui-report.json',
    'ui-phaser.json',
    'font-proof.png',
    'font-proof.json',
    'sprite-manifest.json',
  ]));
  expect(result.artifacts.uiBoot).toBeUndefined();
  expect(result.artifacts.uiRuntime).toBeUndefined();
  expect(result.artifacts.uiSoftwareManifest).toBeUndefined();

  const manifest = JSON.parse(readFileSync(result.artifacts.manifest, 'utf8'));
  expect(inspectArtifactIntegrity(join(dir, 'dist'), manifest)).toEqual([]);

  const listPath = join(dir, 'sprite-projects.json');
  writeFileSync(listPath, JSON.stringify({ version: 1, projects: ['./sprite-project.json'] }));
  const checked = await buildProjectSet(listPath, { check: true });
  expect(checked.ok).toBe(true);
}, 20000);

test('CLI --data-only overrides a UI font config without dropping .mjs/.d.mts or ui-software-manifest.json', async () => {
  const configPath = join(dir, 'sprite-project.json');
  writeFileSync(configPath, JSON.stringify({
    version: 1,
    output: 'dist',
    scale: 1,
    ui: { name: 'ui-font', kind: 'font', characters: ' AB?' },
  }));
  const ran = await runCli('build', configPath, '--data-only', '--json');
  expect(ran.code, ran.stdout + ran.stderr).toBe(0);
  const report = JSON.parse(ran.stdout);
  expect(report.ok).toBe(true);

  const emitted = readdirSync(join(dir, 'dist'));
  expect(emitted.filter(name => /\.(?:mjs|d\.mts)$/.test(name))).toEqual([]);
  expect(emitted).not.toContain('ui-boot.mjs');
  expect(emitted).not.toContain('ui-software-manifest.json');
  expect(emitted).toEqual(expect.arrayContaining([
    'ui-font.png',
    'ui-font.atlas.json',
    'ui-report.json',
    'ui-phaser.json',
    'font-proof.png',
    'font-proof.json',
    'sprite-manifest.json',
  ]));
}, 20000);

test.each(['yes', 1, null])('invalid config dataOnly %j fails before publication', async dataOnly => {
  const configPath = join(dir, 'sprite-project.json');
  writeFileSync(configPath, JSON.stringify({
    version: 1,
    output: 'dist',
    scale: 1,
    dataOnly,
    ui: { name: 'ui-font', kind: 'font', characters: ' A?' },
  }));
  const result = await buildProject(configPath);
  expect(result.ok).toBe(false);
  expect(JSON.stringify(result.errors)).toMatch(/dataOnly/);
  expect(existsSync(join(dir, 'dist'))).toBe(false);
});

test('CLI --data-only false overrides config dataOnly: true, rejects invalid values, and rejects --check --data-only', async () => {
  const configPath = join(dir, 'sprite-project.json');
  writeFileSync(configPath, JSON.stringify({
    version: 1,
    output: 'dist',
    scale: 1,
    dataOnly: true,
    ui: { name: 'ui-font', kind: 'font', characters: ' AB?' },
  }));

  // Mutually exclusive --check and --data-only fails before running.
  const conflict = await runCli('build', configPath, '--check', '--data-only');
  expect(conflict.code).not.toBe(0);
  expect(conflict.stderr).toMatch(/mutually exclusive|--check.*--data-only/i);
  expect(existsSync(join(dir, 'dist'))).toBe(false);

  // Invalid CLI --data-only value fails before publication.
  const bogus = await runCli('build', configPath, '--data-only', 'bogus');
  expect(bogus.code).not.toBe(0);
  expect(bogus.stderr).toMatch(/--data-only must be true or false/i);
  expect(existsSync(join(dir, 'dist'))).toBe(false);

  // Explicit --data-only false overrides config dataOnly: true and emits runtime files.
  const overridden = await runCli('build', configPath, '--data-only', 'false', '--json');
  expect(overridden.code, overridden.stdout + overridden.stderr).toBe(0);
  expect(JSON.parse(overridden.stdout).ok).toBe(true);
  const emitted = readdirSync(join(dir, 'dist'));
  expect(emitted).toContain('ui-boot.mjs');
  expect(emitted).toContain('ui-software-manifest.json');
  expect(emitted).toContain('ui-index.mjs');
}, 20000);
