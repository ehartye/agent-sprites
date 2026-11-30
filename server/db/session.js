import { createRequire } from 'module';
import { existsSync, linkSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'fs';
import { dirname, join, resolve } from 'path';
import { homedir } from 'os';

const require = createRequire(import.meta.url);
const Database = require('better-sqlite3');

const TABLES = ['sessions', 'cell_groups', 'shape_groups'];
const samePath = (a, b) => process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b;

/** The managed home, resolved exactly as scripts/managed-runtime.js resolves it. */
export function agentSpritesHome({ env = process.env, home = homedir() } = {}) {
  return resolve(env.AGENT_SPRITES_HOME || join(home, '.agent-sprites'));
}

/** Where releases 0.106.0 and earlier kept every session. */
export function legacySessionDbPath({ home = homedir() } = {}) {
  return join(home, '.claude-sprites', 'session.db');
}

function tableCounts(db) {
  const present = new Set(db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map(row => row.name));
  return Object.fromEntries(TABLES.filter(name => present.has(name)).map(name => [name, db.prepare(`SELECT COUNT(*) AS n FROM ${name}`).get().n]));
}

/**
 * Copy the legacy session database to `target` once. The copy goes through
 * SQLite (VACUUM INTO), so writes still held in the legacy -wal file come with
 * it. The legacy sessions are left in place, never emptied or removed: older
 * releases still use them. (Closing the source connection may fold its -wal file
 * into session.db, as any SQLite client does.)
 * Returns { status } where status is 'target-exists', 'no-legacy' or 'migrated'.
 * Throws when the copy cannot be made or verified; `target` is then untouched.
 */
export function migrateLegacySessionDb({ legacy, target, now = new Date() } = {}) {
  if (existsSync(target)) return { status: 'target-exists', target };
  if (!existsSync(legacy)) return { status: 'no-legacy', target };
  mkdirSync(dirname(target), { recursive: true });
  const temp = `${target}.migrating-${process.pid}-${Math.random().toString(36).slice(2)}`;
  try {
    const source = new Database(legacy, { fileMustExist: true });
    let expected;
    try {
      source.prepare('VACUUM INTO ?').run(temp);
      expected = tableCounts(source);
    } finally { source.close(); }
    const copy = new Database(temp, { fileMustExist: true });
    try {
      const integrity = copy.pragma('integrity_check', { simple: true });
      if (integrity !== 'ok') throw new Error(`integrity check failed: ${integrity}`);
      const actual = tableCounts(copy);
      // Exact counts. A server from an older release writing during the copy
      // makes them differ; the caller then keeps the legacy file and retries next start.
      for (const [name, count] of Object.entries(expected)) {
        if (actual[name] !== count) throw new Error(`table ${name} has ${actual[name]} rows in the copy and ${count} in ${legacy}`);
      }
    } finally { copy.close(); }
    // Claim the target atomically: if another server migrated first, keep its copy.
    try { linkSync(temp, target); } catch (error) {
      if (error.code === 'EEXIST') return { status: 'target-exists', target };
      if (existsSync(target)) return { status: 'target-exists', target };
      renameSync(temp, target);
    }
  } finally { rmSync(temp, { force: true }); }
  try {
    writeFileSync(join(dirname(legacy), 'MOVED.txt'), [
      'agent-sprites copied the sessions in this folder to',
      `  ${target}`,
      `on ${now.toISOString()}. The copy is now the one in use; the sessions here were left in place.`,
      'Releases 0.106.0 and earlier still read and write this folder. Delete it once no',
      'older agent-sprites release is in use on this machine.',
      '',
    ].join('\n'));
  } catch { /* The note is a courtesy; the migration has already succeeded. */ }
  return { status: 'migrated', target, legacy };
}

/**
 * The session database this server opens. SPRITE_DB_PATH wins unchanged. The
 * default lives in the managed home; the first default open copies the legacy
 * ~/.claude-sprites database there. If that copy fails, this run keeps using
 * the legacy file so no saved session is ever hidden.
 */
export function resolveSessionDbPath({ env = process.env, home = homedir(), log = message => console.error(message) } = {}) {
  if (env.SPRITE_DB_PATH) return env.SPRITE_DB_PATH;
  const target = join(agentSpritesHome({ env, home }), 'session.db');
  const legacy = legacySessionDbPath({ home });
  if (samePath(resolve(target), resolve(legacy))) return target;
  try {
    const result = migrateLegacySessionDb({ legacy, target });
    if (result.status === 'migrated') log(`Sessions copied from ${legacy} to ${target}. The old sessions were left in place; see MOVED.txt there.`);
    return target;
  } catch (error) {
    log(`Could not copy sessions from ${legacy} to ${target} (${error.message}); using ${legacy} for this run.`);
    return legacy;
  }
}

export class SessionDB {
  constructor(dbPath = resolveSessionDbPath()) {
    mkdirSync(dirname(dbPath), { recursive: true });
    this.db = new Database(dbPath);
    // WAL + synchronous=FULL ensures every commit is fsynced — force-kills
    // can no longer lose the most recent writes. Minor perf cost, acceptable
    // for this workload (draws are low-frequency vs fsync cost).
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('synchronous = FULL');
    this._init();
  }

  _init() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        created_at INTEGER,
        updated_at INTEGER,
        project_name TEXT,
        json_file TEXT,
        project_path TEXT,
        destination_folder TEXT,
        draft_json TEXT
      );
      CREATE TABLE IF NOT EXISTS cell_groups (
        session_id TEXT,
        name TEXT,
        cells TEXT,
        PRIMARY KEY (session_id, name)
      );
      CREATE TABLE IF NOT EXISTS shape_groups (
        session_id TEXT,
        cell TEXT,
        name TEXT,
        shapes TEXT,
        PRIMARY KEY (session_id, cell, name)
      );
    `);
    // fps column arrived after the table shipped; older DBs lack it.
    try { this.db.exec('ALTER TABLE cell_groups ADD COLUMN fps INTEGER'); } catch { /* already present */ }
    try { this.db.exec('ALTER TABLE cell_groups ADD COLUMN direction TEXT'); } catch { /* already present */ }
  }

  createSession({ project_name, project_path, destination_folder, json_file, draft_json }) {
    const id = `s_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const now = Date.now();
    this.db.prepare(`
      INSERT INTO sessions (id, created_at, updated_at, project_name, json_file, project_path, destination_folder, draft_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, now, now, project_name, json_file, project_path, destination_folder, draft_json);
    return this.getSession(id);
  }

  getSession(id) {
    return this.db.prepare('SELECT * FROM sessions WHERE id = ?').get(id);
  }

  getLastSession() {
    // rowid is strictly monotonic per-insert — reliable tiebreak for
    // same-millisecond updated_at values.
    return this.db.prepare('SELECT * FROM sessions ORDER BY updated_at DESC, rowid DESC LIMIT 1').get();
  }

  updateDraft(id, draft_json) {
    // The written row must become the globally most-recent even when writes
    // land within the same millisecond, so "most recently updated" ordering
    // (listSessions, findSessionByName, getLastSession) never ties.
    this.db.prepare(`
      UPDATE sessions SET draft_json = ?,
        updated_at = MAX(?, (SELECT MAX(updated_at) FROM sessions) + 1)
      WHERE id = ?
    `).run(draft_json, Date.now(), id);
  }

  updateSession(id, fields) {
    const entries = Object.entries(fields);
    const set = entries.map(([k]) => `${k} = ?`).join(', ');
    const vals = entries.map(([, v]) => v);
    this.db.prepare(`UPDATE sessions SET ${set}, updated_at = MAX(?, (SELECT MAX(updated_at) FROM sessions) + 1) WHERE id = ?`)
      .run(...vals, Date.now(), id);
  }

  listSessions(limit = 20) {
    return this.db.prepare(`
      SELECT id, project_name, created_at, updated_at FROM sessions
      ORDER BY updated_at DESC, rowid DESC LIMIT ?
    `).all(limit);
  }

  findSessionByName(name) {
    return this.db.prepare(`
      SELECT * FROM sessions WHERE project_name = ?
      ORDER BY updated_at DESC, rowid DESC LIMIT 1
    `).get(name);
  }

  setCellGroup(sessionId, name, cells) {
    // Upsert that leaves fps intact (INSERT OR REPLACE would null it out)
    this.db.prepare(`
      INSERT INTO cell_groups (session_id, name, cells) VALUES (?, ?, ?)
      ON CONFLICT (session_id, name) DO UPDATE SET cells = excluded.cells
    `).run(sessionId, name, JSON.stringify(cells));
  }

  setCellGroupFps(sessionId, name, fps) {
    this.db.prepare('UPDATE cell_groups SET fps = ? WHERE session_id = ? AND name = ?')
      .run(fps, sessionId, name);
  }

  getCellGroupFps(sessionId) {
    const rows = this.db.prepare('SELECT name, fps FROM cell_groups WHERE session_id = ? AND fps IS NOT NULL').all(sessionId);
    return Object.fromEntries(rows.map(r => [r.name, r.fps]));
  }

  setCellGroupDirection(sessionId, name, direction) {
    this.db.prepare('UPDATE cell_groups SET direction = ? WHERE session_id = ? AND name = ?')
      .run(direction, sessionId, name);
  }

  getCellGroupDirections(sessionId) {
    const rows = this.db.prepare('SELECT name, direction FROM cell_groups WHERE session_id = ? AND direction IS NOT NULL').all(sessionId);
    return Object.fromEntries(rows.map(r => [r.name, r.direction]));
  }

  deleteCellGroup(sessionId, name) {
    this.db.prepare('DELETE FROM cell_groups WHERE session_id = ? AND name = ?').run(sessionId, name);
  }

  getCellGroups(sessionId) {
    const rows = this.db.prepare('SELECT name, cells FROM cell_groups WHERE session_id = ?').all(sessionId);
    return Object.fromEntries(rows.map(r => [r.name, JSON.parse(r.cells)]));
  }

  setShapeGroup(sessionId, cell, name, shapes) {
    this.db.prepare(`
      INSERT OR REPLACE INTO shape_groups (session_id, cell, name, shapes) VALUES (?, ?, ?, ?)
    `).run(sessionId, cell, name, JSON.stringify(shapes));
  }

  deleteShapeGroup(sessionId, cell, name) {
    this.db.prepare('DELETE FROM shape_groups WHERE session_id = ? AND cell = ? AND name = ?')
      .run(sessionId, cell, name);
  }

  getShapeGroups(sessionId, cell) {
    const rows = this.db.prepare('SELECT name, shapes FROM shape_groups WHERE session_id = ? AND cell = ?')
      .all(sessionId, cell);
    return Object.fromEntries(rows.map(r => [r.name, JSON.parse(r.shapes)]));
  }

  getAllShapeGroups(sessionId) {
    const rows = this.db.prepare('SELECT cell, name, shapes FROM shape_groups WHERE session_id = ?').all(sessionId);
    const result = {};
    for (const r of rows) {
      if (!Object.hasOwn(result, r.cell)) Object.defineProperty(result, r.cell, { value: {}, enumerable: true, configurable: true, writable: true });
      Object.defineProperty(result[r.cell], r.name, { value: JSON.parse(r.shapes), enumerable: true, configurable: true, writable: true });
    }
    return result;
  }

  // Summary readers need membership, never the potentially large member arrays.
  getShapeGroupIndex(sessionId) {
    return this.db.prepare('SELECT cell, name FROM shape_groups WHERE session_id = ?').all(sessionId);
  }

  // Reject large member arrays inside SQLite before copying/parsing them in JS.
  getShapeGroupJSON(sessionId, cell, name, maxBytes) {
    return this.db.prepare(`SELECT CASE WHEN octet_length(shapes) <= ? THEN shapes ELSE NULL END AS json
      FROM shape_groups WHERE session_id = ? AND cell = ? AND name = ?`).get(maxBytes, sessionId, cell, name)?.json;
  }

  migrateShapeGroupAlias(sessionId, alias, cell) {
    if (alias === cell) return;
    this.db.transaction(() => {
      const canonical = this.getShapeGroups(sessionId, cell);
      for (const [name, members] of Object.entries(this.getShapeGroups(sessionId, alias))) {
        if (!Object.hasOwn(canonical, name)) this.setShapeGroup(sessionId, cell, name, members);
        this.deleteShapeGroup(sessionId, alias, name);
      }
    })();
  }

  close() { this.db.close(); }
}
