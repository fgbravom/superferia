-- Workspaces compartidos: cada usuario tiene uno o más workspaces (Casa, Departamento...), cada uno con su
-- propia lista de productos y fotos, y puede invitar a otras personas por correo.
--
--  * Se elimina la lista blanca `miembros`: el acceso lo da la membresía en `workspace_miembros`.
--  * Los productos y fotos existentes pasan a un workspace "Departamento"; su dueño es el usuario más antiguo
--    (con correo confirmado) de los que hoy están en `miembros`, y el resto entra como miembro o invitación.
--  * La invitación se reclama por correo, así que SOLO cuenta un correo confirmado (auth.users.email_confirmed_at).
--    Requisito de despliegue: "Confirm email" activo en Auth; si no, cualquiera podría registrarse con el
--    correo invitado y quedarse con la invitación. El correo se lee SIEMPRE de auth.users, nunca del JWT.
--  * Los insert en workspaces / workspace_miembros / invitaciones van solo por RPC (security definer).
--
-- Rompe a los clientes viejos (insertan productos sin workspace_id): publicar el front junto con esta migración.
-- Se puede ejecutar más de una vez (por ejemplo, pegándola de nuevo en el SQL Editor).

-- 1. Tablas ------------------------------------------------------------------------------------

create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (length(trim(nombre)) between 1 and 60),
  dueno uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.workspace_miembros (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  rol text not null check (rol in ('dueno', 'miembro')),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create table if not exists public.invitaciones (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  email text not null check (email = lower(email)),
  invitado_por uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (workspace_id, email)
);

create index if not exists workspace_miembros_user_idx on public.workspace_miembros (user_id);
create index if not exists invitaciones_email_idx on public.invitaciones (email);
-- Un solo dueño por workspace.
create unique index if not exists workspace_miembros_un_dueno_idx
  on public.workspace_miembros (workspace_id) where rol = 'dueno';

drop trigger if exists workspaces_updated_at on public.workspaces;
create trigger workspaces_updated_at before update on public.workspaces
  for each row execute function public.set_updated_at();

-- 2. Funciones auxiliares -----------------------------------------------------------------------
-- security definer: consultan las tablas sin depender de sus propias políticas (evita recursión en RLS).

create or replace function public.es_miembro_de(ws uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.workspace_miembros
    where workspace_id = ws and user_id = auth.uid()
  );
$$;

create or replace function public.es_dueno_de(ws uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.workspace_miembros
    where workspace_id = ws and user_id = auth.uid() and rol = 'dueno'
  );
$$;

-- Correo del usuario actual en minúscula, solo si está confirmado; si no, null.
create or replace function public.mi_email_confirmado() returns text
language sql stable security definer set search_path = public as $$
  select lower(email)::text from auth.users
  where id = auth.uid() and email_confirmed_at is not null;
$$;

-- Workspace de una ruta de Storage `<uuid>/<archivo>`; null si no calza exactamente (sin cast que lance error;
-- un archivo en la raíz llamado como un uuid no cuenta).
create or replace function public.ws_de_ruta(ruta text) returns uuid
language sql immutable as $$
  select case
    when ruta ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[^/]+$'
    then split_part(ruta, '/', 1)::uuid
  end;
$$;

revoke all on function public.es_miembro_de(uuid) from public, anon;
revoke all on function public.es_dueno_de(uuid) from public, anon;
revoke all on function public.mi_email_confirmado() from public, anon;
revoke all on function public.ws_de_ruta(text) from public, anon;
grant execute on function public.es_miembro_de(uuid) to authenticated;
grant execute on function public.es_dueno_de(uuid) to authenticated;
grant execute on function public.mi_email_confirmado() to authenticated;
grant execute on function public.ws_de_ruta(text) to authenticated;

-- 3. RLS y grants -------------------------------------------------------------------------------

alter table public.workspaces enable row level security;
alter table public.workspace_miembros enable row level security;
alter table public.invitaciones enable row level security;

-- Supabase da ALL a anon y authenticated sobre toda tabla nueva de public y los permisos suman: sin revocar
-- antes, `grant update (nombre)` no restringiría nada (el dueño podría cambiar `dueno`).
revoke all on public.workspaces, public.workspace_miembros, public.invitaciones
  from public, anon, authenticated;
grant select, delete on public.workspaces, public.workspace_miembros, public.invitaciones to authenticated;
grant update (nombre) on public.workspaces to authenticated;

drop policy if exists workspaces_select on public.workspaces;
create policy workspaces_select on public.workspaces
  for select to authenticated
  using (public.es_miembro_de(id));

drop policy if exists workspaces_update on public.workspaces;
create policy workspaces_update on public.workspaces
  for update to authenticated
  using (public.es_dueno_de(id))
  with check (public.es_dueno_de(id));

drop policy if exists workspaces_delete on public.workspaces;
create policy workspaces_delete on public.workspaces
  for delete to authenticated
  using (public.es_dueno_de(id));

drop policy if exists workspace_miembros_select on public.workspace_miembros;
create policy workspace_miembros_select on public.workspace_miembros
  for select to authenticated
  using (public.es_miembro_de(workspace_id));

-- Salir (yo mismo) o quitar (el dueño a otro); el dueño no puede salir ni ser quitado.
drop policy if exists workspace_miembros_delete on public.workspace_miembros;
create policy workspace_miembros_delete on public.workspace_miembros
  for delete to authenticated
  using (
    rol <> 'dueno'
    and (user_id = auth.uid() or public.es_dueno_de(workspace_id))
  );

-- El invitado aún no puede leer `workspaces`: ve su invitación por correo confirmado.
drop policy if exists invitaciones_select on public.invitaciones;
create policy invitaciones_select on public.invitaciones
  for select to authenticated
  using (public.es_dueno_de(workspace_id) or email = public.mi_email_confirmado());

drop policy if exists invitaciones_delete on public.invitaciones;
create policy invitaciones_delete on public.invitaciones
  for delete to authenticated
  using (public.es_dueno_de(workspace_id) or email = public.mi_email_confirmado());

-- 4. RPC ----------------------------------------------------------------------------------------
-- Contrato con el front: nombres, parámetros y columnas no cambian sin avisar.
-- Códigos de error: 28000 sin sesión, 42501 sin permiso / correo sin confirmar, P0001 validación.

create or replace function public.mis_workspaces()
returns table (id uuid, nombre text, dueno uuid, rol text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select w.id, w.nombre, w.dueno, m.rol, w.created_at
  from public.workspaces w
  join public.workspace_miembros m on m.workspace_id = w.id
  where m.user_id = auth.uid()
  order by lower(w.nombre), w.created_at;
$$;

create or replace function public.crear_workspace(p_nombre text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_nombre text := trim(coalesce(p_nombre, ''));
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'No has iniciado sesión' using errcode = '28000';
  end if;
  if public.mi_email_confirmado() is null then
    raise exception 'Correo no confirmado: confirma tu correo para crear un workspace' using errcode = '42501';
  end if;
  if length(v_nombre) < 1 or length(v_nombre) > 60 then
    raise exception 'Nombre de workspace inválido (1 a 60 caracteres)';
  end if;

  -- Serializa las altas del mismo usuario para que el límite no se salte con llamadas simultáneas.
  perform pg_advisory_xact_lock(hashtext(v_uid::text));
  if (select count(*) from public.workspaces where dueno = v_uid) >= 10 then
    raise exception 'Limite de workspaces alcanzado (maximo 10 por usuario)';
  end if;

  insert into public.workspaces (nombre, dueno) values (v_nombre, v_uid) returning id into v_id;
  insert into public.workspace_miembros (workspace_id, user_id, rol) values (v_id, v_uid, 'dueno');
  return v_id;
end $$;

create or replace function public.miembros_de(p_workspace uuid)
returns table (user_id uuid, email text, rol text, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.es_miembro_de(p_workspace) then
    raise exception 'No autorizado: no eres miembro de este workspace' using errcode = '42501';
  end if;
  return query
    select m.user_id, u.email::text, m.rol, m.created_at
    from public.workspace_miembros m
    join auth.users u on u.id = m.user_id
    where m.workspace_id = p_workspace
    order by (m.rol = 'dueno') desc, m.created_at, u.email;
end $$;

create or replace function public.invitar(p_workspace uuid, p_email text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_email text := lower(trim(coalesce(p_email, '')));
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'No has iniciado sesión' using errcode = '28000';
  end if;
  if not public.es_dueno_de(p_workspace) then
    raise exception 'No autorizado: solo el dueño puede invitar' using errcode = '42501';
  end if;
  if length(v_email) > 254 or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'Correo inválido';
  end if;
  if exists (select 1 from auth.users where id = v_uid and lower(email) = v_email) then
    raise exception 'No puedes invitar a tu propio correo';
  end if;
  if exists (
    select 1
    from public.workspace_miembros m
    join auth.users u on u.id = m.user_id
    where m.workspace_id = p_workspace and lower(u.email) = v_email
  ) then
    raise exception 'Ya es miembro de este workspace';
  end if;

  -- do update (no do nothing): así el returning devuelve la invitación existente.
  insert into public.invitaciones (workspace_id, email, invitado_por)
  values (p_workspace, v_email, v_uid)
  on conflict (workspace_id, email) do update set invitado_por = excluded.invitado_por
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.mis_invitaciones()
returns table (id uuid, workspace_id uuid, workspace_nombre text, invitado_por_email text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select i.id, i.workspace_id, w.nombre, u.email::text, i.created_at
  from public.invitaciones i
  join public.workspaces w on w.id = i.workspace_id
  left join auth.users u on u.id = i.invitado_por
  where i.email = public.mi_email_confirmado()
  order by i.created_at desc;
$$;

create or replace function public.aceptar_invitacion(p_id uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_ws uuid;
begin
  if v_uid is null then
    raise exception 'No has iniciado sesión' using errcode = '28000';
  end if;

  if public.mi_email_confirmado() is null then
    raise exception 'Correo no confirmado: confirma tu correo para aceptar la invitación' using errcode = '42501';
  end if;

  select workspace_id into v_ws
  from public.invitaciones
  where id = p_id and email = public.mi_email_confirmado();
  if v_ws is null then
    raise exception 'No autorizado: la invitación no existe o no es para tu correo' using errcode = '42501';
  end if;

  -- do nothing, nunca do update: degradaría a un dueño.
  insert into public.workspace_miembros (workspace_id, user_id, rol)
  values (v_ws, v_uid, 'miembro')
  on conflict do nothing;
  delete from public.invitaciones where id = p_id;
  return v_ws;
end $$;

revoke all on function public.mis_workspaces() from public, anon;
revoke all on function public.crear_workspace(text) from public, anon;
revoke all on function public.miembros_de(uuid) from public, anon;
revoke all on function public.invitar(uuid, text) from public, anon;
revoke all on function public.mis_invitaciones() from public, anon;
revoke all on function public.aceptar_invitacion(uuid) from public, anon;
grant execute on function public.mis_workspaces() to authenticated;
grant execute on function public.crear_workspace(text) to authenticated;
grant execute on function public.miembros_de(uuid) to authenticated;
grant execute on function public.invitar(uuid, text) to authenticated;
grant execute on function public.mis_invitaciones() to authenticated;
grant execute on function public.aceptar_invitacion(uuid) to authenticated;

-- 5. Productos y migración de los datos actuales ---------------------------------------------------

alter table public.productos
  add column if not exists workspace_id uuid references public.workspaces (id) on delete cascade;

do $$
declare
  v_dueno uuid;
  v_ws uuid;
  v_huerfanos boolean;
begin
  -- Solo la primera vez: después de borrar `miembros` no hay nada que migrar.
  if to_regclass('public.miembros') is null then
    return;
  end if;

  select exists (select 1 from public.productos where workspace_id is null) into v_huerfanos;
  if not (v_huerfanos or exists (select 1 from public.miembros)) then
    return;
  end if;

  -- Dueño: el usuario más antiguo, con correo confirmado, entre los correos de `miembros`.
  select u.id into v_dueno
  from auth.users u
  join public.miembros m on m.email = lower(u.email)
  where u.email_confirmed_at is not null
  order by u.created_at, u.id
  limit 1;

  if v_dueno is null then
    if v_huerfanos then
      -- Sin dueño no hay a quién asignar los productos; abortar antes de dejarlos huérfanos o perder `miembros`.
      raise exception 'Migración 0005: hay productos sin workspace y ningún correo de public.miembros tiene cuenta confirmada';
    end if;
    raise notice 'Migración 0005: ningún correo de public.miembros tiene cuenta confirmada y no hay productos; no se crea workspace';
    return;
  end if;

  insert into public.workspaces (nombre, dueno) values ('Departamento', v_dueno) returning id into v_ws;
  insert into public.workspace_miembros (workspace_id, user_id, rol) values (v_ws, v_dueno, 'dueno');

  -- Resto de `miembros` con cuenta confirmada: miembros.
  insert into public.workspace_miembros (workspace_id, user_id, rol)
  select v_ws, u.id, 'miembro'
  from auth.users u
  join public.miembros m on m.email = lower(u.email)
  where u.email_confirmed_at is not null and u.id <> v_dueno
  on conflict do nothing;

  -- Correos sin cuenta confirmada: invitaciones pendientes (las reclama quien confirme ese correo).
  insert into public.invitaciones (workspace_id, email, invitado_por)
  select v_ws, m.email, v_dueno
  from public.miembros m
  where not exists (
    select 1 from auth.users u
    where lower(u.email) = m.email and u.email_confirmed_at is not null
  )
  on conflict (workspace_id, email) do nothing;

  -- Sin tocar updated_at de los productos (el trigger lo reescribiría en todos).
  alter table public.productos disable trigger productos_updated_at;
  update public.productos set workspace_id = v_ws where workspace_id is null;
  alter table public.productos enable trigger productos_updated_at;
end $$;

alter table public.productos alter column workspace_id set not null;
create index if not exists productos_workspace_nombre_idx on public.productos (workspace_id, nombre);

-- Realtime: `productos` ya está en la publicación; las tablas nuevas no se agregan. Supabase no aplica RLS a
-- los eventos DELETE (los manda a todos los suscriptores, solo con la PK), así que el front solo recarga con ellos.

-- 6. Políticas de productos y Storage ------------------------------------------------------------
-- Hay que rehacerlas antes de borrar es_miembro(), de la que dependen.

drop policy if exists productos_miembros_all on public.productos;
drop policy if exists productos_workspace_all on public.productos;
create policy productos_workspace_all on public.productos
  for all to authenticated
  using (public.es_miembro_de(workspace_id))
  with check (public.es_miembro_de(workspace_id));

-- Bucket `productos` (lectura pública). Fotos nuevas en `<workspace_id>/<uuid>.webp`.
-- Sin política de update: la app sube con upsert: false y nunca mueve archivos, así nadie sobrescribe con
-- upsert: true ni con move().
-- Fotos heredadas en la raíz: sin política. Siguen visibles (bucket público) y, al reemplazarlas o borrar el
-- producto, quedan huérfanas. (Una política "por referencia desde un producto propio" permitiría borrar fotos
-- ajenas, porque `imagen` es texto libre.)
drop policy if exists productos_fotos_insert on storage.objects;
create policy productos_fotos_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'productos' and public.es_miembro_de(public.ws_de_ruta(name)));

drop policy if exists productos_fotos_update on storage.objects;

drop policy if exists productos_fotos_delete on storage.objects;
create policy productos_fotos_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'productos' and public.es_miembro_de(public.ws_de_ruta(name)));

-- Storage borra con `returning`: sin permiso de lectura vía API, remove() no borra nada.
drop policy if exists productos_fotos_select on storage.objects;
create policy productos_fotos_select on storage.objects
  for select to authenticated
  using (bucket_id = 'productos' and public.es_miembro_de(public.ws_de_ruta(name)));

-- 7. Fin de la lista blanca -----------------------------------------------------------------------
-- Al borrar la tabla caen también sus políticas.

drop table if exists public.miembros;
drop function if exists public.es_miembro();
