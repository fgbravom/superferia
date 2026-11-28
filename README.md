# SuperFeria

Versión web de la base de Notion **🛒 Super & Feria** (Casa & Familia): la lista de víveres de la casa,
donde cada producto se marca como **hay**, **queda poco** o **falta**. Está pensada para usarse desde el
celular, con una mano, en el súper o en la feria: botones grandes, búsqueda rápida y lista agrupada por
pasillo, en el orden del recorrido de compra. Se puede instalar como app (PWA).

- **Por comprar**: lo que falta y lo que queda poco (marcado como no urgente), con total estimado y botón
  para compartir la lista completa por WhatsApp.
- **En casa**: lo que hay. **Todos**: la despensa entera.
- Filtros por categoría y por la etiqueta Quincena, y buscador sin tildes que también mira la categoría.
  Los filtros se mantienen al cambiar de vista y se ven (y se quitan) en la barra sobre la lista.
- **Fotos de productos**: cámara o galería en el celular; elegir archivo, arrastrar o pegar (Ctrl+V) en el PC.
  Se comprimen en el navegador (WebP, ~900 px) antes de guardarse.
- **Fotos del catálogo**: 116 de los 119 productos de la semilla traen una foto libre de Wikimedia Commons
  (`public/productos/`, créditos en `public/productos/CREDITOS.md`). Se pueden cambiar o quitar como cualquier foto.
- Vista lista o cuadrícula, modo claro/oscuro/sistema, atajos de teclado en el PC (`/`, `N`, `1`–`3`).
- Exportar e importar JSON.
- **Primeros pasos**: una guía corta (marcar, vistas, editar, filtrar, compartir) que aparece la primera vez que se
  abre la lista y se puede volver a ver desde **Ajustes → Ayuda**. Lo recuerda por navegador (`despensa:guia-vista`).

Más contexto del modelo y del alcance en [PLAN.md](PLAN.md).

## Workspaces

En modo Supabase, cada persona crea sus workspaces (por ejemplo, Casa o Departamento), y cada uno tiene su propia lista de productos y fotos.

- El dueño invita por correo desde la app. La persona invitada crea su cuenta con ese correo, lo confirma y acepta el aviso de invitaciones.
- El dueño administra el workspace: invita, quita miembros, renombra y lo elimina.
- Los miembros editan productos y fotos, y pueden salir del workspace.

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
| **Local** | Faltan `VITE_SUPABASE_URL` o `VITE_SUPABASE_ANON_KEY` | `localStorage` del navegador (clave `despensa:v1`); las fotos, en IndexedDB (`despensa-imagenes`). En el primer uso se siembra con los 119 productos de Notion (`src/data/seed.json`). Sin login. |
| **Supabase** | Existen las dos variables | Tablas `public.productos` por workspace, `workspaces`, `workspace_miembros` e `invitaciones`; fotos en el bucket de Storage `productos` bajo la carpeta del workspace. Login con correo y contraseña con confirmación de correo, acceso por membresía en el workspace y sincronización en tiempo real entre dispositivos. |

En modo local los datos viven solo en ese dispositivo: conviene exportar una copia desde **Ajustes**.
El modo activo se ve en **Ajustes** (ícono de engranaje).

## Supabase local (Docker)

Requiere Docker Desktop. La config está en `supabase/config.jsonc` (puertos 544xx, para convivir con
otros proyectos que usan los 543xx por defecto).

```bash
npx supabase start     # levanta el stack y aplica las migraciones (la semilla está vacía)
npx supabase status    # URLs y claves
npx supabase db reset  # recrea la base desde las migraciones
npx supabase test db   # pruebas de RLS (pgTAP) en supabase/tests/
npx supabase stop
```

| Servicio | URL |
|---|---|
| API | http://127.0.0.1:54421 |
| Studio | http://127.0.0.1:54423 |
| Correos (Mailpit) | http://127.0.0.1:54424 |
| Postgres | `postgresql://postgres:postgres@127.0.0.1:54422/postgres` |

`.env.local` apunta a `http://127.0.0.1:54421` con la anon key de demo de la CLI. Luego:

