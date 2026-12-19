import type { Persona } from './types';

export const CARD_W = 168;
export const CARD_H = 74;
export const GEN_GAP = 190;
export const SIB_GAP = 26;
export const PARTNER_GAP = 48;
export const TOP_MARGIN = 40;
export const LEFT_MARGIN = 40;
export const BUS_DROP = 52;

export interface LayoutNode {
  key: string;
  personId: string;
  spouseId: string | null;
  gen: number;
  x: number;
  y: number;
  width: number;
  childNodes: LayoutNode[];
  childIds: string[];
}

export interface TreeLayout {
  roots: LayoutNode[];
  genMin: number;
  genCount: number;
  width: number;
  height: number;
}

export function pairKey(a: string, b: string): string {
  return [a, b].sort().join('~');
}

export function partnerSpanOf(n: { spouseId: string | null }): number {
  return n.spouseId ? CARD_W * 2 + PARTNER_GAP : CARD_W;
}

export function computeGenerations(personas: Persona[]): Map<string, number> {
  const gen = new Map<string, number>();
  const byId = new Map(personas.map(p => [p.id, p]));
  const childrenOf = new Map<string, string[]>();
  for (const p of personas) {
    for (const par of [p.padre_id, p.madre_id]) {
      if (par && byId.has(par)) {
        const arr = childrenOf.get(par) ?? [];
        arr.push(p.id);
        childrenOf.set(par, arr);
      }
    }
    if (p.generacion !== null && p.generacion !== undefined) gen.set(p.id, p.generacion);
    else if ((p.padre_id === null || !byId.has(p.padre_id)) && (p.madre_id === null || !byId.has(p.madre_id))) {
      gen.set(p.id, 0);
    }
  }

  let changed = true;
  let guard = 0;
  while (changed && guard < 300) {
    changed = false;
    guard++;
    for (const p of personas) {
      const g = gen.get(p.id);
      if (g === undefined) {
        const pg: number[] = [];
        for (const par of [p.padre_id, p.madre_id]) {
          if (par) {
            const v = gen.get(par);
            if (v !== undefined) pg.push(v);
          }
        }
        if (pg.length > 0) {
          gen.set(p.id, Math.max(...pg) + 1);
          changed = true;
          continue;
        }
        if (p.conyuge_id && byId.has(p.conyuge_id)) {
          const v = gen.get(p.conyuge_id);
          if (v !== undefined) {
            gen.set(p.id, v);
            changed = true;
          }
        }
      } else {
        for (const cid of childrenOf.get(p.id) ?? []) {
          if (!gen.has(cid)) {
            gen.set(cid, g + 1);
            changed = true;
          }
        }
        if (p.conyuge_id && byId.has(p.conyuge_id) && !gen.has(p.conyuge_id)) {
          gen.set(p.conyuge_id, g);
          changed = true;
        }
      }
    }
  }
  for (const p of personas) if (!gen.has(p.id)) gen.set(p.id, 0);
  return gen;
}

