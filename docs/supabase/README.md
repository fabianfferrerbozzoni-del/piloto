# Conectar PILOTO a Supabase

La app guarda hoy los datos en el navegador mediante `createLocalRepository`
(`src/lib/data/local-repository.ts`). Todas las pantallas hablan solo con la
interfaz `PilotoRepository` (`src/lib/data/repository.ts`).

Pasos para conectar el proyecto Supabase existente:

1. Conectar el proyecto en Lovable: **Settings → General → External Supabase → Connect**.
2. Aplicar el esquema de `schema.sql` (tablas, roles, grants y RLS multiempresa).
3. Añadir autenticación (inicio de sesión) y la selección de restaurante activo.
4. Crear `createSupabaseRepository(restaurantId)` que implemente `PilotoRepository`
   y pasarlo a `<PilotoProvider repository={...}>` en `src/routes/__root.tsx`.

Correspondencia de roles y permisos: `src/lib/domain/rules.ts` (`ROLE_PERMISSIONS`)
debe coincidir con las políticas RLS de `schema.sql`.