1. Crea tu cuenta en la app con **Crear cuenta**.
2. Confirma el correo desde Mailpit (http://127.0.0.1:54424).
3. Entra y crea tu primer workspace, con o sin la lista de ejemplo.

## Activar Supabase (nube)

1. Crea un proyecto en [supabase.com](https://supabase.com) (por ejemplo, `despensa`).
2. Aplica el esquema con cualquiera de estas dos vías:
   - **SQL editor** del panel: pega y ejecuta `supabase/migrations/0001_init.sql`, `supabase/migrations/0002_imagenes.sql`
     (columna `imagen` y bucket de fotos), `supabase/migrations/0003_estado_y_categorias.sql` (estado y categorías
     por pasillo), `supabase/migrations/0004_fotos_catalogo.sql` (fotos del catálogo para los productos sin foto)
     y `supabase/migrations/0005_workspaces.sql` (workspaces, miembros e invitaciones).
   - **CLI**: `npx supabase link --project-ref <ref>` y `npx supabase db push` (aplica las migraciones).

   La semilla ya no se carga con `supabase/seed.sql`: el primer workspace se crea desde la app, con la opción de lista de ejemplo.
3. Copia `.env.example` a `.env.local` y complétalo con los datos de *Project Settings > API*:

   ```
   VITE_SUPABASE_URL=https://<ref>.supabase.co
   VITE_SUPABASE_ANON_KEY=<anon key>
   ```

4. Reinicia `npm run dev`. Aparece la pantalla de login: cada persona usa **Crear cuenta** la primera vez,
   confirma su correo y luego usa **Entrar**.

Notas:

- **Confirm email** debe estar activo (*Authentication → Sign In / Providers*): las invitaciones se reclaman por correo confirmado.
- El realtime requiere que `productos` esté en la publicación `supabase_realtime` (la migración ya lo hace).
- Importar un JSON o restaurar la semilla en modo Supabase borra y vuelve a insertar los productos del workspace activo
  (no es una transacción única).
- El bucket `productos` es de lectura pública (rutas UUID no adivinables); subir y borrar fotos exige ser miembro del workspace de la carpeta.
- La copia JSON conserva las fotos con URL pública (Supabase); las del modo local viven solo en ese navegador.

## Despliegue en Vercel

1. Importa el repositorio en Vercel (framework: Vite; build `npm run build`; salida `dist`).
2. Define `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` en *Settings > Environment Variables*
   (si no las defines, el despliegue funciona en modo local).
3. `vercel.json` ya incluye el rewrite para que cualquier ruta sirva `index.html` (SPA).

## Estructura

```
src/
  domain/   tipos, categorías, filtros, formato CLP, texto para WhatsApp, validación de importación (con pruebas)
  data/     interfaz Repositorio, RepoLocal, RepoSupabase, hook useProductos (optimista), seed.json,
            fotosCatalogo (nombre → foto de public/productos)
  auth/     login, pantallas de acceso y hook useAuth (solo modo Supabase)
  ui/       componentes: encabezado, barra lateral y navegación inferior, lista/cuadrícula,
            diálogos (<dialog> nativo), campo de foto, ajustes, toast, preferencias (tema, disposición)
  index.css sistema de diseño: tokens OKLCH, tema claro/oscuro y utilidades (btn, campo, chip, tinte)
supabase/   migraciones (0001 a 0005), semilla (vacía), tests/ (pruebas de RLS con pgTAP)
scripts/    generar-iconos.mjs (íconos de la PWA)
```

Los íconos de la PWA se regeneran con `node scripts/generar-iconos.mjs`.

## Sistema de diseño

Tailwind 4 con tokens CSS en `src/index.css`. Los componentes usan solo nombres semánticos
(`bg-fondo`, `bg-superficie`, `text-tinta-2`, `border-linea`, `bg-acento`…), nunca colores crudos de Tailwind,
así el tema oscuro sale de redefinir las variables en `.dark`. Cada categoría y etiqueta define solo su tono
OKLCH (`src/domain/categorias.ts`) y la utilidad `tinte` calcula fondo y texto según el tema.
Tipografía: Geist (variable, servida localmente).

Disposición: mobile first. Bajo `lg` (1024 px) hay buscador + chips de filtro arriba, navegación inferior y botón
flotante; desde `lg`, barra lateral con vistas, categorías y etiquetas con conteo, y acciones en el encabezado.
Las hojas son paneles inferiores en el celular y paneles laterales desde `md`.
