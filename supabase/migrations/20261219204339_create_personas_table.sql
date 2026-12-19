/*
# Crear tabla `personas` para el Árbol Genealógico Nikkei del Perú

1. Nueva tabla
- `personas`: una fila por persona registrada.
  - `id` (uuid, clave primaria, generado automáticamente)
  - `apellido` (text, obligatorio)
  - `nombres` (text, obligatorio)
  - `familia` (text, opcional): rama o familia a la que pertenece
  - `fecha_nacimiento` (date, opcional)
  - `fecha_fallecimiento` (date, opcional)
  - `generacion` (integer, opcional): nivel de generación en el árbol
  - `edad_aproximada` (text, opcional)
  - `estado` (text): 'Vivo' o 'Fallecido', por defecto 'Vivo'
  - `padre_id` (uuid, opcional, referencia a `personas.id`)
  - `madre_id` (uuid, opcional, referencia a `personas.id`)
  - `conyuge_id` (uuid, opcional, referencia a `personas.id`): cónyuge o unión
  - `observaciones` (text, opcional)
  - `created_at` (timestamp de creación)

2. Integridad referencial
- Las relaciones padre/madre/cónyuge son claves foráneas a la misma tabla.
- ON DELETE SET NULL: al eliminar una persona no se eliminan las relacionadas,
  solo se limpia la referencia (no se pierde ningún registro).
- Restricción: una persona no puede ser padre/madre/cónyuge de sí misma.

3. Seguridad
- RLS habilitado en `personas`.
- Aplicación sin inicio de sesión (un solo árbol compartido): políticas
  SELECT/INSERT/UPDATE/DELETE para `anon` y `authenticated`.
- Permisos (GRANT) explícitos para `anon`, `authenticated` y `service_role`.
*/
CREATE TABLE IF NOT EXISTS personas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  apellido text NOT NULL,
  nombres text NOT NULL,
  familia text,
  fecha_nacimiento date,
  fecha_fallecimiento date,
  generacion integer,
  edad_aproximada text,
  estado text NOT NULL DEFAULT 'Vivo' CHECK (estado IN ('Vivo', 'Fallecido')),
  padre_id uuid REFERENCES personas(id) ON DELETE SET NULL,
  madre_id uuid REFERENCES personas(id) ON DELETE SET NULL,
  conyuge_id uuid REFERENCES personas(id) ON DELETE SET NULL,
  observaciones text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_personas_apellido ON personas (apellido);
CREATE INDEX IF NOT EXISTS idx_personas_familia ON personas (familia);
CREATE INDEX IF NOT EXISTS idx_personas_padre ON personas (padre_id);
CREATE INDEX IF NOT EXISTS idx_personas_madre ON personas (madre_id);
CREATE INDEX IF NOT EXISTS idx_personas_conyuge ON personas (conyuge_id);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'personas_no_self_padre'
  ) THEN
    ALTER TABLE personas ADD CONSTRAINT personas_no_self_padre CHECK (padre_id IS NULL OR padre_id <> id);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'personas_no_self_madre'
  ) THEN
    ALTER TABLE personas ADD CONSTRAINT personas_no_self_madre CHECK (madre_id IS NULL OR madre_id <> id);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'personas_no_self_conyuge'
  ) THEN
    ALTER TABLE personas ADD CONSTRAINT personas_no_self_conyuge CHECK (conyuge_id IS NULL OR conyuge_id <> id);
  END IF;
END $$;

ALTER TABLE personas ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON personas TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON personas TO service_role;

DROP POLICY IF EXISTS "personas_select" ON personas;
CREATE POLICY "personas_select" ON personas
FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "personas_insert" ON personas;
CREATE POLICY "personas_insert" ON personas
FOR INSERT
TO anon, authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS "personas_update" ON personas;
CREATE POLICY "personas_update" ON personas
FOR UPDATE
TO anon, authenticated
USING (true)
WITH CHECK (true);

DROP POLICY IF EXISTS "personas_delete" ON personas;
CREATE POLICY "personas_delete" ON personas
FOR DELETE
TO anon, authenticated
USING (true);
