# PILOTO

PILOTO es una aplicación web en español para gestionar restaurantes: reservas, clientes, mesas, zonas, horarios y equipos. Se ejecuta como una aplicación independiente con React, TanStack Start y Supabase.

## Arquitectura

- **Interfaz:** React 19, TypeScript, TanStack Router/Start, Tailwind CSS 4, shadcn/ui y Lucide.
- **Datos y autenticación:** Supabase Auth y Postgres. El cliente usa la clave publicable y las políticas RLS de Supabase aíslan cada restaurante.
- **Acceso a datos:** las pantallas usan `PilotoRepository`; `createSupabaseRepository` implementa el contrato sin acoplar las vistas a Supabase.
- **Pruebas y calidad:** Vitest, Testing Library, TypeScript y ESLint.
- **Despliegue:** Vite/TanStack Start produce una aplicación Nitro. Se puede desplegar en Node o en un proveedor compatible con el preset Nitro elegido para el destino.

## Requisitos

- Node.js 22.12 o posterior.
- npm 10 o posterior.
- Un proyecto Supabase propio con las tablas, funciones y políticas RLS que requiere PILOTO.

## Instalación y configuración

```sh
npm ci
cp .env.example .env.local
```

Configura `.env.local` con la URL y la clave **publishable** del proyecto Supabase. Puedes encontrarlas en el panel de Supabase, en la configuración de API del proyecto.

```dotenv
VITE_SUPABASE_URL=https://TU-PROYECTO.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

La clave publishable se utiliza desde el navegador y no concede permisos por sí sola: la seguridad de los datos depende de RLS. Nunca configures `service_role` como variable `VITE_*` ni la incluyas en código cliente. Las operaciones administrativas de servidor que la necesiten deben leer `SUPABASE_SERVICE_ROLE_KEY` solo desde el entorno del servidor.

Supabase Auth debe permitir registro e inicio de sesión por correo y contraseña. Configura en el panel las URL de redirección para el dominio local y el de producción, incluidas `/auth` y `/restablecer`.

## Desarrollo

```sh
npm run dev
```

Vite mostrará la dirección local. La aplicación informa de forma explícita si no están definidas las variables de Supabase.

## Comprobaciones

```sh
npm run typecheck
npm run lint
npm run test
npm run build
npm run preview
```

La comprobación de aislamiento `scripts/verify-tenant-isolation.ts` crea usuarios y datos de prueba mediante la clave de servicio. Ejecútala solo contra un proyecto de pruebas aislado, nunca contra producción:

```sh
SUPABASE_URL=... SUPABASE_PUBLISHABLE_KEY=... SUPABASE_SERVICE_ROLE_KEY=... npx tsx scripts/verify-tenant-isolation.ts
```

## Supabase y migraciones

La integración existente espera `restaurants`, `restaurant_members`, `zones`, `tables`, `customers`, `reservations` y `opening_hours`, además de las funciones RPC y políticas documentadas en [`docs/supabase`](docs/supabase/README.md). Revisa el esquema real del proyecto antes de desplegar migraciones. No se debe aplicar automáticamente un borrador de esquema sobre una base de datos con datos.

Las migraciones locales se guardan en `supabase/migrations/`. Aplica cambios con Supabase CLI y revisa primero el SQL generado:

```sh
npx supabase login
npx supabase link --project-ref TU_PROJECT_REF
npx supabase db push --dry-run
npx supabase db push
```

## Compilación y despliegue

```sh
npm run build
npm run start
```

La compilación usa Nitro con el preset Node por defecto y genera `.output/`. En producción, ejecuta `npm run start` en un servicio Node y configura `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` al compilar. Configura los secretos de servidor como variables protegidas, nunca con prefijo `VITE_`. Habilita en Supabase las URL del dominio publicado. Para otro destino, selecciona el preset Nitro admitido por esa plataforma.

## Estructura

```text
src/components/       componentes y pantallas
src/routes/           rutas TanStack file-based
src/lib/domain/       modelo, reglas y validaciones de negocio
src/lib/data/         contrato de repositorio y acceso a datos Supabase
src/integrations/     cliente y tipos Supabase
supabase/migrations/  cambios versionados de base de datos
docs/supabase/        esquema y guía de conexión
```
