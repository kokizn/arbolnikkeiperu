import type { Persona } from '../lib/types';

interface Props {
  persona: Persona | null;
  esConyuge?: boolean;
  resaltada?: boolean;
  onClick?: (p: Persona) => void;
}

export default function PersonCard({ persona, esConyuge = false, resaltada = false, onClick }: Props) {
  if (!persona) return null;
  return (
    <button
      type="button"
      className={`person-card${esConyuge ? ' conyuge' : ''}${resaltada ? ' resaltada' : ''}`}
      style={{ width: 168, height: 74 }}
      onClick={() => onClick?.(persona)}
      title="Abrir ficha"
    >
      <span className="card-apellido">{persona.apellido}</span>
      <span className="card-nombres">{persona.nombres}</span>
      {persona.estado === 'Fallecido' && <span className="card-estado">✝</span>}
    </button>
  );
}
