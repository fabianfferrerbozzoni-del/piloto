# PILOTO — Estado técnico

La autenticación Supabase, el espacio multi-restaurante, la selección del restaurante activo, el repositorio Supabase y los flujos de equipo están implementados en la aplicación.

Pendiente para preparar una instalación nueva de Supabase: obtener el esquema real del proyecto existente, conciliarlo con `src/integrations/supabase/types.ts` y el adaptador, y versionar una migración inicial revisada. No aplicar `docs/supabase/schema.sql`: es un borrador histórico con nombres y columnas incompatibles.

La verificación de aislamiento que requiere `SUPABASE_SERVICE_ROLE_KEY` debe ejecutarse solo contra un proyecto de pruebas aislado.
