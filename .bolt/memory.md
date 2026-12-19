# Project memory

## Product intent & audience

- Aplicación web "Árbol Genealógico Nikkei del Perú": árbol genealógico de familias de la comunidad nikkei (descendientes japoneses) en Perú.
- Usuario final: el propio usuario gestionando registros familiares; requiere claridad y facilidad de uso.
- Objetivo declarado: árbol genealógico profesional, claro y fácil de utilizar.

## Brand personality & voice

- Tono institucional/comunitario, serio y respetuoso con datos familiares sensibles.
- Idioma de la interfaz: español.

## Visual design & UX direction

- Tarjetas de persona: nombres y apellidos con letra ligeramente reducida; **sin fechas de nacimiento visibles**.
- Líneas de conexión claras entre padres, parejas e hijos; generaciones en niveles verticales ordenados.
- Interacciones requeridas: expandir/ocultar hijos por nodo; búsqueda por apellidos.
- Importación/exportación en Excel y PDF debe permanecer accesible.
- Evitar repetición visual de la misma persona (padre duplicado como cónyuge).
- Mejoras de diseño, líneas de parentesco y presentación de generaciones quedan **aplazadas** hasta restaurar el funcionamiento previo (fase 2).

## Decisions, constraints & rationale

- Backend: Supabase (persistencia de familias e integrantes). Mantener la conexión existente.
- Reglas críticas del usuario: **no perder ningún registro**; no eliminar/reemplazar datos ni la base de datos de Supabase; **no migrar a Bolt Database**; no crear otro proyecto.
- El usuario eligió la **OPCIÓN B**: restaurar una versión previa desde el historial de versiones de Bolt (árbol que ya funcionaba con registros) y luego corregir/mejorar.
- Verificado: el proyecto actual está vacío (solo README y configs) y la base de datos Supabase no tiene tablas con registros en este entorno. El asistente no tiene acceso al historial de versiones de Bolt; la restauración debe hacerla el usuario desde la UI (ícono de reloj), o alternativamente reconstruir la app e importar desde Excel si no hay versiones guardadas.
- Esperando confirmación del usuario ("ya está restaurada" o indicación de Excel) antes de continuar.
- Deduplicación de personas requerida: identidad de persona única (no duplicar padre como cónyuge), preservando integridad referencial.

## Open questions & assumptions

- ¿Existe una versión guardada en el historial de Bolt con el árbol funcionando? Pendiente de que el usuario revise y restaure. Si no existe, ¿tiene el Excel con los registros para importación?
- ¿La app debe soportar múltiples familias con búsqueda cruzada por apellido, o una familia principal? Sin confirmar.
- Esquema de datos exacto (campos por persona, múltiples matrimonios) aún no confirmado.
- Autenticación: credenciales de Supabase mediante variables de entorno / configuración segura; nunca versionar claves ni tokens.