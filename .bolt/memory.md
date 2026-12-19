# Project memory

## Product intent & audience

- Aplicación web "Árbol Genealógico Nikkei del Perú": árbol genealógico de familias de la comunidad nikkei (descendientes japoneses) en Perú.
- Usuario final aparenta ser personas de la comunidad / el propio usuario gestionando registros familiares; requiere claridad y facilidad de uso por encima de todo.
- Objetivo declarado: árbol genealógico profesional, claro y fácil de utilizar.

## Brand personality & voice

- Tono institucional/comunitario, serio y respetuoso con datos familiares sensibles.
- Idioma de la interfaz: español.

## Visual design & UX direction

- Tarjetas de persona: nombres y apellidos en tamaño de letra ligeramente reducido; **sin fechas de nacimiento visibles**.
- Líneas de conexión mejoradas y claras entre padres, parejas e hijos.
- Generaciones organizadas en niveles verticales claros y ordenados.
- Interacciones requeridas: botones para expandir/ocultar hijos por nodo; búsqueda por apellidos.
- Importación/exportación de datos en Excel y PDF debe permanecer accesible.
- Preferencia implícita: evitar repetición visual de la misma persona (padre mostrado duplicado como cónyuge).

## Decisions, constraints & rationale

- Backend: Supabase (persistencia de familias e integrantes). Mantener conexión existente.
- Regla crítica del usuario: **no perder ningún registro ni información**; no eliminar/reemplazar datos; no crear un proyecto nuevo; revisar y corregir errores antes de modificar.
- Deduplicación de personas requerida: evitar que una persona aparezca dos veces cuando es padre y también cónyuge (tratar identidad de persona como única).
- Estado actual verificado: el proyecto estaba vacío (solo README y config sin contenido) y la base de datos Supabase no contenía tablas con registros de familias en este entorno. Se propuso al usuario: (A) construir la app nueva e importar datos desde Excel, o (B) restaurar una versión previa con el historial de versiones de Bolt y luego aplicar correcciones.
- La deduplicación debe preservar la integridad referencial (relaciones padre/hijo, cónyuge) al corregir el árbol.

## Open questions & assumptions

- ¿Dónde están realmente los datos? Asumido que pueden existir en un Excel del usuario o en una versión anterior del proyecto (historial de Bolt). Pendiente de confirmación por el usuario.
- ¿La app debe soportar múltiples familias con búsqueda cruzada por apellido, o una familia principal? Sin confirmar.
- Esquema de datos exacto (campos por persona, manejo de múltiples matrimonios) aún no definido ni confirmado con el usuario.
- Autenticación: conexión con Supabase asume uso de credenciales mediante variables de entorno / configuración segura del proyecto; nunca versionar claves ni tokens.