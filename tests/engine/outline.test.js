import { describe, it, expect } from 'vitest';
import { Cell } from '../../server/engine/cell.js';
import { Palette } from '../../server/engine/palette.js';
import { CanvasRenderer } from '../../server/engine/canvas-renderer.js';
import { outlineCell } from '../../server/engine/outline.js';

const palette = new Palette([{ name: 'ink', color: '#222034' }, { name: 'body', color: '#595652' }, { name: 'eye', color: '#fbf236' }]);
const INK = '#222034';
const outline = (cell, opts = {}) => outlineCell(cell, palette, { color: 'ink', ...opts });
const owned = (cell, prefix = 'outline') => cell.shapes.listByZ().filter(s => s.params.outline === prefix);

/** Render a cell to rows of characters: . transparent, # ink, o anything else. */
function rows(cell) {
  const rgba = new CanvasRenderer(palette).renderCellRaw(cell);
  const out = [];
  for (let y = 0; y < cell.height; y++) {
    let row = '';
    for (let x = 0; x < cell.width; x++) {
      const i = (y * cell.width + x) * 4;
      const hex = '#' + [...rgba.slice(i, i + 3)].map(n => n.toString(16).padStart(2, '0')).join('');
      row += rgba[i + 3] === 0 ? '.' : hex === INK ? '#' : 'o';
    }
    out.push(row);
  }
  return out;
}

function square() {
  const cell = new Cell({ w: 6, h: 5 });
  cell.draw('rect', { x: 2, y: 1, w: 2, h: 2, filled: true }, 'body', 'body');
  return cell;
}

