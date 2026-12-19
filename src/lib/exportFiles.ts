import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import type { Persona } from './types';
import { CARD_H, CARD_W, GEN_GAP, PARTNER_GAP, nodeRects, partnerSpanOf } from './tree';
import type { LayoutNode } from './tree';

export function exportExcel(personas: Persona[]): void {
  const data = personas.map(p => ({
    Apellido: p.apellido,
    Nombres: p.nombres,
    Familia: p.familia ?? '',
    'Fecha de nacimiento': p.fecha_nacimiento ?? '',
    'Fecha de fallecimiento': p.fecha_fallecimiento ?? '',
    Generación: p.generacion ?? '',
    'Edad aproximada': p.edad_aproximada ?? '',
    Estado: p.estado,
    Observaciones: p.observaciones ?? '',
  }));
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Personas');
  XLSX.writeFile(wb, 'arbol_nikkei_personas.xlsx');
}

interface FlatNode {
  node: LayoutNode;
  parent: FlatNode | null;
}

function flatten(roots: LayoutNode[]): FlatNode[] {
  const out: FlatNode[] = [];
  const walk = (n: LayoutNode, parent: FlatNode | null) => {
    const fn: FlatNode = { node: n, parent };
    out.push(fn);
    for (const c of n.childNodes) walk(c, fn);
  };
  for (const r of roots) walk(r, null);
  return out;
}

export function exportPDF(
  layout: { roots: LayoutNode[]; width: number; height: number },
  personas: Map<string, Persona>,
): void {
  const flat = flatten(layout.roots);
  if (flat.length === 0) {
    alert('No hay personas en el árbol para exportar.');
    return;
  }
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = 40;
  const usableW = pageW - margin * 2;
  const scale = Math.min(1, usableW / layout.width);
  const offsetYBase = margin;
  let page = 0;

  const unionMidOf = (node: LayoutNode): number => {
    const r = nodeRects(node);
    return r.spouse ? r.primary.x + CARD_W + PARTNER_GAP / 2 : r.primary.x + CARD_W / 2;
  };

  const drawOnPage = (nodes: FlatNode[]) => {
    if (page > 0) pdf.addPage();
    page++;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(14);
    pdf.text('NIKKEI ROOTS OF PERU — Árbol Genealógico', margin, 28);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    pdf.text(`Página ${page}`, pageW - margin, 28, { align: 'right' });

    const X = (x: number) => margin + x * scale;
    const Y = (y: number) => offsetYBase + y * scale;

    pdf.setLineWidth(1);
    for (const fn of nodes) {
      const node = fn.node;
      const r = nodeRects(node);
      const midY = r.midY;
      const stubY = midY + 18;
      node.childNodes.forEach(c => {
        const cr = nodeRects(c);
        const childCenterX = cr.primary.x + CARD_W / 2 + (c.spouseId ? -(CARD_W + PARTNER_GAP) / 2 : 0);
        pdf.line(X(unionMidOf(node)), Y(stubY), X(unionMidOf(node)), Y(cr.top - 20));
        pdf.line(X(unionMidOf(node)), Y(cr.top - 20), X(childCenterX), Y(cr.top - 20));
        pdf.line(X(childCenterX), Y(cr.top - 20), X(childCenterX), Y(cr.top));
      });
      if (r.spouse) {
        pdf.line(X(r.primary.x + CARD_W), Y(midY), X(r.spouse.x), Y(midY));
        pdf.setFontSize(7);
        pdf.text('UNIÓN', X(r.primary.x + CARD_W + PARTNER_GAP / 2), Y(midY - 6), { align: 'center' });
      }
    }
    for (const fn of nodes) {
      const node = fn.node;
      const drawCard = (x: number, y: number, p: Persona | undefined) => {
        if (!p) return;
        const X = margin + x * scale;
        const Y = offsetYBase + y * scale;
        pdf.setFillColor(232, 244, 233);
        pdf.setDrawColor(74, 124, 89);
        pdf.setLineWidth(1);
        pdf.rect(X, Y, CARD_W * scale, CARD_H * scale, 'FD');
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(9);
        pdf.text(p.apellido, X + CARD_W * scale / 2, Y + 24 * scale, { align: 'center', maxWidth: CARD_W * scale - 8 });
        pdf.setFont('helvetica', 'normal');
        pdf.text(p.nombres, X + CARD_W * scale / 2, Y + 42 * scale, { align: 'center', maxWidth: CARD_W * scale - 8 });
        if (p.estado === 'Fallecido') {
          pdf.setFontSize(7);
          pdf.text('†', X + CARD_W * scale - 10, Y + 12 * scale);
        }
      };
      const span = partnerSpanOf(node);
      const left = node.x - span / 2;
      drawCard(left, node.y, personas.get(node.personId));
      if (node.spouseId) drawCard(left + CARD_W + PARTNER_GAP, node.y, personas.get(node.spouseId));
    }
  };

  const byGen = new Map<number, FlatNode[]>();
  for (const fn of flat) {
    const g = fn.node.gen;
    const arr = byGen.get(g) ?? [];
    arr.push(fn);
    byGen.set(g, arr);
  }
  const gens = [...byGen.keys()].sort((a, b) => a - b);
  const genHeight = GEN_GAP * scale;
  const pagesNeeded = Math.max(1, Math.ceil(layout.height * scale / (pageH - margin * 2)));
  void genHeight;
  void pagesNeeded;

  let currentBand: FlatNode[] = [];
  let bandMaxY = 0;
  const pageHeightUnits = (pageH - margin * 2) / scale;
  for (const g of gens) {
    const genNodes = byGen.get(g)!;
    const genMaxY = Math.max(...genNodes.map(fn => fn.node.y + CARD_H + 70));
    if (currentBand.length > 0 && genMaxY - 0 > bandMaxY + pageHeightUnits) {
      drawOnPage(currentBand);
      currentBand = [];
      bandMaxY = 0;
    }
    currentBand.push(...genNodes);
    bandMaxY = Math.max(bandMaxY, genMaxY);
  }
  if (currentBand.length > 0) drawOnPage(currentBand);

  pdf.save('arbol_nikkei.pdf');
}
