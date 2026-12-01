import { Router } from 'express';
import { handleShiftCell, handleMirrorCell, handleCopyCell,
         handleClearCell, handleNameCell, handleListCells,
         handleCloneFanout, handleRotateCell, handleSetReference } from '../../handlers/cell.js';
import { handleUndo, handleRedo } from '../../handlers/history.js';
import { handleViewCell, handleViewSheet, handleViewStack } from '../../handlers/view.js';
import { saveDraft } from '../http.js';
import { assertOptionalProjectPins } from '../../project-view.js';
import { handleAsciiRead, handleAsciiPatch } from '../../handlers/ascii.js';
import { handleComposition, handleCompositionPlan } from '../../handlers/composition.js';
import { handleOutline } from '../../handlers/outline.js';
import { handleDuration, handleDurationRead } from '../../handlers/timing.js';
import { handleLayerList, handleLayerEdit } from '../../handlers/layers.js';
import { handleSurfaceRead, handleSurfaceWrite, handleLightingRead, handleLightingWrite, handleSurfacePreview } from '../../handlers/surface.js';

export function cellRoutes(state) {
  const r = Router();
  const wrap = (handler) => (req, res) => {
    try {
      const result = handler(state, req.body);
      saveDraft(state);
      res.json({ ok: true, data: result ?? 'ok' });
    } catch (e) { res.json({ ok: false, error: e.message }); }
  };
  r.post('/cell/copy',   wrap(handleCopyCell));
  r.post('/cell/clone-fanout', wrap(handleCloneFanout));
  r.post('/cell/clear',  wrap(handleClearCell));
  r.post('/cell/name',   wrap(handleNameCell));
  r.post('/cell/shift',  wrap(handleShiftCell));
  r.post('/cell/mirror', wrap(handleMirrorCell));
  r.post('/cell/rotate', wrap(handleRotateCell));
  r.post('/cell/reference', wrap(handleSetReference));
  r.post('/cell/duration', wrap(handleDuration));
  r.post('/cell/layer', wrap(handleLayerEdit));
  r.post('/cell/surface', wrap(handleSurfaceWrite));
  r.post('/cell/lighting', wrap(handleLightingWrite));
  for (const [path,handler] of [['surface',handleSurfaceRead],['lighting',handleLightingRead],['surface-preview',handleSurfacePreview]]) r.get(`/cell/${path}`, (req,res) => {
    try { res.json({ok:true,data:handler(state,req.query)}); }
    catch(error) { res.json({ok:false,error:error.message}); }
  });
  r.get('/cell/layers', (req,res) => {
    try {res.json({ok:true,data:handleLayerList(state,req.query)});}
    catch(error) {res.json({ok:false,error:error.message});}
  });
  r.get('/cell/duration', (req, res) => {
    try { res.json({ ok: true, data: handleDurationRead(state, req.query) }); }
    catch (error) { res.json({ ok: false, error: error.message }); }
  });
  r.post('/cell/ascii-read', (req, res) => {
    try { res.json({ ok: true, data: handleAsciiRead(state, req.body) }); }
    catch (error) { res.json({ ok: false, error: error.message }); }
  });
  r.post('/cell/ascii-patch', wrap(handleAsciiPatch));
  r.post('/cell/compose', wrap(handleComposition));
  r.post('/cell/outline', wrap(handleOutline));
  r.post('/cell/compose-plan', (req, res) => {
    try { res.json({ ok: true, data: handleCompositionPlan(state, req.body) }); }
    catch (error) { res.json({ ok: false, error: error.message }); }
  });
  r.get('/cell/reference-image', (req, res) => {
    try { assertOptionalProjectPins(state, req.query); }
    catch (error) { return res.status(error.status ?? 400).json({ ok: false, error: error.message }); }
    try {
      if (!state.project) return res.status(404).end();
      const cell = state.project.cells.getCell(String(req.query.cell));
      if (!cell.reference) return res.status(404).end();
      res.sendFile(cell.reference.path);
    } catch { res.status(404).end(); }
  });
  r.post('/cell/undo',   wrap(handleUndo));
  r.post('/cell/redo',   wrap(handleRedo));
  r.get('/cells',        (_req, res) => {
    try { res.json({ ok: true, data: handleListCells(state, {}) }); }
    catch (e) { res.json({ ok: false, error: e.message }); }
  });
  r.post('/cell/view',   (req, res) => {
    try {
      const result = handleViewCell(state, req.body, state.tmpDir);
      res.json({ ok: true, data: result });
    } catch (e) { res.json({ ok: false, error: e.message }); }
  });
  r.post('/view/stack',  (req, res) => {
    try {
      res.json({ ok: true, data: handleViewStack(state, req.body, state.tmpDir) });
    } catch (e) { res.json({ ok: false, error: e.message }); }
  });
  r.post('/view/sheet',  (req, res) => {
    try {
      const result = handleViewSheet(state, req.body, state.tmpDir);
      res.json({ ok: true, data: result });
    } catch (e) { res.json({ ok: false, error: e.message }); }
  });
  return r;
}