describe('outline', () => {
  it('outlines outside the silhouette with 4-neighbours as one reversible edit', () => {
    const cell = square(), before = cell.toJSON();
    const result = outline(cell);
    expect(result).toMatchObject({ prefix: 'outline', added: 8, removed: 0, pixels: 8 });
    expect(rows(cell)).toEqual(['..##..', '.#oo#.', '.#oo#.', '..##..', '......']);
    expect(owned(cell).map(s => s.name)).toContain('outline:2,0');
    const after = cell.toJSON();
    cell.undo(); expect(cell.toJSON()).toEqual(before);
    cell.redo(); expect(cell.toJSON()).toEqual(after);
  });

  it('adds diagonal corners with the square matrix', () => {
    const cell = square();
    outline(cell, { matrix: 'square' });
    expect(rows(cell)).toEqual(['.####.', '.#oo#.', '.#oo#.', '.####.', '......']);
  });

  it('recolors the silhouette edge inside, treating the cell border as empty', () => {
    const cell = new Cell({ w: 4, h: 4 });
    cell.draw('rect', { x: 0, y: 0, w: 4, h: 3, filled: true }, 'body', 'body');
    outline(cell, { place: 'inside' });
    expect(rows(cell)).toEqual(['####', '#oo#', '####', '....']);
  });

  it('leaves excluded or non-included colors out of the silhouette', () => {
    const make = () => {
      const cell = new Cell({ w: 5, h: 3 });
      cell.draw('rect', { x: 1, y: 1, w: 2, h: 1, filled: true }, 'body', 'body');
      cell.draw('point', { x: 3, y: 1 }, 'eye', 'eye');
      return cell;
    };
    const expected = ['.##..', '#ooo.', '.##..'];
    const excluded = make(); outline(excluded, { exclude: ['eye'] });
    expect(rows(excluded)).toEqual(expected);
    const included = make(); outline(included, { include: '#595652' });
    expect(rows(included)).toEqual(expected);
    const all = make(); outline(all);
    expect(rows(all)).toEqual(['.###.', '#ooo#', '.###.']);
    const inside = make(); outline(inside, { place: 'inside', exclude: 'eye' });
    expect(rows(inside)).toEqual(['.....', '.##o.', '.....']);
  });

  it('is idempotent: a second run changes nothing and adds no undo entry', () => {
    const cell = square();
    outline(cell);
    const json = cell.toJSON(), history = cell._undoStack.length;
    expect(outline(cell)).toMatchObject({ changed: 0, added: 0, removed: 0, pixels: 8 });
    expect(cell.toJSON()).toEqual(json);
    expect(cell._undoStack.length).toBe(history);
    expect(outline(cell, { place: 'inside' }).changed).toBeGreaterThan(0);
    expect(rows(cell)).toEqual(['......', '..##..', '..##..', '......', '......']);
  });

  it('recomputes after an edit, keeping unchanged pixel IDs and removing stale ones', () => {
    const cell = square();
    outline(cell);
    const top = cell.shapes.getByName('outline:2,0').id, kept = cell.shapes.getByName('outline:1,2').id;
    cell.moveShape('body', 0, 1);
    const result = outline(cell);
    expect(result).toMatchObject({ added: 6, removed: 6, pixels: 8 });
    expect(rows(cell)).toEqual(['......', '..##..', '.#oo#.', '.#oo#.', '..##..']);
    expect(cell.shapes.getByName('outline:2,1')).toBeTruthy();
    expect(cell.shapes.getByName('outline:1,2').id).toBe(kept);
    expect(cell.shapes.getByName('outline:2,0')).toBeNull();
    expect(owned(cell).some(s => s.id === top)).toBe(false);
    cell.undo();
    expect(rows(cell)).toEqual(['..##..', '.#..#.', '.#oo#.', '..##..', '......']);
  });

  it('recovers after a mirror moves owned points away from their names', () => {
    const cell = new Cell({ w: 6, h: 3 });
    cell.draw('rect', { x: 0, y: 1, w: 2, h: 1, filled: true }, 'body', 'body');
    outline(cell);
    for (const s of cell.shapes.listByZ()) cell.flipShape(s.id, 'horizontal', { about: 'cell' });
    expect(() => outline(cell)).not.toThrow();
    expect(rows(cell)).toEqual(['....##', '...#oo', '....##']);
    for (const s of owned(cell)) expect(s.name).toBe(`outline:${s.params.x},${s.params.y}`);
  });

  it('puts the outline back on top of shapes drawn after it', () => {
    const cell = square();
    outline(cell);
    cell.draw('rect', { x: 1, y: 1, w: 1, h: 2, filled: true }, 'eye', 'cover');
    expect(outline(cell).changed).toBeGreaterThan(0);
    const z = s => s.zIndex;
    expect(Math.min(...owned(cell).map(z))).toBeGreaterThan(cell.shapes.getByName('cover').zIndex);
  });

  it('rejects a name owned by another shape before editing', () => {
    const cell = square();
    cell.draw('point', { x: 0, y: 0 }, 'eye', 'outline:2,0');
    const before = cell.toJSON();
    expect(() => outline(cell)).toThrow(/not owned by this outline/);
    expect(cell.toJSON()).toEqual(before);
  });

  it('keeps separate prefixes independent and removes one in one undo entry', () => {
    const cell = square();
    outline(cell, { prefix: 'rim', place: 'inside', color: 'eye' });
    outline(cell);
    expect(owned(cell, 'rim')).toHaveLength(4);
    expect(owned(cell)).toHaveLength(8);
    const json = cell.toJSON();
    expect(outline(cell, { prefix: 'rim', remove: true })).toMatchObject({ removed: 4 });
    expect(owned(cell, 'rim')).toHaveLength(0);
    expect(owned(cell)).toHaveLength(8);
    cell.undo(); expect(cell.toJSON()).toEqual(json);
  });

  it('ignores a tracing reference and validates options', () => {
    const cell = square();
    cell.reference = { path: 'absent-reference.png', opacity: 1 };
    expect(outline(cell).pixels).toBe(8);
    expect(() => outlineCell(cell, palette, {})).toThrow(/requires a color/);
    expect(() => outline(cell, { place: 'around' })).toThrow(/outside or inside/);
    expect(() => outline(cell, { matrix: 'hex' })).toThrow(/circle or square/);
    expect(() => outline(cell, { prefix: 'bad prefix' })).toThrow(/prefix/);
    expect(() => outline(cell, { exclude: ['#12345'] })).toThrow(/exclude/);
  });
});
