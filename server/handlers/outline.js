import { outlineCell } from '../engine/outline.js';
import { publishProject } from '../project-publication.js';

export function handleOutline(state, params) {
  if (!state.project) throw new Error('No project open');
  const result = outlineCell(state.project.cells.getCell(params.cell), state.project.palette, params);
  if (result.changed) publishProject(state, { cell: params.cell });
  return result;
}
