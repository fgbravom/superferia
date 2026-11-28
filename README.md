# Despensa

Versión web de la base de Notion **🛒 Super & Feria** (Casa & Familia): la lista de víveres de la casa,
donde cada producto se marca como **"tenemos"** o **"por comprar"**. Está pensada para usarse desde el
celular, con una mano, en el súper o en la feria: botones grandes, búsqueda rápida y lista agrupada por
categoría. Se puede instalar como app (PWA).

- **Por comprar**: lo que falta, con total estimado y botón para compartir la lista por WhatsApp.
- **En casa** y **Todos**: el resto de la despensa.
- Filtros por categoría y etiqueta (Queda poco, Muy caro, Quincena) y buscador sin tildes.
- Exportar e importar JSON, modo claro y oscuro.

Más contexto del modelo y del alcance en [PLAN.md](PLAN.md).

## Cómo correrla

Requiere Node 20 o superior.

```bash
npm install
npm run dev        # desarrollo en http://localhost:5173
```

Otros scripts:

```bash
npm run typecheck  # tipos (TypeScript estricto)
npm test           # pruebas (Vitest)
npm run build      # build de producción en dist/
npm run preview    # sirve el build
```

## Modos de datos

La app elige el modo al arrancar:

| Modo | Cuándo | Dónde viven los datos |
|---|---|---|
| **Local** | Faltan `VITE_SUPABASE_URL` o `VITE_SUPABASE_ANON_KEY` | `localStorage` del navegador (clave `despensa:v1`). En el primer uso se siembra con los 119 productos de Notion (`src/data/seed.json`). Sin login. |
| **Supabase** | Existen las dos variables | Tabla `public.productos`, con login por correo y contraseña, lista blanca de correos (`miembros`) y sincronización en tiempo real entre dispositivos. |

En modo local los datos viven solo en ese dispositivo: conviene exportar una copia desde **Ajustes**.
El modo activo se ve en **Ajustes** (ícono de engranaje).

## Supabase local (Docker)

Requiere Docker Desktop. La config está en `supabase/config.jsonc` (puertos 544xx, para convivir con
otros proyectos que usan los 543xx por defecto).

```bash
npx supabase start     # levanta el stack, aplica migraciones y seed.sql
npx supabase status    # URLs y claves
npx supabase db reset  # recrea la base desde migraciones + semilla
npx supabase stop
```

| Servicio | URL |
|---|---|
| API | http://127.0.0.1:54421 |
| Studio | http://127.0.0.1:54423 |
| Correos (Mailpit) | http://127.0.0.1:54424 |
| Postgres | `postgresql://postgres:postgres@127.0.0.1:54422/postgres` |

`.env.local` apunta a `http://127.0.0.1:54421` con la anon key de demo de la CLI. Después de crear tu
cuenta en la app, autoriza tu correo (minúscula) en Studio o con:

```bash
docker exec supabase_db_despensa psql -U postgres -c "insert into public.miembros (email) values ('tu@correo.cl')"
```

## Activar Supabase (nube)

1. Crea un proyecto en [supabase.com](https://supabase.com) (por ejemplo, `despensa`).
2. Aplica el esquema y la semilla, con cualquiera de estas dos vías:
   - **SQL editor** del panel: pega y ejecuta `supabase/migrations/0001_init.sql` y luego `supabase/seed.sql`.
   - **CLI**: `npx supabase link --project-ref <ref>` y `npx supabase db push` (aplica las migraciones).
     La semilla (`supabase/seed.sql`) se ejecuta aparte en el SQL editor.
3. Autoriza a las personas de la casa insertando sus correos **en minúscula** en `miembros`:

   ```sql
   insert into public.miembros (email) values ('ana@example.com'), ('luis@example.com');
   ```

   Solo los correos de esa tabla pueden leer y escribir productos (RLS).
4. Copia `.env.example` a `.env.local` y complétalo con los datos de *Project Settings > API*:

   ```
   VITE_SUPABASE_URL=https://<ref>.supabase.co
   VITE_SUPABASE_ANON_KEY=<anon key>
   ```

5. Reinicia `npm run dev`. Aparece la pantalla de login: cada persona usa **Crear cuenta** la primera vez
   (según la configuración del proyecto, Supabase puede pedir confirmar el correo) y luego **Entrar**.
   Si el correo no está en `miembros`, la app muestra "Tu correo no está autorizado para esta despensa".

Notas:

- El realtime requiere que `productos` esté en la publicación `supabase_realtime` (la migración ya lo hace).
- Importar un JSON o restaurar la semilla en modo Supabase borra y vuelve a insertar los productos
  (no es una transacción única).

## Despliegue en Vercel

1. Importa el repositorio en Vercel (framework: Vite; build `npm run build`; salida `dist`).
2. Define `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` en *Settings > Environment Variables*
   (si no las defines, el despliegue funciona en modo local).
3. `vercel.json` ya incluye el rewrite para que cualquier ruta sirva `index.html` (SPA).

## Estructura

```
src/
  domain/   tipos, categorías, filtros, formato CLP, texto para WhatsApp, validación de importación (con pruebas)
  data/     interfaz Repositorio, RepoLocal, RepoSupabase, hook useProductos (optimista), seed.json
  auth/     login, pantallas de acceso y hook useAuth (solo modo Supabase)
  ui/       componentes: encabezado, filtros, lista, hojas inferiores, toast
supabase/   migración, semilla
scripts/    generar-iconos.mjs (íconos de la PWA)
```

Los íconos de la PWA se regeneran con `node scripts/generar-iconos.mjs`.
