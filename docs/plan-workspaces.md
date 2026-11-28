# Plan: workspaces compartidos

Cada usuario tiene uno o más workspaces (Casa, Departamento…), cada uno con su propia lista de productos y
fotos, y puede invitar a otras personas por correo para que vean y editen esa misma lista.

Caso concreto de salida: la lista actual pasa a ser el workspace **Departamento**, con tu cuenta como dueño, y
desde la app se invita a el correo de la persona invitada.

## Decisiones tomadas

| Tema | Decisión |
|---|---|
| Datos existentes | Se migran a un workspace **"Departamento"**. Dueño: el usuario más antiguo de los correos que hoy están en `miembros`. |
| Registro | **Abierto**. Cualquiera que cree cuenta y confirme el correo puede crear workspaces. La lista blanca `miembros` se elimina: el acceso lo da la membresía. |
| Permisos | **El dueño administra**: invita, cancela invitaciones, quita miembros, renombra y elimina. Los miembros editan productos y fotos, y pueden salir. |
| Invitación | **Aviso dentro de la app**, sin correo automático. Al entrar con el correo invitado (confirmado) aparece "Te invitaron a Departamento" con Aceptar / Rechazar. El dueño comparte el link por WhatsApp. |
| Modo local | Sin cambios: un único workspace implícito, sin selector. |

Consecuencia de seguridad clave: como la invitación se reclama por correo, **solo cuenta un correo confirmado**
(`auth.users.email_confirmed_at is not null`). Si no, cualquiera podría registrarse con el correo de la persona invitada
y quedarse con la invitación. En la nube, "Confirm email" debe estar activo.

## Modelo de datos (migración `0005_workspaces.sql`)

```
workspaces          id uuid PK · nombre text (1–60) · dueno uuid → auth.users · created_at · updated_at
workspace_miembros  (workspace_id, user_id) PK · rol 'dueno' | 'miembro' · created_at
invitaciones        id uuid PK · workspace_id · email (minúscula) · invitado_por · created_at · unique(workspace_id, email)
productos           + workspace_id uuid not null → workspaces on delete cascade
```

- Una invitación aceptada se borra: el registro que queda es la membresía.
- Índices: `workspace_miembros(user_id)`, `productos(workspace_id, nombre)`, `invitaciones(email)`, y único
  parcial `workspace_miembros(workspace_id) where rol = 'dueno'` (un solo dueño por workspace).
- Al eliminar un workspace caen en cascada productos, miembros e invitaciones.

### Funciones auxiliares (`search_path = public`, solo `authenticated`)

| Función | Tipo | Devuelve |
|---|---|---|
| `es_miembro_de(ws uuid)` | security definer, stable | boolean: `auth.uid()` es miembro de `ws` |
| `es_dueno_de(ws uuid)` | security definer, stable | boolean: `auth.uid()` es dueño de `ws` |
| `mi_email_confirmado()` | security definer, stable | text: `lower(email)` de `auth.users` donde `id = auth.uid()` y `email_confirmed_at is not null`; si no, null. **Nunca leer el correo del JWT** (no trae la confirmación y puede quedar desfasado) |
| `ws_de_ruta(ruta text)` | sql immutable, **sin** security definer | uuid si la ruta calza exactamente `^<uuid>/[^/]+$`; si no, null (sin cast que lance error; un archivo en la raíz llamado como un uuid no cuenta) |

### RLS

| Tabla | select | insert | update | delete |
|---|---|---|---|---|
| `workspaces` | `es_miembro_de(id)` | solo vía RPC | `es_dueno_de(id)`, y solo la columna `nombre` (grant por columna) | `es_dueno_de(id)` |
| `workspace_miembros` | `es_miembro_de(workspace_id)` | solo vía RPC | — | yo mismo si no soy dueño (salir), o el dueño a un no-dueño (quitar) |
| `invitaciones` | dueño del workspace, o `email = mi_email_confirmado()` | solo vía RPC | — | dueño (cancelar) o el invitado (rechazar) |
| `productos` | `es_miembro_de(workspace_id)` en `using` y `with check` (reemplaza `productos_miembros_all`) ||||

