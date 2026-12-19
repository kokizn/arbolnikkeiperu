import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from './lib/supabase';
import type { Persona, PersonaInput } from './lib/types';
import { buildTree, findPath } from './lib/tree';
import TreeCanvas, { collectNodes } from './components/TreeNode';
import PersonaForm, { type FormState } from './components/PersonaForm';
import { parseExcel, applyImport, personKey } from './lib/importExcel';
import type { ImportResult } from './lib/importExcel';
import { exportExcel, exportPDF } from './lib/exportFiles';

export default function App() {
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [formAbierto, setFormAbierto] = useState(false);
  const [formInicial, setFormInicial] = useState<FormState | null>(null);
  const [busqueda, setBusqueda] = useState('');
  const [resaltadas, setResaltadas] = useState<Set<string>>(new Set());
  const [importando, setImportando] = useState(false);

  const mostrarAviso = useCallback((msg: string) => {
    setAviso(msg);
    window.setTimeout(() => setAviso(null), 6000);
  }, []);

  const cargar = useCallback(async () => {
    setCargando(true);
    const { data, error } = await supabase.from('personas').select('*').order('created_at', { ascending: true });
    if (error) {
      setErrorMsg(`No se pudieron cargar los registros: ${error.message}`);
    } else {
      setPersonas(data ?? []);
      setErrorMsg(null);
    }
    setCargando(false);
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const byId = useMemo(() => new Map(personas.map(p => [p.id, p])), [personas]);

  const layout = useMemo(() => buildTree(personas, expanded), [personas, expanded]);

  const toggleNode = useCallback((key: string) => {
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const abrirNueva = () => {
    setFormInicial(null);
    setFormAbierto(true);
  };

  const abrirEditar = (p: Persona) => {
    setFormInicial({ ...p });
    setFormAbierto(true);
  };

  const guardarPersona = async (data: FormState) => {
    const payload: PersonaInput = {
      apellido: data.apellido,
      nombres: data.nombres,
      familia: data.familia || null,
      fecha_nacimiento: data.fecha_nacimiento || null,
      fecha_fallecimiento: data.fecha_fallecimiento || null,
      generacion: data.generacion === null || data.generacion === undefined || (data.generacion as unknown as string) === '' ? null : Number(data.generacion),
      edad_aproximada: data.edad_aproximada || null,
      estado: data.estado,
      padre_id: data.padre_id || null,
      madre_id: data.madre_id || null,
      conyuge_id: data.conyuge_id || null,
      observaciones: data.observaciones || null,
    };
    if (data.id) {
      const { error } = await supabase.from('personas').update(payload).eq('id', data.id);
      if (error) throw new Error(`No se pudo guardar: ${error.message}`);
      mostrarAviso('Cambios guardados.');
    } else {
      const { error } = await supabase.from('personas').insert(payload);
      if (error) throw new Error(`No se pudo registrar: ${error.message}`);
      mostrarAviso('Persona registrada.');
    }
    setFormAbierto(false);
    await cargar();
  };

  const eliminarPersona = async (id: string) => {
    const { error } = await supabase.from('personas').delete().eq('id', id);
    if (error) throw new Error(`No se pudo eliminar: ${error.message}`);
    setFormAbierto(false);
    mostrarAviso('Registro eliminado. Las referencias a esta persona se actualizaron automáticamente.');
    await cargar();
  };

  const buscar = () => {
    const q = busqueda.trim().toLowerCase();
    if (!q) {
      setResaltadas(new Set());
      return;
    }
    const matches = personas.filter(
      p =>
        p.apellido.toLowerCase().includes(q) ||
        `${p.nombres} ${p.apellido}`.toLowerCase().includes(q) ||
        `${p.apellido} ${p.nombres}`.toLowerCase().includes(q)
    );
    if (matches.length === 0) {
      setResaltadas(new Set());
      mostrarAviso('No se encontraron coincidencias.');
      return;
    }
    const ids = new Set(matches.map(m => m.id));
    setResaltadas(ids);
    const allAncestors = new Set<string>();
    for (const m of matches) {
      const path = findPath(layout.roots, m.id);
      if (path) path.forEach(k => allAncestors.add(k));
    }
    setExpanded(prev => {
      const next = new Set(prev);
      allAncestors.forEach(k => next.add(k));
      return next;
    });
    mostrarAviso(`${matches.length} coincidencia(s) resaltada(s) en el árbol.`);
  };

  const onImportFile = async (file: File) => {
    setImportando(true);
    try {
      const parsed = await parseExcel(file, personas);
      const parsedRows = (parsed as ImportResult & { _parsed?: Parameters<typeof applyImport>[0] })._parsed ?? [];
      let inserted: Persona[] = [];
      if (parsedRows.length > 0) {
        const rows = parsedRows.map(r => r.persona);
        const { data, error } = await supabase.from('personas').insert(rows).select();
        if (error) throw new Error(`Error al importar: ${error.message}`);
        inserted = data ?? [];
      }
      const rel = await applyImport(parsedRows, personas, inserted);
      if (rel.updates.length > 0) {
        for (const u of rel.updates) {
          const { error } = await supabase
            .from('personas')
            .update({ padre_id: u.padre_id, madre_id: u.madre_id, conyuge_id: u.conyuge_id })
            .eq('id', u.id);
          if (error) throw new Error(`Error al relacionar: ${error.message}`);
        }
      }
      await cargar();
      const partes = [
        `${rel.nuevos} persona(s) importada(s)`,
        rel.duplicados > 0 ? `${rel.duplicados} duplicado(s) omitido(s)` : null,
        rel.updates.length > 0 ? `${rel.updates.length} relación(es) establecida(s)` : null,
        rel.errores.length > 0 ? `${rel.errores.length} fila(s) con problemas` : null,
      ].filter(Boolean);
      mostrarAviso(`Importación completada: ${partes.join(', ')}.`);
      if (rel.errores.length > 0) console.warn('Errores de importación:', rel.errores);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Error desconocido al importar.');
    } finally {
      setImportando(false);
    }
  };

  const nodes = useMemo(() => collectNodes(layout.roots), [layout]);
  const genLabels = useMemo(() => {
    const levels = new Map<number, string>();
    for (const n of nodes) levels.set(n.gen, `Generación ${n.gen + 1}`);
    return levels;
  }, [nodes]);

  useEffect(() => {
    if (busqueda.trim() === '') setResaltadas(new Set());
  }, [busqueda]);

  const totalUniones = useMemo(
    () => personas.filter(p => p.conyuge_id && byId.has(p.conyuge_id) && p.id < p.conyuge_id).length,
    [personas, byId]
  );

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <div>
            <h1 className="brand-title">NIKKEI ROOTS OF PERU</h1>
            <p className="brand-sub">Árbol Genealógico</p>
          </div>
        </div>
        <div className="toolbar">
          <div className="search-box">
            <input
              value={busqueda}
              onChange={e => setBusqueda(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && buscar()}
              placeholder="Buscar por apellido…"
            />
            <button type="button" className="btn btn-primary" onClick={buscar}>
              Buscar
            </button>
            {busqueda && (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setBusqueda('');
                  setResaltadas(new Set());
                }}
              >
                Limpiar
              </button>
            )}
          </div>
          <label className="btn btn-outline import-label">
            {importando ? 'Importando…' : 'IMPORTAR EXCEL'}
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              style={{ display: 'none' }}
              disabled={importando}
              onChange={e => {
                const f = e.target.files?.[0];
                if (f) onImportFile(f);
                e.target.value = '';
              }}
            />
          </label>
          <button type="button" className="btn btn-outline" onClick={() => exportPDF(layout, byId)}>
            DESCARGAR PDF
          </button>
          <button type="button" className="btn btn-outline" onClick={() => exportExcel(personas)}>
            DESCARGAR EXCEL
          </button>
          <button type="button" className="btn btn-primary" onClick={abrirNueva}>
            + NUEVA PERSONA
          </button>
        </div>
      </header>

      {errorMsg && (
        <div className="banner banner-error" role="alert">
          {errorMsg}
          <button type="button" onClick={() => setErrorMsg(null)}>×</button>
        </div>
      )}
      {aviso && <div className="banner banner-ok">{aviso}</div>}

      <section className="stats">
        <span>{personas.length} personas</span>
        <span>·</span>
        <span>{totalUniones} uniones</span>
        <span>·</span>
        <span>{genLabels.size} generaciones</span>
        <span className="stat-author">Autor: Jorge Zamami Nakasone</span>
      </section>

      <main className="tree-wrap">
        {cargando ? (
          <p className="empty-msg">Cargando árbol…</p>
        ) : personas.length === 0 ? (
          <div className="empty-state">
            <h2>El árbol está vacío</h2>
            <p>Registra la primera persona o importa tu archivo de Excel para comenzar.</p>
            <button type="button" className="btn btn-primary" onClick={abrirNueva}>
              + NUEVA PERSONA
            </button>
          </div>
        ) : (
          <div className="tree-scroll">
            <div className="tree-canvas" style={{ width: layout.width, height: layout.height }}>
              {layout.roots.length > 0 && (
                <svg width={layout.width} height={layout.height} className="tree-svg">
                  <TreeCanvas
                    layout={layout}
                    personas={byId}
                    expanded={expanded}
                    resaltadas={resaltadas}
                    onToggle={toggleNode}
                    onSelect={abrirEditar}
                  />
                </svg>
              )}
            </div>
          </div>
        )}
      </main>

      <footer className="footer">
        <span>NIKKEI ROOTS OF PERU — Árbol Genealógico · Jorge Zamami Nakasone</span>
      </footer>

      <PersonaForm
        abierto={formAbierto}
        inicial={formInicial}
        personas={personas}
        onCerrar={() => setFormAbierto(false)}
        onGuardar={guardarPersona}
        onEliminar={eliminarPersona}
      />
    </div>
  );
}

export { personKey };
