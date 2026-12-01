import { afterEach, beforeEach, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SessionDB } from '../../server/db/session.js';
import { startWebServer } from '../../server/web/http.js';
import { mapCommandToApi } from '../../scripts/batch-commands.js';

let state, server, base, dir;
beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'sprite-outline-'));
  state = { db: new SessionDB(':memory:'), project: null, sessionId: null };
  server = await startWebServer(state, 0);
  base = `http://localhost:${server.port}`;
});
afterEach(async () => {
  await server.dispose?.(); server.wss.close(); server.httpServer.closeAllConnections?.();
  await new Promise(resolve => server.httpServer.close(resolve));
  state.db.close(); rmSync(dir, { recursive: true, force: true });
});
async function api(path, body, session) {
  const response = await fetch(`${base}${path}`, { method: 'POST', headers: {
    'Content-Type': 'application/json', ...(session ? { 'X-Sprite-Session': session } : {}),
  }, body: JSON.stringify(body) });
  return response.json();
}
const outlinePoints = () => state.project.cells.getCell('0,0').shapes.listByZ().filter(s => s.params.outline === 'ink');

it('outlines through the batch contract on a chroma project, persists, undoes and survives save and open', async () => {
  await api('/api/session/new', { name: 'Outline study', size: 8, rows: 1, cols: 1, dest: dir });
  state.project.background = { mode: 'chroma', color: '#00ff00' };
  await api('/api/draw', { cell: '0,0', type: 'rect', x: 3, y: 3, w: 2, h: 2, filled: true, color: '#595652', shape_name: 'body' });
  const cmd = { command: 'outline', cell: '0,0', color: '#222034', prefix: 'ink', exclude: ['#fbf236'] };
  const mapped = mapCommandToApi(cmd);
  expect(mapped).toMatchObject({ method: 'POST', path: '/api/cell/outline' });
  expect((await api(mapped.path, mapped.body, 'stale-session')).ok).toBe(false);
  const result = await api(mapped.path, mapped.body, state.sessionId);
  expect(result).toMatchObject({ ok: true, data: { prefix: 'ink', added: 8, pixels: 8 } });
  const saved = JSON.parse(state.db.getSession(state.sessionId).draft_json);
  expect(saved.cells['0,0'].shapes.filter(s => s.params.outline === 'ink')).toHaveLength(8);

  expect((await api(mapped.path, mapped.body, state.sessionId)).data.changed).toBe(0);
  await api('/api/cell/undo', { cell: '0,0' });
  expect(outlinePoints()).toHaveLength(0);
  await api('/api/cell/redo', { cell: '0,0' });
  expect(outlinePoints()).toHaveLength(8);

  const file = (await api('/api/session/save', {})).data.path ?? join(dir, 'Outline study', 'Outline study.json');
  expect((await api('/api/session/open', { path: file })).ok).toBe(true);
  expect(outlinePoints().map(s => s.name)).toContain('ink:3,2');
  expect((await api('/api/cell/outline', { cell: '0,0', prefix: 'ink', remove: true })).data.removed).toBe(8);
});
