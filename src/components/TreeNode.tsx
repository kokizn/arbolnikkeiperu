import { memo } from 'react';
import PersonCard from './PersonCard';
import { CARD_H, CARD_W, PARTNER_GAP, nodeRects, partnerSpanOf, pairKey as _pk } from '../lib/tree';
import type { LayoutNode } from '../lib/tree';
import type { Persona } from '../lib/types';

interface Props {
  node: LayoutNode;
  personas: Map<string, Persona>;
  expanded: Set<string>;
  resaltadas: Set<string>;
  onToggle: (key: string) => void;
  onSelect: (p: Persona) => void;
}

const TreeNode = memo(function TreeNode({
  node,
  personas,
  expanded,
  resaltadas,
  onToggle,
  onSelect,
}: Props) {
  const rects = nodeRects(node);
  const unionMidX = rects.spouse ? rects.primary.x + CARD_W + PARTNER_GAP / 2 : rects.primary.x + CARD_W / 2;
  const isOpen = expanded.has(node.key);
  const hasKids = node.childIds.length > 0;
  const g = personas.get(node.personId);
  const s = node.spouseId ? personas.get(node.spouseId) : null;

  return (
    <g>
      {rects.spouse && (
        <>
          <line
            x1={rects.primary.x + CARD_W}
            y1={rects.midY}
            x2={rects.spouse.x}
            y2={rects.midY}
            className="edge-union"
          />
          <text x={rects.primary.x + CARD_W + PARTNER_GAP / 2} y={rects.midY - 7} textAnchor="middle" className="edge-label">
            UNIÓN
          </text>
        </>
      )}
      {g && (
        <foreignObject x={rects.primary.x} y={rects.primary.y} width={CARD_W} height={CARD_H}>
          <PersonCard persona={g} resaltada={resaltadas.has(g.id)} onClick={onSelect} />
        </foreignObject>
      )}
      {s && rects.spouse && (
        <foreignObject x={rects.spouse.x} y={rects.spouse.y} width={CARD_W} height={CARD_H}>
          <PersonCard persona={s} esConyuge resaltada={resaltadas.has(s.id)} onClick={onSelect} />
        </foreignObject>
      )}
      {hasKids && (
        <g className="bus-group" onClick={() => onToggle(node.key)} style={{ cursor: 'pointer' }}>
          <line x1={unionMidX} y1={rects.midY} x2={unionMidX} y2={rects.midY + 18} className="edge-bus" />
          <rect
            x={unionMidX - 42}
            y={rects.midY + 18}
            width={84}
            height={24}
            rx={12}
            className={`btn-hijos${isOpen ? ' abierto' : ''}`}
          />
          <text x={unionMidX} y={rects.midY + 34} textAnchor="middle" className="btn-hijos-text">
            {isOpen ? 'OCULTAR HIJOS' : 'VER HIJOS'}
          </text>
        </g>
      )}
      {isOpen &&
        node.childNodes.map((c: LayoutNode) => {
          const cr = nodeRects(c);
          const childCenterX = cr.primary.x + CARD_W / 2 + (c.spouseId ? -(CARD_W + PARTNER_GAP) / 2 : 0);
          return (
            <path
              key={`link-${c.key}`}
              d={`M ${unionMidX} ${rects.midY + 18} V ${cr.top - 20} H ${childCenterX} V ${cr.top}`}
              fill="none"
              className="edge-link"
            />
          );
        })}
      {isOpen &&
        node.childNodes.map((c: LayoutNode) => (
          <TreeNode
            key={c.key}
            node={c}
            personas={personas}
            expanded={expanded}
            resaltadas={resaltadas}
            onToggle={onToggle}
            onSelect={onSelect}
          />
        ))}
    </g>
  );
});

export default function TreeCanvas({ layout, personas, expanded, resaltadas, onToggle, onSelect }: { layout: { roots: LayoutNode[] }; personas: Map<string, Persona>; expanded: Set<string>; resaltadas: Set<string>; onToggle: (key: string) => void; onSelect: (p: Persona) => void }) {
  return <>{layout.roots.map(r => <TreeNode key={r.key} node={r} personas={personas} expanded={expanded} resaltadas={resaltadas} onToggle={onToggle} onSelect={onSelect} />)}</>;
}

export function collectNodes(nodes: LayoutNode[], out: LayoutNode[] = []): LayoutNode[] {
  for (const n of nodes) {
    out.push(n);
    collectNodes(n.childNodes, out);
  }
  return out;
}
