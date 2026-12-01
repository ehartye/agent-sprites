import { afterEach, expect, test } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { SessionDB, agentSpritesHome, legacySessionDbPath, migrateLegacySessionDb, resolveSessionDbPath } from '../../server/db/session.js';

const dirs = [], open = [];
afterEach(() => {
  for (const db of open.splice(0)) db.close();
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true, maxRetries: 20, retryDelay: 50 });
});

// A fake user profile: nothing here touches the real home folder.
function profile() {
  const home = mkdtempSync(join(tmpdir(), 'sprite-session-home-'));
  dirs.push(home);
  return { home, legacy: legacySessionDbPath({ home }), target: join(home, '.agent-sprites', 'session.db') };
}

function seedLegacy(legacy, names) {
  mkdirSync(dirname(legacy), { recursive: true });
  const db = new SessionDB(legacy);
  for (const name of names) {
    const s = db.createSession({ project_name: name, project_path: '/p', destination_folder: '/p/out', json_file: null, draft_json: '{"name":"x"}' });
    db.setCellGroup(s.id, 'walk', ['0,0', '0,1']);
  }
  return db;
}

const names = path => { const db = new SessionDB(path); try { return db.listSessions().map(s => s.project_name).sort(); } finally { db.close(); } };

test('the default lives in the managed home and follows AGENT_SPRITES_HOME', () => {
  const { home } = profile();
  expect(agentSpritesHome({ env: {}, home })).toBe(join(home, '.agent-sprites'));
  const custom = join(home, 'custom-home');
  expect(resolveSessionDbPath({ env: { AGENT_SPRITES_HOME: custom }, home, log: () => {} })).toBe(join(custom, 'session.db'));
  expect(resolveSessionDbPath({ env: {}, home, log: () => {} })).toBe(join(home, '.agent-sprites', 'session.db'));
});

test('SPRITE_DB_PATH wins and never triggers a copy', () => {
  const { home, legacy } = profile();
  seedLegacy(legacy, ['old']).close();
  const explicit = join(home, 'elsewhere.db');
  expect(resolveSessionDbPath({ env: { SPRITE_DB_PATH: explicit }, home, log: () => {} })).toBe(explicit);
  expect(existsSync(join(home, '.agent-sprites'))).toBe(false);
});

test('first open copies legacy sessions, including writes still in the WAL, and leaves the legacy file alone', () => {
  const { home, legacy, target } = profile();
  // Keep the writer open so its commits stay in session.db-wal, as with a live older server.
  const writer = seedLegacy(legacy, ['alpha', 'beta']);
  open.push(writer);
  writer.db.pragma('wal_autocheckpoint = 0');
  writer.createSession({ project_name: 'gamma', project_path: '/p', destination_folder: '/p/out', json_file: null, draft_json: '{}' });
  expect(readFileSync(`${legacy}-wal`).length).toBeGreaterThan(0);

  const logs = [];
  expect(resolveSessionDbPath({ env: {}, home, log: m => logs.push(m) })).toBe(target);
  expect(names(target)).toEqual(['alpha', 'beta', 'gamma']);
  const copied = new SessionDB(target);
  try { expect(copied.getCellGroups(copied.findSessionByName('alpha').id)).toEqual({ walk: ['0,0', '0,1'] }); } finally { copied.close(); }
  expect(names(legacy)).toEqual(['alpha', 'beta', 'gamma']);
  expect(readFileSync(join(dirname(legacy), 'MOVED.txt'), 'utf8')).toContain(target);
  expect(logs.join('\n')).toContain('Sessions copied');
  expect(readdirSync(dirname(target)).filter(f => f.includes('.migrating-'))).toEqual([]);
});

test('an existing managed-home database is never overwritten or merged', () => {
  const { legacy, target } = profile();
  seedLegacy(legacy, ['legacy-only']).close();
  mkdirSync(dirname(target), { recursive: true });
  const current = new SessionDB(target);
  current.createSession({ project_name: 'current', project_path: '/p', destination_folder: '/p/out', json_file: null, draft_json: '{}' });
  current.close();
  expect(migrateLegacySessionDb({ legacy, target }).status).toBe('target-exists');
  expect(names(target)).toEqual(['current']);
});

test('with no legacy folder a fresh database starts in the managed home', () => {
  const { home, target } = profile();
  expect(migrateLegacySessionDb({ legacy: legacySessionDbPath({ home }), target }).status).toBe('no-legacy');
  expect(resolveSessionDbPath({ env: {}, home, log: () => {} })).toBe(target);
  expect(existsSync(join(home, '.claude-sprites'))).toBe(false);
});

test('a copy that cannot be made keeps the legacy database for this run', () => {
  const { home, legacy } = profile();
  seedLegacy(legacy, ['kept']).close();
  // A managed home beneath a regular file cannot be created.
  writeFileSync(join(home, 'a-file'), '');
  const logs = [];
  expect(resolveSessionDbPath({ env: { AGENT_SPRITES_HOME: join(home, 'a-file', 'home') }, home, log: m => logs.push(m) })).toBe(legacy);
  expect(logs.join('\n')).toContain(`using ${legacy} for this run`);
  expect(names(legacy)).toEqual(['kept']);
});
