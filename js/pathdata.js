// The 48-stone teaching path plus a procedural generator for "endless" levels.
import { BY_KIND, farKinds, nearKinds, pick, shuffle, ANIMALS, byColor, bySize, flyers, swimmers, notFly, notSwim, ofKind } from './roster.js';

export const PATH = [
  { fam: 'show', kind: 'cat', contrast: 'far' },
  { fam: 'show', kind: 'dog', contrast: 'far' },
  { fam: 'show', kind: 'bird', contrast: 'far' },
  { fam: 'show', kind: 'elephant', contrast: 'far' },
  { fam: 'show', kind: 'mouse', contrast: 'far' },
  { fam: 'show', kind: 'fish', contrast: 'far' },
  { fam: 'show', kind: 'frog', contrast: 'far' },
  { fam: 'show', kind: 'pig', contrast: 'far' },

  { fam: 'show', kind: 'horse', contrast: 'mid' },
  { fam: 'show', kind: 'chick', contrast: 'mid' },
  { fam: 'show', kind: 'sheep', contrast: 'mid' },
  { fam: 'all', kind: 'cat', nIn: 2, nOut: 1 },
  { fam: 'all', kind: 'dog', nIn: 2, nOut: 1 },
  { fam: 'show', kind: 'fox', contrast: 'near' },

  { fam: 'color', color: 'ginger', kind: 'cat', mode: 'tap' },
  { fam: 'color', color: 'white', kind: 'cat', mode: 'tap' },
  { fam: 'color', color: 'black', kind: 'dog', mode: 'tap' },
  { fam: 'color', color: 'yellow', kind: 'chick', mode: 'tap' },
  { fam: 'color', color: 'red', kind: 'parrot', mode: 'tap' },
  { fam: 'color', colors: ['red', 'blue'], mode: 'put' },
  { fam: 'color', colors: ['yellow', 'green'], mode: 'put' },
  { fam: 'color', colors: ['red', 'yellow', 'blue'], mode: 'put' },

  { fam: 'size', ask: 'big', mode: 'tap' },
  { fam: 'size', ask: 'small', mode: 'tap' },
  { fam: 'size', mode: 'sort', n: 2 },
  { fam: 'size', mode: 'sort', n: 4 },
  { fam: 'size', ask: 'big', mode: 'tap', n: 3 },
  { fam: 'size', mode: 'sort', n: 4 },

  { fam: 'move', ask: 'fly', mode: 'tap' },
  { fam: 'move', ask: 'swim', mode: 'tap' },
  { fam: 'move', ask: 'no_fly', mode: 'tap' },
  { fam: 'move', ask: 'fly', mode: 'tap', n: 3 },
  { fam: 'move', ask: 'swim', mode: 'tap', n: 3 },
  { fam: 'move', ask: 'fly', mode: 'sort' },

  { fam: 'pet', kind: 'cat' },
  { fam: 'show', kind: 'monkey', contrast: 'mid' },
  { fam: 'pet', kind: 'dog' },
  { fam: 'all', kind: 'parrot', nIn: 2, nOut: 1 },
  { fam: 'pet', kind: 'cat', withOther: true },
  { fam: 'all', kind: 'fish', nIn: 2, nOut: 1 },

  { fam: 'color', colors: ['white', 'black'], mode: 'put' },
  { fam: 'show', kind: 'tiger', contrast: 'near' },
  { fam: 'size', mode: 'sort', n: 4 },
  { fam: 'move', ask: 'fly', mode: 'tap', n: 4 },
  { fam: 'color', color: 'ginger', kind: 'cat', mode: 'tap', contrast: 'near' },
  { fam: 'all', kind: 'cat', nIn: 3, nOut: 2 },
  { fam: 'pet', kind: 'dog', withOther: true },
  { fam: 'color', colors: ['red', 'green', 'blue'], mode: 'put' },
];

export const FAMILIES = ['show', 'all', 'color', 'size', 'move', 'pet'];

export const FAM_ICON = {
  show: 'cat_ginger', all: 'cat_white', color: 'parrot_red',
  size: 'elephant', move: 'sparrow', pet: 'cat_ginger',
};