Se reemplaza la política sobre `productos`, se borran `miembros`, sus políticas y `es_miembro()` al final de la
migración (después de rehacer las de Storage, que dependen de ella).

**Grants**: Supabase da `ALL` a `anon` y `authenticated` sobre toda tabla nueva de `public`, y los permisos
suman, así que un `grant update (nombre)` sin revocar antes no restringe nada (el dueño podría cambiar `dueno`).
Por eso, primero `revoke all on workspaces, workspace_miembros, invitaciones from public, anon, authenticated`,
y después solo `select, delete` en las tres, más `update (nombre)` en `workspaces`. Las RPC hacen los insert.

### RPC (contrato fijo: el front se escribe contra esto en paralelo)

| RPC | Hace | Errores |
|---|---|---|
| `mis_workspaces()` → `table(id uuid, nombre text, dueno uuid, rol text, created_at timestamptz)` | Workspaces donde soy miembro, por nombre | — |
| `crear_workspace(p_nombre text)` → `uuid` | Crea el workspace y me agrega como `dueno`, atómico. Exige `mi_email_confirmado()`. Máximo 10 workspaces propios por usuario | sin sesión, correo sin confirmar, nombre inválido, límite |
| `miembros_de(p_workspace uuid)` → `table(user_id uuid, email text, rol text, created_at timestamptz)` | Miembros con su correo (auth.users no es accesible desde el cliente) | no soy miembro |
| `invitar(p_workspace uuid, p_email text)` → `uuid` | Normaliza el correo; crea la invitación o devuelve la existente (`on conflict (workspace_id, email) do update set invitado_por = excluded.invitado_por returning id`: con `do nothing` el `returning` vuelve vacío) | no soy dueño, correo inválido, es mi propio correo, ya es miembro |
| `mis_invitaciones()` → `table(id uuid, workspace_id uuid, workspace_nombre text, invitado_por_email text, created_at timestamptz)` | Invitaciones a mi correo confirmado (el invitado aún no puede leer `workspaces`) | — (lista vacía si el correo no está confirmado) |
| `aceptar_invitacion(p_id uuid)` → `uuid` (workspace_id) | Me agrega como `miembro` con `on conflict do nothing` (nunca `do update`: degradaría a un dueño) y borra la invitación | no es para mi correo confirmado |

Lo demás va directo por tabla y RLS: renombrar (`update workspaces set nombre`), eliminar workspace, quitar
miembro / salir (`delete workspace_miembros`), cancelar / rechazar invitación (`delete invitaciones`), listar
invitaciones pendientes de un workspace (dueño: `select invitaciones where workspace_id`).

Todas las funciones: `revoke all … from public, anon` y `grant execute … to authenticated`. Grants explícitos de
tablas a `authenticated` (no depender de `auto_expose_new_tables`).

### Migración de los datos actuales (en la misma `0005`, idempotente)

Tiene que poder pegarse dos veces en el SQL Editor (como 0003 y 0004): toda referencia a `miembros` va dentro
de `if to_regclass('public.miembros') is not null`.

1. Agregar `productos.workspace_id` nullable.
2. Si existe `miembros` y (hay productos sin workspace **o** `miembros` tiene filas):
   - Dueño = usuario de `auth.users` con `lower(email)` en `miembros` y `email_confirmed_at is not null`, el de
     `created_at` más antiguo. Si hay productos sin workspace y no hay dueño, **`raise exception`** (no dejar
     productos huérfanos ni perder `miembros`).
   - Crear workspace "Departamento", dueño + resto de `miembros` con cuenta confirmada como `miembro`; los demás
     correos de `miembros` pasan a `invitaciones`.
   - Asignar todos los productos sin workspace a ese workspace.
