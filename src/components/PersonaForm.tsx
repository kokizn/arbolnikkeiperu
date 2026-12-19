import { useEffect, useState } from 'react';
import type { Persona, PersonaInput } from '../lib/types';

export interface FormState extends PersonaInput {
  id?: string;
}

interface Props {
  abierto: boolean;
  inicial: FormState | null;
  personas: Persona[];
  onCerrar: () => void;
  onGuardar: (data: FormState) => Promise<void>;
  onEliminar: (id: string) => Promise<void>;
}

const emptyForm = (p: FormState | null): FormState =>
  p
    ? { ...p }
    : {
        apellido: '',
        nombres: '',
        familia: '',
        fecha_nacimiento: '',
        fecha_fallecimiento: '',
        generacion: null,
        edad_aproximada: '',
        estado: 'Vivo',
        padre_id: null,
        madre_id: null,
        conyuge_id: null,
        observaciones: '',
      };

export default function PersonaForm({ abierto, inicial, personas, onCerrar, onGuardar, onEliminar }: Props) {
  const [form, setForm] = useState<FormState>(() => emptyForm(inicial));
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (abierto) {
      setForm(emptyForm(inicial));
      setError(null);
    }
  }, [abierto, inicial]);

  if (!abierto) return null;

  const set = (field: keyof FormState, value: string) => {
    setForm(f => ({ ...f, [field]: value === '' ? null : value }));
  };

  const setRef = (field: 'padre_id' | 'madre_id' | 'conyuge_id', value: string) => {
    setForm(f => ({ ...f, [field]: value || null }));
  };

  const validar = (): string | null => {
    if (!form.apellido?.trim() || !form.nombres?.trim()) return 'Apellido y nombres son obligatorios.';
    if (form.conyuge_id === form.padre_id && form.conyuge_id) return 'El cónyuge no puede ser el mismo padre.';
    if (form.conyuge_id === form.madre_id && form.conyuge_id) return 'El cónyuge no puede ser la misma madre.';
    if (form.padre_id && form.padre_id === form.madre_id) return 'El padre y la madre no pueden ser la misma persona.';
    for (const [a, b] of [
      [form.padre_id, form.conyuge_id],
      [form.madre_id, form.conyuge_id],
    ] as const) {
      if (a && b) {
        const otro = personas.find(p => p.id === b);
        if (otro && ((otro.padre_id === a || otro.madre_id === a) || (otro.conyuge_id === a && false))) {
          return 'Relación imposible: esa persona es ascendiente o tiene una relación circular.';
        }
      }
    }
    if (form.conyuge_id) {
      const cony = personas.find(p => p.id === form.conyuge_id);
      if (cony && (cony.padre_id === form.id || cony.madre_id === form.id)) {
        return 'Relación imposible: esta persona es descendiente del cónyuge.';
      }
    }
    return null;
  };

  const guardar = async () => {
    const err = validar();
    if (err) {
      setError(err);
      return;
    }
    setGuardando(true);
    try {
      await onGuardar({
        ...form,
        apellido: form.apellido.trim(),
        nombres: form.nombres.trim(),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al guardar.');
    } finally {
      setGuardando(false);
    }
  };

  const opciones = personas.filter(p => p.id !== form.id);

  return (
    <div className="modal-overlay" onClick={onCerrar}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <h2>{inicial?.id ? 'Editar persona' : 'Nueva persona'}</h2>
        <div className="form-grid">
          <label>
            Apellido *
            <input value={form.apellido ?? ''} onChange={e => set('apellido', e.target.value)} placeholder="Ej. Yamamoto" />
          </label>
          <label>
            Nombres *
            <input value={form.nombres ?? ''} onChange={e => set('nombres', e.target.value)} placeholder="Ej. Carlos" />
          </label>
          <label>
            Familia
            <input value={form.familia ?? ''} onChange={e => set('familia', e.target.value)} placeholder="Rama o familia" />
          </label>
          <label>
            Generación
            <input
              type="number"
              value={form.generacion ?? ''}
              onChange={e => set('generacion', e.target.value)}
              placeholder="Ej. 1"
            />
          </label>
          <label>
            Fecha de nacimiento
            <input type="date" value={form.fecha_nacimiento ?? ''} onChange={e => set('fecha_nacimiento', e.target.value)} />
          </label>
          <label>
            Fecha de fallecimiento
            <input type="date" value={form.fecha_fallecimiento ?? ''} onChange={e => set('fecha_fallecimiento', e.target.value)} />
          </label>
          <label>
            Edad aproximada
            <input value={form.edad_aproximada ?? ''} onChange={e => set('edad_aproximada', e.target.value)} placeholder="Ej. ~70" />
          </label>
          <label>
            Estado
            <select value={form.estado} onChange={e => setForm(f => ({ ...f, estado: e.target.value }))}>
              <option value="Vivo">Vivo</option>
              <option value="Fallecido">Fallecido</option>
            </select>
          </label>
          <label>
            Padre
            <select value={form.padre_id ?? ''} onChange={e => setRef('padre_id', e.target.value)}>
              <option value="">— Sin padre —</option>
              {opciones.map(p => (
                <option key={p.id} value={p.id}>
                  {p.nombres} {p.apellido}
                </option>
              ))}
            </select>
          </label>
          <label>
            Madre
            <select value={form.madre_id ?? ''} onChange={e => setRef('madre_id', e.target.value)}>
              <option value="">— Sin madre —</option>
              {opciones.map(p => (
                <option key={p.id} value={p.id}>
                  {p.nombres} {p.apellido}
                </option>
              ))}
            </select>
          </label>
          <label>
            Cónyuge o unión
            <select value={form.conyuge_id ?? ''} onChange={e => setRef('conyuge_id', e.target.value)}>
              <option value="">— Sin cónyuge —</option>
              {opciones.map(p => (
                <option key={p.id} value={p.id}>
                  {p.nombres} {p.apellido}
                </option>
              ))}
            </select>
          </label>
          <label className="full">
            Observaciones
            <textarea value={form.observaciones ?? ''} onChange={e => set('observaciones', e.target.value)} rows={2} />
          </label>
        </div>
        {error && <div className="form-error">{error}</div>}
        <div className="modal-actions">
          {inicial?.id && (
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                if (confirm(`¿Eliminar a ${form.nombres} ${form.apellido}?\n\nLa persona será eliminada del árbol. Las referencias a ella se limpiarán, no se perderán otros registros.`)) {
                  onEliminar(form.id!).catch(e => setError(e instanceof Error ? e.message : 'Error al eliminar.'));
                }
              }}
            >
              Eliminar
            </button>
          )}
          <button type="button" className="btn btn-ghost" onClick={onCerrar}>
            Cancelar
          </button>
          <button type="button" className="btn btn-primary" onClick={guardar} disabled={guardando}>
            {guardando ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </div>
    </div>
  );
}
