import * as XLSX from 'xlsx';
import type { Persona, PersonaInput } from './types';

export interface ImportUpdate {
  id: string;
  padre_id: string | null;
  madre_id: string | null;
  conyuge_id: string | null;
}

export interface ImportResult {
  nuevos: number;
  duplicados: number;
  actualizadosRelaciones: number;
  errores: string[];
  updates: ImportUpdate[];
  _parsed?: ParsedRow[];
}

interface ParsedRow {
  persona: PersonaInput;
  key: string;
  padreRef: string | null;
  madreRef: string | null;
  conyugeRef: string | null;
}

function pick(row: Record<string, unknown>, keys: string[]): string | null {
  for (const k of keys) {
    const v = row[k];
    if (v !== undefined && v !== null && String(v).trim() !== '') return String(v).trim();
  }
  return null;
}

function normDate(v: string | null): string | null {
  if (!v) return null;
  const trimmed = v.trim();
  const iso = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (iso) {
    return `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`;
  }
  const dmy = trimmed.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})$/);
  if (dmy) {
    let y = dmy[3];
    if (y.length === 2) y = Number(y) > 30 ? `19${y}` : `20${y}`;
    return `${y}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }
  const asNum = Number(trimmed);
  if (!Number.isNaN(asNum) && asNum > 20000 && asNum < 60000) {
    const base = new Date(Date.UTC(1899, 11, 30));
    base.setUTCDate(base.getUTCDate() + Math.floor(asNum));
    return base.toISOString().slice(0, 10);
  }
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
  return null;
}

function deaccent(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zñ ]/g, '').trim();
}

export function personKey(p: { apellido: string; nombres: string }): string {
  return `${deaccent(p.apellido)}|${deaccent(p.nombres)}`;
}

export async function parseExcel(file: File, existing: Persona[]): Promise<ImportResult> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf);
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: null });

  const result: ImportResult = { nuevos: 0, duplicados: 0, actualizadosRelaciones: 0, errores: [], updates: [] };
  const parsed: ParsedRow[] = [];
  const seen = new Map(existing.map(p => [personKey(p), p]));

  rows.forEach((row, i) => {
    const apellido = pick(row, ['Apellido', 'Apellidos', 'apellido', 'apellidos', 'APELLIDO', 'APELLIDOS']);
    const nombres = pick(row, ['Nombre', 'Nombres', 'nombre', 'nombres', 'NOMBRE', 'NOMBRES']);
    if (!apellido || !nombres) {
      if (Object.values(row).some(v => v !== null && v !== '')) {
        result.errores.push(`Fila ${i + 2}: falta apellido o nombres; fila omitida.`);
      }
      return;
    }
    const estadoRaw = pick(row, ['Estado', 'estado', 'ESTADO']);
    const persona: PersonaInput = {
      apellido,
      nombres,
      familia: pick(row, ['Familia', 'familia', 'FAMILIA', 'Rama', 'rama']),
      fecha_nacimiento: normDate(pick(row, ['Fecha de nacimiento', 'Nacimiento', 'fecha_nacimiento', 'Fecha Nacimiento', 'F. Nacimiento'])),
      fecha_fallecimiento: normDate(pick(row, ['Fecha de fallecimiento', 'Fallecimiento', 'fecha_fallecimiento', 'Fecha Fallecimiento', 'F. Fallecimiento'])),
      generacion: (() => {
        const g = pick(row, ['Generación', 'Generacion', 'generacion', 'GEN']);
        if (!g) return null;
        const n = parseInt(g.replace(/[^\d]/g, ''), 10);
        return Number.isNaN(n) ? null : n;
      })(),
      edad_aproximada: pick(row, ['Edad aproximada', 'Edad', 'edad', 'edad_aproximada']),
      estado: estadoRaw && /fallec/i.test(estadoRaw) ? 'Fallecido' : 'Vivo',
      padre_id: null,
      madre_id: null,
      conyuge_id: null,
      observaciones: pick(row, ['Observaciones', 'observaciones', 'Observación', 'Nota', 'Notas']),
    };
    const key = personKey({ apellido, nombres });
    if (seen.has(key)) {
      result.duplicados++;
      return;
    }
    seen.set(key, { ...persona, id: `tmp-${i}` } as Persona);
    parsed.push({
      persona,
      key,
      padreRef: pick(row, ['Padre', 'padre', 'PADRE']),
      madreRef: pick(row, ['Madre', 'madre', 'MADRE']),
      conyugeRef: pick(row, ['Cónyuge', 'Conyuge', 'cónyuge', 'conyuge', 'CÓNYUGE', 'Esposa', 'Esposo', 'Unión', 'Union', 'union']),
    });
  });

  result._parsed = parsed;
  return result;
}

export async function applyImport(
  parsed: ParsedRow[],
  existing: Persona[],
  inserted: Persona[],
): Promise<ImportResult> {
  const result: ImportResult = { nuevos: inserted.length, duplicados: 0, actualizadosRelaciones: 0, errores: [], updates: [] };
  if (parsed.length === 0) return result;

  const all = [...existing, ...inserted];
  const byKey = new Map(all.map(p => [personKey(p), p]));

  const findByName = (ref: string | null): string | null => {
    if (!ref) return null;
    const target = deaccent(ref).replace(/\s+/g, ' ');
    for (const p of byKey.values()) {
      if (deaccent(`${p.nombres} ${p.apellido}`).replace(/\s+/g, ' ') === target) return p.id;
      if (deaccent(`${p.apellido} ${p.nombres}`).replace(/\s+/g, ' ') === target) return p.id;
    }
    for (const p of byKey.values()) {
      if (target.includes(deaccent(p.nombres).split(' ')[0]) && target.includes(deaccent(p.apellido).split(' ')[0])) return p.id;
    }
    return null;
  };

  for (const r of parsed) {
    const row = inserted.find(p => personKey(p) === r.key);
    if (!row) continue;
    const padreId = findByName(r.padreRef);
    const madreId = findByName(r.madreRef);
    const conyugeId = findByName(r.conyugeRef);
    result.updates.push({ id: row.id, padre_id: padreId, madre_id: madreId, conyuge_id: conyugeId });
    if (conyugeId) {
      const other = byKey.get(conyugeId);
      if (other && !other.conyuge_id && !result.updates.some(u => u.id === other.id)) {
        result.updates.push({ id: other.id, padre_id: other.padre_id, madre_id: other.madre_id, conyuge_id: row.id });
        result.actualizadosRelaciones++;
      }
    }
  }
  return result;
}

export type { ParsedRow };