3. `workspace_id set not null` + índice.
4. Recién ahí, borrar `miembros`, sus políticas y `es_miembro()`.
5. Realtime: `productos` ya está en la publicación; no se agregan las tablas nuevas. Supabase no aplica RLS a
   los eventos DELETE (los manda a todos los suscriptores, solo con la PK), así que no hace falta
   `replica identity full`: el front solo recarga con ellos.

### Storage (bucket `productos`, sigue de lectura pública)

- Fotos nuevas en `<workspace_id>/<uuid>.webp`.
- insert / select / delete: `bucket_id = 'productos' and es_miembro_de(ws_de_ruta(name))`.
- **Sin política de update**: la app sube con `upsert: false` y nunca mueve archivos; así nadie sobrescribe
  con `upsert: true` o `move()`.
- Fotos heredadas en la raíz (sin carpeta): **ninguna política**. Siguen visibles (bucket público) y, al
  reemplazarlas o borrar el producto, quedan huérfanas. `Despensa` ya ignora el fallo de `borrarImagen`, y
  `remove()` sin permiso de lectura no da error. Se descartó una política "por referencia desde un producto
  propio" porque `imagen` es texto libre: cualquier usuario podría apuntar a una foto ajena y borrarla.
- Al eliminar un workspace, el front primero lista y borra `<workspaceId>/` en Storage (try/catch, sin
  bloquear) y **después** borra la fila: tras el cascade ya no es miembro y Storage le negaría el borrado.

### `supabase/seed.sql`

Deja de insertar productos (exigirían un workspace y un usuario). Un workspace nuevo se puede llenar con la
lista de ejemplo desde la app (opción al crearlo, que reusa `replaceAll(SEMILLA)`).

### `supabase/config.jsonc` (solo el stack local)

`auth.email.enable_confirmations: true`, como en producción (si no, Auth local confirma solo y no llega nada a
Mailpit), y `auth.rate_limit.email_sent: 30` para poder registrar varias cuentas de prueba.

## Front

### Datos

- `src/domain/workspaces.ts` (nuevo, puro y con pruebas): tipos `Workspace`, `Invitacion`, `MiembroWorkspace`;
  `elegirActivo(workspaces, idGuardado)` (el guardado si sigue existiendo, si no el primero, o null);
  `normalizarEmail(texto)` (trim, minúscula, validación básica, error en español).
- `src/data/repoWorkspaces.ts` (nuevo): clase sobre el cliente de Supabase con un método por RPC y operación
  de tabla de arriba. Errores envueltos en `Error` con mensajes en español para los casos conocidos
  ("ya es miembro", "no tienes permiso", "límite de workspaces").
- `src/data/useWorkspaces.ts` (nuevo): carga `mis_workspaces` + `mis_invitaciones`, mantiene el activo y lo
  recuerda en `localStorage` (`superferia:workspace:<userId>`, con try/catch), expone las acciones y
  `recargar()`. Recarga al volver el foco a la pestaña (para ver invitaciones nuevas).
- `src/data/repoSupabase.ts`: el constructor recibe `workspaceId`.
  - `list()` filtra `.eq('workspace_id', …)`: RLS deja ver todos mis workspaces, sin filtro se mezclan.
  - `create()` agrega `workspace_id`; `update()` y `remove()` además filtran por `workspace_id`.
  - **`replaceAll()` borra solo `.eq('workspace_id', …)` e inserta cada fila con `workspace_id`**. Hoy
    borra todo lo visible (con varios workspaces vaciaría los otros), y sin `workspace_id` el insert falla
    *después* de borrar, dejando el workspace vacío. Prueba obligatoria de las dos cosas.
  - No encadenar `.select()` tras los `delete` de `workspaces`, `workspace_miembros` ni `invitaciones`: la
    lectura posterior se evalúa cuando ya no eres miembro y falla.
  - `subscribe()`: canal con `insert`/`update` filtrados por `workspace_id=eq.<id>` y `delete` sin filtro
    (Supabase no filtra eventos DELETE; solo dispara una recarga).
  - `guardarImagen()` sube a `<workspaceId>/<uuid>.<ext>`.