export function buildTree(personas: Persona[], expanded: Set<string> | null): TreeLayout {
  const byId = new Map(personas.map(p => [p.id, p]));
  const gen = computeGenerations(personas);

  const unions = new Map<string, { a: string; b: string | null }>();
  for (const p of personas) {
    if (p.conyuge_id && byId.has(p.conyuge_id)) {
      const key = pairKey(p.id, p.conyuge_id);
      if (!unions.has(key)) unions.set(key, { a: p.id, b: p.conyuge_id });
    } else {
      const key = `solo~${p.id}`;
      if (!unions.has(key)) unions.set(key, { a: p.id, b: null });
    }
  }

  const unionChildren = new Map<string, string[]>();
  const childUnion = new Map<string, string>();
  for (const c of personas) {
    const pa = c.padre_id && byId.has(c.padre_id) ? c.padre_id : null;
    const ma = c.madre_id && byId.has(c.madre_id) ? c.madre_id : null;
    let key: string | undefined;
    if (pa && ma) {
      const pk = pairKey(pa, ma);
      if (unions.has(pk)) key = pk;
      else if (unions.has(`solo~${pa}`)) key = `solo~${pa}`;
      else if (unions.has(`solo~${ma}`)) key = `solo~${ma}`;
    } else {
      const par = pa ?? ma;
      if (par) {
        const parP = byId.get(par);
        if (parP) {
          if (parP.conyuge_id && byId.has(parP.conyuge_id)) key = pairKey(par, parP.conyuge_id);
          else key = `solo~${par}`;
        }
      }
    }
    if (key && unions.has(key)) {
      const arr = unionChildren.get(key) ?? [];
      arr.push(c.id);
      unionChildren.set(key, arr);
      childUnion.set(c.id, key);
    }
  }

  function build(personId: string, spouseId: string | null, key: string, path: Set<string>): LayoutNode {
    const childIds = unionChildren.get(key) ?? [];
    const node: LayoutNode = {
      key,
      personId,
      spouseId,
      gen: gen.get(personId) ?? 0,
      x: 0,
      y: 0,
      width: 0,
      childNodes: [],
      childIds,
    };
    const isOpen = expanded === null || expanded.has(key);
    if (isOpen) {
      for (const cid of childIds) {
        const c = byId.get(cid);
        if (!c) continue;
        const ck = c.conyuge_id && byId.has(c.conyuge_id) ? pairKey(c.id, c.conyuge_id) : `solo~${c.id}`;
        if (path.has(ck)) continue;
        let sp: string | null = null;
        if (c.conyuge_id && byId.has(c.conyuge_id) && c.conyuge_id !== personId && c.conyuge_id !== spouseId) {
          sp = c.conyuge_id;
        }
        if (sp && path.has(`solo~${sp}`)) sp = null;
        const nextPath = new Set(path);
        nextPath.add(ck);
        if (sp) nextPath.add(`solo~${sp}`);
        node.childNodes.push(build(c.id, sp, ck, nextPath));
      }
    }
    return node;
  }

  const roots: LayoutNode[] = [];
  const rendered = new Set<string>();
  for (const p of personas) {
    if (childUnion.has(p.id)) continue;
    if (rendered.has(p.id)) continue;
    const sp = p.conyuge_id && byId.has(p.conyuge_id) ? p.conyuge_id : null;
    if (sp) {
      if (rendered.has(sp)) continue;
      if (childUnion.has(sp)) continue;
      rendered.add(sp);
    }
    rendered.add(p.id);
    const key = sp ? pairKey(p.id, sp) : `solo~${p.id}`;
    roots.push(build(p.id, sp, key, new Set()));
  }

  function measure(n: LayoutNode): number {
    const span = partnerSpanOf(n);
    const isOpen = expanded === null || expanded.has(n.key);
    if (!isOpen || n.childNodes.length === 0) {
      n.width = span;
      return span;
    }
    let total = 0;
    n.childNodes.forEach((c, i) => {
      total += measure(c) + (i > 0 ? SIB_GAP : 0);
    });
    n.width = Math.max(span, total);
    return n.width;
  }

  function place(n: LayoutNode, left: number) {
    const span = partnerSpanOf(n);
    const isOpen = expanded === null || expanded.has(n.key);
    if (!isOpen || n.childNodes.length === 0) {
      n.x = left + n.width / 2;
    } else {
      const total =
        n.childNodes.reduce((acc, c) => acc + c.width, 0) + SIB_GAP * (n.childNodes.length - 1);
      let cx = left + (n.width - total) / 2;
      n.childNodes.forEach(c => {
        place(c, cx);
        cx += c.width + SIB_GAP;
      });
      const first = n.childNodes[0];
      const last = n.childNodes[n.childNodes.length - 1];
      const mid = (first.x + last.x) / 2;
      n.x = Math.min(Math.max(mid, left + span / 2), left + n.width - span / 2);
    }
    n.y = TOP_MARGIN + n.gen * GEN_GAP;
  }

  let cursor = LEFT_MARGIN;
  let genMin = Number.POSITIVE_INFINITY;
  let genMax = Number.NEGATIVE_INFINITY;
  for (const r of roots) {
    measure(r);
    place(r, cursor);
    cursor += r.width + SIB_GAP * 2;
  }
  const walk = (ns: LayoutNode[], fn: (n: LayoutNode) => void) => {
    for (const n of ns) {
      fn(n);
      walk(n.childNodes, fn);
    }
  };
  walk(roots, n => {
    genMin = Math.min(genMin, n.gen);
    genMax = Math.max(genMax, n.gen);
  });
  if (!Number.isFinite(genMin)) genMin = 0;
  if (!Number.isFinite(genMax)) genMax = genMin;
  const shift = genMin * GEN_GAP;
  walk(roots, n => {
    n.y -= shift;
  });

  return {
    roots,
    genMin,
    genCount: genMax - genMin + 1,
    width: Math.max(cursor - SIB_GAP * 2 + LEFT_MARGIN, 800),
    height: TOP_MARGIN * 2 + Math.max(genMax - genMin, 0) * GEN_GAP + CARD_H + 120,
  };
}

export function findPath(nodes: LayoutNode[], targetId: string, trail: string[] = []): string[] | null {
  for (const n of nodes) {
    if (n.personId === targetId || n.spouseId === targetId) return [...trail, n.key];
    const sub = findPath(n.childNodes, targetId, [...trail, n.key]);
    if (sub) return sub;
  }
  return null;
}

export interface NodeRects {
  top: number;
  primary: { x: number; y: number };
  spouse: { x: number; y: number } | null;
  unionMidX: number;
  midY: number;
}

export function nodeRects(n: LayoutNode): NodeRects {
  const span = partnerSpanOf(n);
  const left = n.x - span / 2;
  return {
    top: n.y,
    primary: { x: left, y: n.y },
    spouse: n.spouseId ? { x: left + CARD_W + PARTNER_GAP, y: n.y } : null,
    unionMidX: n.x,
    midY: n.y + CARD_H / 2,
  };
}