function contrastKinds(kind, contrast) {
  if (contrast === 'near') return nearKinds(kind);
  if (contrast === 'mid') {
    const n = nearKinds(kind), f = farKinds(kind);
    return n.concat(f).filter((k, i, a) => a.indexOf(k) === i);
  }
  return farKinds(kind);
}

export function distractorKind(kind, contrast, avoid = []) {
  const pool = contrastKinds(kind, contrast || 'far').filter((k) => avoid.indexOf(k) < 0 && BY_KIND[k]);
  return pool.length ? pick(pool) : pick(Object.keys(BY_KIND).filter((k) => k !== kind));
}

export function pickUnique(kind, used) {
  const pool = ofKind(kind).filter((a) => used.indexOf(a.id) < 0);
  const a = pool.length ? pick(pool) : pick(ofKind(kind));
  used.push(a.id);
  return a.id;
}

export function procedural(index, famLevels, recent) {
  // Prefer a family the child is weaker at; cycle so it still feels like a path.
  const order = FAMILIES.slice().sort((a, b) => (famLevels[a] || 0) - (famLevels[b] || 0) || a.localeCompare(b));
  const fam = order[index % Math.min(3, order.length)] || pick(FAMILIES);
  const d = famLevels[fam] || 0;
  const recentSet = recent || [];
  if (fam === 'show') {
    const kinds = Object.keys(BY_KIND).filter((k) => recentSet.indexOf(k) < 0);
    const kind = pick(kinds.length ? kinds : Object.keys(BY_KIND));
    const contrast = d < 2 ? 'far' : d < 4 ? 'mid' : 'near';
    return { fam, kind, contrast, n: d < 2 ? 2 : d < 4 ? 3 : 4 };
  }
  if (fam === 'all') {
    const kinds = ['cat', 'dog', 'fish', 'parrot', 'bird'].filter((k) => recentSet.indexOf(k) < 0);
    return { fam, kind: pick(kinds.length ? kinds : ['cat']), nIn: d < 2 ? 2 : 3, nOut: d < 3 ? 1 : 2 };
  }
  if (fam === 'color') {
    if (d < 2) {
      const pairs = [['ginger', 'cat'], ['white', 'cat'], ['red', 'parrot'], ['blue', 'fish'], ['yellow', 'chick'], ['green', 'frog'], ['black', 'dog']];
      const p = pick(pairs);
      return { fam, color: p[0], kind: p[1], mode: 'tap', contrast: 'far' };
    }
    const sets = [['red', 'blue'], ['yellow', 'green'], ['white', 'black'], ['red', 'yellow', 'blue'], ['red', 'green', 'blue']];
    return { fam, colors: pick(sets), mode: 'put' };
  }
  if (fam === 'size') {
    if (d < 2) return { fam, ask: pick(['big', 'small']), mode: 'tap', n: 2 };
    return { fam, mode: 'sort', n: d < 4 ? 4 : 4 };
  }
  if (fam === 'move') {
    const ask = pick(['fly', 'swim', d > 2 ? 'no_fly' : 'fly']);
    if (d >= 3) return { fam, ask: ask === 'no_fly' ? 'fly' : ask, mode: 'sort' };
    return { fam, ask, mode: 'tap', n: d < 2 ? 2 : 3 };
  }
  return { fam: 'pet', kind: pick(['cat', 'dog']), withOther: d >= 2 };
}

export function levelSpec(index, famLevels, recent) {
  if (index < PATH.length) return PATH[index];
  return procedural(index, famLevels, recent);
}

// Helpers used by the path UI for a stone's preview picture.
export function previewId(spec) {
  if (spec.fam === 'color' && spec.colors) {
    const c = spec.colors[0];
    const hit = ANIMALS.find((a) => a.color === c);
    return hit ? hit.id : FAM_ICON.color;
  }
  if (spec.fam === 'color' && spec.color) {
    const hit = (spec.kind ? ofKind(spec.kind) : byColor(spec.color)).find((a) => !spec.kind || a.color === spec.color);
    return hit ? hit.id : FAM_ICON.color;
  }
  if (spec.kind && ofKind(spec.kind).length) return ofKind(spec.kind)[0].id;
  return FAM_ICON[spec.fam] || 'cat_ginger';
}

export { shuffle, pick, byColor, bySize, flyers, swimmers, notFly, notSwim };
