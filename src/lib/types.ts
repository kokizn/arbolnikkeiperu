export interface Persona {
  id: string;
  apellido: string;
  nombres: string;
  familia: string | null;
  fecha_nacimiento: string | null;
  fecha_fallecimiento: string | null;
  generacion: number | null;
  edad_aproximada: string | null;
  estado: string;
  padre_id: string | null;
  madre_id: string | null;
  conyuge_id: string | null;
  observaciones: string | null;
  created_at?: string;
}

export type PersonaInput = Omit<Persona, 'id' | 'created_at'>;