- `src/auth/useAuth.ts`: fuera la consulta a `miembros` y los estados `verificando` / `no-autorizado`; el
  estado `autorizado` lleva `email` y `userId`.
- `importar.ts` ya descarta campos desconocidos, así que el `workspace_id` del JSON exportado no viaja: comprobarlo.

### Pantallas

- `src/App.tsx` (`ConAuth`): sesión → `useWorkspaces`.
  - Sin workspaces: **pantalla de bienvenida** con las invitaciones pendientes (Aceptar / Rechazar) y el
    formulario "Crear workspace" (nombre + "Empezar con la lista de ejemplo").
  - Con workspaces: `<Despensa key={activo.id} repo={…} />`, con un `RepoSupabase` memoizado por workspace. El
    `key` reinicia el estado al cambiar de workspace.
- **Selector de workspace** (`src/ui/SelectorWorkspace.tsx`): nombre del activo con chevron en el encabezado
  (móvil) y arriba de la barra lateral (`lg`). Menú con los workspaces, insignia de invitaciones pendientes y
  "+ Nuevo workspace".
- **Aviso de invitación** (`src/ui/AvisoInvitaciones.tsx`): franja sobre la lista "Te invitaron a
  *Departamento* (de quien invita)" con Aceptar / Rechazar. Al aceptar, cambia a ese workspace.
- **Hoja del workspace** (`src/ui/HojaWorkspace.tsx`, se abre desde el selector y desde Ajustes):
  - Nombre (editable si soy dueño).
  - Miembros con su rol; "Quitar" para el dueño.
  - Invitar por correo, invitaciones pendientes con "Cancelar", y al invitar el botón "Compartir por WhatsApp"
    con el texto: *"Te invité a «Departamento» en SuperFeria: <url>. Crea tu cuenta con <correo> y acepta la
    invitación."*
  - "Salir del workspace" (miembro) o "Eliminar workspace" (dueño, con `Confirmar`).
- **Ajustes**: los textos de importar / restaurar semilla dicen que afectan solo al workspace activo.
- Mismo sistema de diseño (tokens semánticos, `<dialog>` nativo, hoja inferior en móvil y lateral desde `md`).

## Verificación

| Qué | Cómo |
|---|---|
| Tipos y pruebas unitarias | `npm run typecheck` y `npm test` |
| Esquema desde cero | Docker Desktop + `npx supabase start` + `npx supabase db reset` |
| RLS | pgTAP en `supabase/tests/workspaces.test.sql`, `npx supabase test db`. Usuarios A confirmado y B creado **sin confirmar** (`auth.users` tiene email único, no caben dos cuentas con el mismo correo). Casos: A crea workspace y ve solo lo suyo; B sin confirmar no puede crear workspaces; B no ve productos de A; A invita al correo de B; B sin confirmar no ve ni acepta la invitación; se confirma B (`update auth.users set email_confirmed_at = now()`) y B acepta y lee/escribe productos; B no puede invitar, renombrar, eliminar ni quitar a A; el dueño no puede salir ni cambiar `dueno`; aceptar dos veces no duplica ni degrada; `anon` no lee nada; borrar de B filtrado por workspace no toca otro workspace; Storage: insertar en carpeta ajena o en la raíz falla, en la propia funciona, update siempre falla |
| Migración de datos | Ensayo local: `db reset --version 0004`, cargar `miembros` + usuarios + productos de prueba, `npx supabase migration up`, y comprobar workspace, roles, invitaciones y que ningún producto quede sin workspace |
| Flujo real | Skill `run`: app local con dos cuentas (confirmación vía Mailpit, puerto 54424), crear, invitar, aceptar, cambio en vivo entre las dos sesiones, salir y quitar |
| Revisión | `/code-review high` del diff, `/security-review` enfocado en RLS y Storage, y contrarrevisión con `opencode` |

