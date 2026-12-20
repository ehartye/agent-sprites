import { expect, test } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describeSource } from '../../scripts/managed-runtime.js';

const read = path => readFileSync(path, 'utf8');
const json = path => JSON.parse(read(path));
const codex = json('.codex-plugin/plugin.json');
const antigravity = json('.antigravity-plugin/plugin.json');

test('plugin hosts agree with the managed release and local catalogs', () => {
  const { name, version } = json('package.json');
  expect(describeSource('.').version).toBe(version);
  for (const plugin of [codex, antigravity, json('gemini-extension.json'),
    json('.claude-plugin/plugin.json'), json('.claude-plugin/marketplace.json').plugins[0]]) {
    expect(plugin).toMatchObject({ name, version });
  }
  expect(json('.agents/plugins/marketplace.json').plugins[0]).toMatchObject({
    name, source: { source: 'local', path: './' },
  });
  expect(codex.skills).toBe('./skills/');
  expect(antigravity).toMatchObject({
    displayName: codex.interface.displayName,
    suggestedPrompts: codex.interface.defaultPrompt,
    author: { name: codex.interface.developerName },
  });
  expect(codex.interface.defaultPrompt).toHaveLength(3);
  for (const icon of [codex.interface.logo, codex.interface.composerIcon, antigravity.logo]) {
    expect(readFileSync(icon).toString('ascii', 1, 4)).toBe('PNG');
  }
});

test('every shared skill fits the Antigravity loader and resolves its setup files', () => {
  const skills = readdirSync(codex.skills);
  expect(skills).toContain('sprite-setup');
  for (const skill of skills) {
    const dir = resolve(codex.skills, skill);
    const source = read(resolve(dir, 'SKILL.md'));
    expect(source.split(/\r?\n/)).toContain('name: ' + skill);
    const body = source.replace(/^---\r?\n[\s\S]+?\r?\n---\r?\n/, '');
    expect(Buffer.byteLength(body), skill).toBeLessThanOrEqual(24000);
    for (const script of ['setup.js', 'run-managed.js']) {
      expect(existsSync(resolve(dir, '../../scripts', script))).toBe(true);
    }
  }
  for (const guide of ['terrain', 'pixel-ui']) {
    const path = 'skills/game-integration/references';
    expect(read(path + '/../SKILL.md')).toContain('references/' + guide + '.md');
    for (const [, link] of read(path + '/' + guide + '.md').matchAll(/\]\((\.\.\/[^)#]+)/g)) {
      expect(existsSync(resolve(path, link)), link).toBe(true);
    }
  }
});
