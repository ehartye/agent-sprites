import { CanvasRenderer } from './canvas-renderer.js';

const PLACES = ['outside', 'inside'];
const MATRICES = { circle: [[1, 0], [-1, 0], [0, 1], [0, -1]] };
MATRICES.square = [...MATRICES.circle, [1, 1], [1, -1], [-1, 1], [-1, -1]];
const LIMIT = 65536;

function colorSet(palette, refs, label) {
  if (refs == null) return null;
  const list = typeof refs === 'string' ? refs.split(/[\s,]+/).filter(Boolean) : refs;
  if (!Array.isArray(list) || !list.length) throw new Error(`${label} must be a nonempty list of colors`);
  return new Set(list.map(ref => {
    const color = typeof ref === 'string' ? palette.resolve(ref) : '';
    if (!/^#[\da-f]{6}$/i.test(color)) throw new Error(`Invalid opaque RGB color in ${label}: ${ref}`);
    return color.toLowerCase();
  }));
}

/** Validate options once, so a bad request fails before any render or edit. */
function outlineOptions(palette, options) {
  const prefix = options.prefix ?? 'outline';
  if (typeof prefix !== 'string' || !/^[\w-]{1,80}$/.test(prefix)) throw new Error('Outline prefix must contain 1–80 letters, digits, underscores or hyphens');
  const remove = options.remove === true || options.remove === 'true';
  if (remove) return { prefix, remove };
  const place = options.place ?? 'outside', matrix = options.matrix ?? 'circle';
  if (!PLACES.includes(place)) throw new Error('Outline place must be outside or inside');
  if (!Object.hasOwn(MATRICES, matrix)) throw new Error('Outline matrix must be circle or square');
  if (options.color == null) throw new Error('Outline requires a color');
  const color = typeof options.color === 'string' ? palette.resolve(options.color) : '';
  if (!/^#[\da-f]{6}$/i.test(color)) throw new Error(`Invalid opaque RGB outline color: ${options.color}`);
  const include = colorSet(palette, options.include, 'include'), exclude = colorSet(palette, options.exclude, 'exclude');
  return { prefix, remove, place, matrix, color: color.toLowerCase(), include, exclude };
}

const owns = (shape, prefix) => shape.type === 'point' && shape.params?.outline === prefix;
const pixelName = (prefix, x, y) => `${prefix}:${x},${y}`;

/** Render the cell's artwork without this outline, background or tracing reference. */
function renderWithout(cell, palette, owned) {
  const hidden = owned.filter(shape => shape.visible !== false);
  for (const shape of hidden) shape.visible = false;
  try {
    return new CanvasRenderer(palette).renderCellRaw(cell, { withReference: false, background: { mode: 'transparent' } });
  } finally {
    for (const shape of hidden) shape.visible = true;
  }
}

/** Return the row-major outline pixels for a transparent RGBA render. */
export function outlinePixels(rgba, width, height, { place = 'outside', matrix = 'circle', include = null, exclude = null } = {}) {
  const opaque = (x, y) => x >= 0 && y >= 0 && x < width && y < height && rgba[(y * width + x) * 4 + 3] > 0;
  const source = (x, y) => {
    if (!opaque(x, y)) return false;
    const offset = (y * width + x) * 4;
    const hex = '#' + [...rgba.slice(offset, offset + 3)].map(n => n.toString(16).padStart(2, '0')).join('');
    return (!include || include.has(hex)) && !exclude?.has(hex);
  };
  const steps = MATRICES[matrix], pixels = [];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const edge = place === 'outside'
      ? !opaque(x, y) && steps.some(([dx, dy]) => source(x + dx, y + dy))
      : source(x, y) && steps.some(([dx, dy]) => !opaque(x + dx, y + dy));
    if (edge) pixels.push([x, y]);
  }
  return pixels;
}

/**
 * Outline a cell's rendered silhouette with owned, named points in one undo
 * entry. Rerunning a prefix recomputes from the artwork without its previous
 * output, keeps unchanged pixels' shape IDs and removes obsolete ones.
 */
export function outlineCell(cell, palette, options = {}) {
  const opts = outlineOptions(palette, options);
  const shapes = cell.shapes.listByZ(), owned = shapes.filter(shape => owns(shape, opts.prefix));
  if (opts.remove) {
    if (owned.length) cell.transaction(() => { for (const shape of owned) cell.deleteShape(shape.id); });
    return { prefix: opts.prefix, changed: owned.length, added: 0, removed: owned.length, pixels: 0 };
  }
  const pixels = outlinePixels(renderWithout(cell, palette, owned), cell.width, cell.height, opts);
  if (pixels.length > LIMIT) throw new Error(`Outline would add ${pixels.length} pixels; the limit is ${LIMIT}`);

  const targets = new Map(pixels.map(([x, y]) => [pixelName(opts.prefix, x, y), { x, y }]));
  const kept = new Map(), obsolete = [];
  for (const shape of owned) {
    const target = targets.get(shape.name);
    if (target && shape.visible !== false && shape.params.x === target.x && shape.params.y === target.y && !kept.has(shape.name)) kept.set(shape.name, shape);
    else obsolete.push(shape);
  }
  for (const name of targets.keys()) {
    const existing = cell.shapes.getByName(name);
    if (existing && !owns(existing, opts.prefix)) throw new Error(`Shape "${name}" is not owned by this outline`);
  }

  const others = shapes.filter(shape => !owns(shape, opts.prefix));
  const topOther = others.reduce((z, shape) => Math.max(z, shape.zIndex), -Infinity);
  const unchanged = !obsolete.length && kept.size === targets.size
    && [...kept.values()].every(shape => shape.color.toLowerCase() === opts.color && shape.zIndex > topOther);
  if (unchanged) return { prefix: opts.prefix, changed: 0, added: 0, removed: 0, pixels: pixels.length };

  let added = 0;
  cell.transaction(() => {
    for (const shape of obsolete) cell.deleteShape(shape.id);
    cell._nextZ = cell.shapes.listByZ().reduce((z, shape) => Math.max(z, shape.zIndex + 1), cell._nextZ);
    for (const [name, { x, y }] of targets) {
      const shape = kept.get(name);
      if (!shape) { cell.draw('point', { x, y, outline: opts.prefix }, opts.color, name); added++; continue; }
      if (shape.color.toLowerCase() !== opts.color) cell.recolorShape(shape.id, opts.color);
      cell.setZ(shape.id, cell._nextZ++);
    }
  });
  return { prefix: opts.prefix, changed: added + obsolete.length + kept.size, added, removed: obsolete.length, pixels: pixels.length };
}