## Ejecución (skill `orquestar`)

| Fase | Quién | Entrega | Depende de |
|---|---|---|---|
| 0 | Sesión principal | Este plan + contrarrevisión `opencode` del diseño | — |
| 1 | `ejecutor` | `0005_workspaces.sql`, `seed.sql`, `supabase/tests/workspaces.test.sql`, ensayo de migración | 0 |
| 2 | `ejecutor` (en paralelo con 1, contra el contrato de RPC) | `domain/workspaces.ts`, `repoWorkspaces.ts`, `useWorkspaces.ts`, cambios en `repoSupabase.ts` y `useAuth.ts`, pruebas Vitest | 0 |
| 3 | `ejecutor` | `App.tsx`, selector, aviso, hoja del workspace, bienvenida, textos de Ajustes | 2 |
| 4 | `barrido` | Inventario de referencias a `miembros` / `es_miembro` / "lista blanca"; actualizar README y PLAN.md | 1–3 |
| 5 | Sesión principal | Verificación completa (tabla de arriba) y correcciones devueltas al ejecutor que corresponda | 1–4 |
| 6 | Sesión principal | Commits en Conventional Commits, sin firma: `feat(db): …`, `feat(workspaces): …`, `docs: …` | 5 |
| 7 | Tú + sesión principal | Puesta en producción (abajo), **solo con visto bueno explícito** | 6 |

## Puesta en producción

1. **Respaldo** de `productos` y `miembros` de la nube en `respaldos/productos-antes-0005.sql`, y además
   "Exportar" JSON desde Ajustes.
2. **Comprobar en la nube**: quiénes están en `miembros` y si tienen cuenta (define el dueño de
   Departamento); "Confirm email" activo; *Site URL* y *Redirect URLs* apuntando al dominio de Vercel (el link
   de confirmación de la persona invitada tiene que volver a la app).
3. **Aplicar `0005`** (SQL Editor o `supabase db push`) y **desplegar el front a la vez**: los clientes viejos
   insertan sin `workspace_id` y fallarían. La PWA es `autoUpdate`, así que se actualiza al recargar.
4. **Humo en producción**: entras y ves "Departamento" con tus productos y fotos; creas y borras un producto.
5. **Invitar**: Departamento → Invitar → el correo de la persona invitada → Compartir por WhatsApp. Ella crea la cuenta
   con ese correo, lo confirma, entra y acepta. Comprobar que ambos ven el mismo cambio en vivo.

## Riesgos

| Riesgo | Mitigación |
|---|---|
| `replaceAll` vacía otros workspaces | Filtro por `workspace_id` + prueba unitaria + caso pgTAP |
| Robo de invitación con correo no confirmado | `mi_email_confirmado()` en lectura y aceptación + caso pgTAP. **Requisito de despliegue**: con "Confirm email" apagado en la nube, Supabase marca el correo como confirmado al registrarse, y la protección no sirve. No invitar a nadie hasta comprobar que está activo |
| La migración falla a medias en la nube | Una sola transacción (el SQL Editor y `db push` la envuelven), idempotente, `raise exception` si no hay dueño, respaldo previo |
| Registro abierto: abuso de Storage o de cuentas | Límite de 10 workspaces por usuario, fotos de 2 MB máx. (ya en el bucket), confirmación de correo |
| Eventos DELETE de realtime de otros workspaces | Solo disparan una recarga filtrada; no se filtra contenido |
| Fotos heredadas en la raíz del bucket | Sin política: quedan públicas y, al reemplazarlas, huérfanas (poco volumen; se pueden limpiar a mano) |
| El dueño cambia `dueno` o un miembro escala a dueño | `revoke all` + grant por columna, RPC con `on conflict do nothing`, índice único de dueño |

Contrarrevisión del diseño (opencode, gemini): se incorporaron 9 de 10 hallazgos. Se descartó "Realtime pierde
los DELETE bajo RLS", porque Supabase no aplica RLS a los DELETE de `postgres_changes`.
