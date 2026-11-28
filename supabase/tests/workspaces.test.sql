-- Pruebas pgTAP de workspaces (RLS, RPC, grants y Storage). Se ejecutan con `npx supabase test db`.
--
-- Usuarios: A (confirmado, dueño), B (creado SIN confirmar y confirmado a mitad de la prueba: auth.users tiene
-- correo único, no caben dos cuentas con el mismo correo) y C (confirmado, ajeno a todo).
-- La sesión se simula con rol `authenticated` + claims del JWT; `reset role` vuelve a postgres para preparar datos.

begin;
select plan(104);

create temp table ctx (clave text primary key, id uuid not null);
grant all on ctx to public;

insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                        created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
values
  ('00000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated',
   'a@test.com', '', now(), now() - interval '2 days', now(), '{}', '{}'),
  ('00000000-0000-0000-0000-000000000000', 'b0000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated',
   'b@test.com', '', null, now() - interval '1 day', now(), '{}', '{}'),
  ('00000000-0000-0000-0000-000000000000', 'c0000000-0000-0000-0000-00000000000c', 'authenticated', 'authenticated',
   'c@test.com', '', now(), now(), now(), '{}', '{}');

-- Esquema ---------------------------------------------------------------------------------------
select hasnt_table('public', 'miembros', 'la lista blanca miembros ya no existe');
select hasnt_function('public', 'es_miembro', 'es_miembro() ya no existe');
select col_not_null('public', 'productos', 'workspace_id', 'productos.workspace_id es obligatorio');
select is(public.ws_de_ruta('a0000000-0000-0000-0000-00000000000a/foto.webp'),
          'a0000000-0000-0000-0000-00000000000a'::uuid, 'ws_de_ruta: ruta <uuid>/<archivo> da el uuid');
select is(public.ws_de_ruta('foto.webp'), null::uuid, 'ws_de_ruta: archivo en la raíz es null');
select is(public.ws_de_ruta('a0000000-0000-0000-0000-00000000000a'), null::uuid,
          'ws_de_ruta: archivo en la raíz llamado como un uuid es null');
select is(public.ws_de_ruta('a0000000-0000-0000-0000-00000000000a/x/foto.webp'), null::uuid,
          'ws_de_ruta: ruta anidada es null');
select is(public.ws_de_ruta('no-es-uuid/foto.webp'), null::uuid, 'ws_de_ruta: carpeta no uuid es null sin error de cast');

-- A crea su workspace y ve solo lo suyo -----------------------------------------------------------
reset role;
set local role authenticated;
do $$ begin perform set_config('request.jwt.claims', json_build_object('sub', 'a0000000-0000-0000-0000-00000000000a', 'role', 'authenticated', 'email', 'a@test.com')::text, true); end $$;
select lives_ok($$select public.crear_workspace('  Casa de A ')$$, 'A crea un workspace');
reset role;
insert into ctx select 'WA', id from public.workspaces where nombre = 'Casa de A';
select is((select count(*) from ctx where clave = 'WA'), 1::bigint, 'el nombre se guarda sin espacios sobrantes');
reset role;
set local role authenticated;
do $$ begin perform set_config('request.jwt.claims', json_build_object('sub', 'a0000000-0000-0000-0000-00000000000a', 'role', 'authenticated', 'email', 'a@test.com')::text, true); end $$;
select is((select rol from public.mis_workspaces()), 'dueno', 'A es dueño de su workspace');
select lives_ok($$insert into public.productos (nombre, categoria, workspace_id) values
  ('P1', 'Despensa', (select id from ctx where clave = 'WA')),
  ('P2', 'Despensa', (select id from ctx where clave = 'WA'))$$, 'A inserta productos en su workspace');
reset role;
set local role authenticated;
do $$ begin perform set_config('request.jwt.claims', json_build_object('sub', 'c0000000-0000-0000-0000-00000000000c', 'role', 'authenticated', 'email', 'c@test.com')::text, true); end $$;
select lives_ok($$select public.crear_workspace('Casa de C')$$, 'C crea su workspace');
reset role;
insert into ctx select 'WC', id from public.workspaces where nombre = 'Casa de C';
reset role;
set local role authenticated;
do $$ begin perform set_config('request.jwt.claims', json_build_object('sub', 'c0000000-0000-0000-0000-00000000000c', 'role', 'authenticated', 'email', 'c@test.com')::text, true); end $$;
select lives_ok($$insert into public.productos (nombre, categoria, workspace_id)
  values ('PC', 'Despensa', (select id from ctx where clave = 'WC'))$$, 'C inserta un producto en su workspace');
reset role;
set local role authenticated;
do $$ begin perform set_config('request.jwt.claims', json_build_object('sub', 'a0000000-0000-0000-0000-00000000000a', 'role', 'authenticated', 'email', 'a@test.com')::text, true); end $$;
select is((select count(*) from public.productos), 2::bigint, 'A ve solo los productos de su workspace');
select is((select count(*) from public.workspaces), 1::bigint, 'A ve solo su workspace');
select is((select count(*) from public.workspace_miembros), 1::bigint, 'A ve solo las membresías de su workspace');
select throws_ok($$select public.crear_workspace('   ')$$, 'P0001',
  'Nombre de workspace inválido (1 a 60 caracteres)', 'nombre vacío es inválido');
select throws_ok($$select public.crear_workspace(repeat('x', 61))$$, 'P0001',
  'Nombre de workspace inválido (1 a 60 caracteres)', 'nombre de más de 60 caracteres es inválido');
reset role;
set local role authenticated;
do $$ begin perform set_config('request.jwt.claims', json_build_object('role', 'authenticated')::text, true); end $$;
select throws_ok($$select public.crear_workspace('Sin sesión')$$, '28000',
  'No has iniciado sesión', 'sin sesión no se crea un workspace');

-- B sin confirmar no puede nada -------------------------------------------------------------------
reset role;
set local role authenticated;
do $$ begin perform set_config('request.jwt.claims', json_build_object('sub', 'b0000000-0000-0000-0000-00000000000b', 'role', 'authenticated', 'email', 'b@test.com')::text, true); end $$;
select throws_ok($$select public.crear_workspace('Casa de B')$$, '42501',
  'Correo no confirmado: confirma tu correo para crear un workspace', 'B sin confirmar no puede crear workspaces');
select is((select count(*) from public.productos), 0::bigint, 'B no ve productos de A');
select is((select count(*) from public.workspaces), 0::bigint, 'B no ve workspaces ajenos');
select is((select count(*) from public.mis_workspaces()), 0::bigint, 'B no tiene workspaces');
select throws_ok($$insert into public.productos (nombre, categoria, workspace_id)
  values ('Intruso', 'Despensa', (select id from ctx where clave = 'WA'))$$, '42501', null,
  'B no puede insertar productos en el workspace de A');
select throws_ok($$select * from public.miembros_de((select id from ctx where clave = 'WA'))$$, '42501',
  'No autorizado: no eres miembro de este workspace', 'B no lista los miembros de un workspace ajeno');
select throws_ok($$select public.invitar((select id from ctx where clave = 'WA'), 'x@test.com')$$, '42501',
  'No autorizado: solo el dueño puede invitar', 'B no invita a un workspace ajeno');

-- A invita al correo de B --------------------------------------------------------------------------
reset role;
set local role authenticated;
do $$ begin perform set_config('request.jwt.claims', json_build_object('sub', 'a0000000-0000-0000-0000-00000000000a', 'role', 'authenticated', 'email', 'a@test.com')::text, true); end $$;
select lives_ok($$select public.invitar((select id from ctx where clave = 'WA'), '  B@Test.COM ')$$,
  'A invita al correo de B (se normaliza)');
select lives_ok($$select public.invitar((select id from ctx where clave = 'WA'), 'b@test.com')$$,
  'invitar dos veces devuelve la invitación existente');
select is((select count(*) from public.invitaciones where email = 'b@test.com'), 1::bigint,
  'no se duplica la invitación');
select throws_ok($$select public.invitar((select id from ctx where clave = 'WA'), 'a@test.com')$$, 'P0001',
  'No puedes invitar a tu propio correo', 'A no puede invitar a su propio correo');
select throws_ok($$select public.invitar((select id from ctx where clave = 'WA'), 'no-es-correo')$$, 'P0001',
  'Correo inválido', 'correo inválido');
reset role;
insert into ctx select 'INV', id from public.invitaciones where email = 'b@test.com';

-- B sin confirmar no ve ni acepta -------------------------------------------------------------------
reset role;
set local role authenticated;
do $$ begin perform set_config('request.jwt.claims', json_build_object('sub', 'b0000000-0000-0000-0000-00000000000b', 'role', 'authenticated', 'email', 'b@test.com')::text, true); end $$;
select is((select count(*) from public.mis_invitaciones()), 0::bigint, 'B sin confirmar no ve la invitación (RPC)');
select is((select count(*) from public.invitaciones), 0::bigint, 'B sin confirmar no ve la invitación (tabla)');
select throws_ok($$select public.aceptar_invitacion((select id from ctx where clave = 'INV'))$$, '42501',
  'Correo no confirmado: confirma tu correo para aceptar la invitación', 'B sin confirmar no acepta la invitación');

-- Se confirma B: acepta y trabaja -------------------------------------------------------------------
reset role;
update auth.users set email_confirmed_at = now() where id = 'b0000000-0000-0000-0000-00000000000b';
reset role;
set local role authenticated;
do $$ begin perform set_config('request.jwt.claims', json_build_object('sub', 'b0000000-0000-0000-0000-00000000000b', 'role', 'authenticated', 'email', 'b@test.com')::text, true); end $$;
select is((select count(*) from public.mis_invitaciones()), 1::bigint, 'B confirmado ve su invitación');
select is((select workspace_nombre || ' / ' || invitado_por_email from public.mis_invitaciones()),
  'Casa de A / a@test.com', 'la invitación trae el workspace y quién invita');
select is((select count(*) from public.invitaciones), 1::bigint, 'B confirmado lee su invitación en la tabla');
select is(public.aceptar_invitacion((select id from ctx where clave = 'INV')),
  (select id from ctx where clave = 'WA'), 'B acepta y recibe el id del workspace');
select is((select count(*) from public.productos), 2::bigint, 'B lee los productos de A');
select lives_ok($$insert into public.productos (nombre, categoria, workspace_id)
  values ('P3', 'Despensa', (select id from ctx where clave = 'WA'))$$, 'B inserta productos en el workspace');
select lives_ok($$update public.productos set precio = 100 where nombre = 'P1'$$, 'B edita productos del workspace');
select is((select count(*) from public.productos), 3::bigint, 'B ve los 3 productos');
select is((select count(*) from public.miembros_de((select id from ctx where clave = 'WA'))), 2::bigint,
  'miembros_de lista a los dos miembros');
select is((select rol from public.miembros_de((select id from ctx where clave = 'WA')) where email = 'b@test.com'),
  'miembro', 'B entra con rol miembro');
select throws_ok($$select public.aceptar_invitacion((select id from ctx where clave = 'INV'))$$, '42501',
  'No autorizado: la invitación no existe o no es para tu correo', 'aceptar dos veces falla');
select is((select count(*) from public.invitaciones), 0::bigint, 'la invitación aceptada se borra');
reset role;
select is((select count(*) from public.workspace_miembros where workspace_id = (select id from ctx where clave = 'WA')),
  2::bigint, 'aceptar dos veces no duplica la membresía');
-- Una invitación al correo del propio dueño no lo degrada (on conflict do nothing).
insert into public.invitaciones (workspace_id, email, invitado_por)
values ((select id from ctx where clave = 'WA'), 'a@test.com', 'b0000000-0000-0000-0000-00000000000b');
reset role;
set local role authenticated;
do $$ begin perform set_config('request.jwt.claims', json_build_object('sub', 'a0000000-0000-0000-0000-00000000000a', 'role', 'authenticated', 'email', 'a@test.com')::text, true); end $$;
select lives_ok($$select public.aceptar_invitacion((select id from public.invitaciones where email = 'a@test.com'))$$,
  'el dueño acepta una invitación a su propio correo');
reset role;
select is((select rol from public.workspace_miembros where user_id = 'a0000000-0000-0000-0000-00000000000a'
  and workspace_id = (select id from ctx where clave = 'WA')), 'dueno', 'aceptar no degrada al dueño');
reset role;
set local role authenticated;
do $$ begin perform set_config('request.jwt.claims', json_build_object('sub', 'a0000000-0000-0000-0000-00000000000a', 'role', 'authenticated', 'email', 'a@test.com')::text, true); end $$;
select throws_ok($$select public.invitar((select id from ctx where clave = 'WA'), 'b@test.com')$$, 'P0001',
  'Ya es miembro de este workspace', 'no se invita a quien ya es miembro');

-- B (miembro) no administra ---------------------------------------------------------------------------
reset role;
set local role authenticated;
do $$ begin perform set_config('request.jwt.claims', json_build_object('sub', 'b0000000-0000-0000-0000-00000000000b', 'role', 'authenticated', 'email', 'b@test.com')::text, true); end $$;
select throws_ok($$select public.invitar((select id from ctx where clave = 'WA'), 'z@test.com')$$, '42501',
  'No autorizado: solo el dueño puede invitar', 'B no invita');
select is_empty($$update public.workspaces set nombre = 'Hackeado' returning 1$$, 'B no renombra el workspace');
select is_empty($$delete from public.workspaces returning 1$$, 'B no elimina el workspace');
select is_empty($$delete from public.workspace_miembros where user_id = 'a0000000-0000-0000-0000-00000000000a'
  returning 1$$, 'B no quita a A');
select throws_ok($$update public.workspaces set dueno = 'b0000000-0000-0000-0000-00000000000b'$$, '42501', null,
  'B no cambia el dueño (grant por columna)');
select throws_ok($$update public.workspace_miembros set rol = 'dueno'
  where user_id = 'b0000000-0000-0000-0000-00000000000b'$$, '42501', null, 'B no se asciende a dueño');
select throws_ok($$insert into public.workspace_miembros (workspace_id, user_id, rol)
  values ((select id from ctx where clave = 'WA'), 'c0000000-0000-0000-0000-00000000000c', 'miembro')$$, '42501', null,
  'nadie inserta membresías directamente');
select throws_ok($$insert into public.invitaciones (workspace_id, email, invitado_por)
  values ((select id from ctx where clave = 'WA'), 'z@test.com', 'b0000000-0000-0000-0000-00000000000b')$$, '42501', null,
  'nadie inserta invitaciones directamente');
select throws_ok($$insert into public.workspaces (nombre, dueno)
  values ('Directo', 'b0000000-0000-0000-0000-00000000000b')$$, '42501', null,
  'nadie inserta workspaces directamente');
reset role;
select is((select nombre from public.workspaces where id = (select id from ctx where clave = 'WA')), 'Casa de A',
  'el workspace de A sigue intacto');

-- A (dueño) -------------------------------------------------------------------------------------------
reset role;
set local role authenticated;
do $$ begin perform set_config('request.jwt.claims', json_build_object('sub', 'a0000000-0000-0000-0000-00000000000a', 'role', 'authenticated', 'email', 'a@test.com')::text, true); end $$;
select is_empty($$delete from public.workspace_miembros where user_id = 'a0000000-0000-0000-0000-00000000000a'
  returning 1$$, 'el dueño no puede salir');
select throws_ok($$update public.workspaces set dueno = 'b0000000-0000-0000-0000-00000000000b'$$, '42501', null,
  'el dueño no puede cambiar dueno');
select throws_ok($$update public.workspaces set nombre = repeat('x', 61)$$, '23514', null,
  'renombrar respeta el largo máximo');
select lives_ok($$update public.workspaces set nombre = 'Departamento A'
  where id = (select id from ctx where clave = 'WA')$$, 'el dueño renombra');

-- Un delete de B filtrado por workspace no toca otro workspace -----------------------------------------
reset role;
set local role authenticated;
do $$ begin perform set_config('request.jwt.claims', json_build_object('sub', 'b0000000-0000-0000-0000-00000000000b', 'role', 'authenticated', 'email', 'b@test.com')::text, true); end $$;
select lives_ok($$select public.crear_workspace('Casa de B')$$, 'B confirmado crea su workspace');
reset role;
insert into ctx select 'WB', id from public.workspaces where nombre = 'Casa de B';
reset role;
set local role authenticated;
do $$ begin perform set_config('request.jwt.claims', json_build_object('sub', 'b0000000-0000-0000-0000-00000000000b', 'role', 'authenticated', 'email', 'b@test.com')::text, true); end $$;
select lives_ok($$insert into public.productos (nombre, categoria, workspace_id)
  values ('PB', 'Despensa', (select id from ctx where clave = 'WB'))$$, 'B inserta en su workspace');
select lives_ok($$delete from public.productos where workspace_id = (select id from ctx where clave = 'WB')$$,
  'B borra los productos de su workspace');
select is((select count(*) from public.productos where workspace_id = (select id from ctx where clave = 'WA')),
  3::bigint, 'el delete filtrado de B no tocó los productos de A');
select is((select count(*) from public.productos where workspace_id = (select id from ctx where clave = 'WB')),
  0::bigint, 'el delete filtrado de B vació su workspace');

-- Storage ---------------------------------------------------------------------------------------------
reset role;
set local storage.allow_delete_query = 'true';
reset role;
set local role authenticated;
do $$ begin perform set_config('request.jwt.claims', json_build_object('sub', 'a0000000-0000-0000-0000-00000000000a', 'role', 'authenticated', 'email', 'a@test.com')::text, true); end $$;
select lives_ok($$insert into storage.objects (bucket_id, name)
  values ('productos', (select id from ctx where clave = 'WA') || '/f1.webp')$$, 'A sube a la carpeta de su workspace');
reset role;
set local role authenticated;
do $$ begin perform set_config('request.jwt.claims', json_build_object('sub', 'b0000000-0000-0000-0000-00000000000b', 'role', 'authenticated', 'email', 'b@test.com')::text, true); end $$;
select lives_ok($$insert into storage.objects (bucket_id, name)
  values ('productos', (select id from ctx where clave = 'WA') || '/f2.webp')$$, 'B, miembro, sube a la carpeta del workspace');
reset role;
set local role authenticated;
do $$ begin perform set_config('request.jwt.claims', json_build_object('sub', 'c0000000-0000-0000-0000-00000000000c', 'role', 'authenticated', 'email', 'c@test.com')::text, true); end $$;
select throws_ok($$insert into storage.objects (bucket_id, name)
  values ('productos', (select id from ctx where clave = 'WA') || '/f3.webp')$$, '42501', null,
  'C no sube a la carpeta de un workspace ajeno');
reset role;
set local role authenticated;
do $$ begin perform set_config('request.jwt.claims', json_build_object('sub', 'a0000000-0000-0000-0000-00000000000a', 'role', 'authenticated', 'email', 'a@test.com')::text, true); end $$;
select throws_ok($$insert into storage.objects (bucket_id, name) values ('productos', 'foto.webp')$$, '42501', null,
  'nadie sube a la raíz del bucket');
select throws_ok($$insert into storage.objects (bucket_id, name)
  values ('productos', (select id from ctx where clave = 'WA')::text)$$, '42501', null,
  'un archivo en la raíz llamado como un uuid no cuenta');
select throws_ok($$insert into storage.objects (bucket_id, name)
  values ('productos', (select id from ctx where clave = 'WA') || '/sub/f.webp')$$, '42501', null,
  'no se sube a subcarpetas');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('productos', 'no-uuid/f.webp')$$, '42501', null,
  'una carpeta que no es uuid se rechaza sin error de cast');
select throws_ok($$insert into storage.objects (bucket_id, name)
  values ('productos', (select id from ctx where clave = 'WC') || '/f.webp')$$, '42501', null,
  'A no sube a la carpeta del workspace de C');
select is((select count(*) from storage.objects where bucket_id = 'productos'), 2::bigint,
  'A ve las fotos de su workspace');
reset role;
set local role authenticated;
do $$ begin perform set_config('request.jwt.claims', json_build_object('sub', 'c0000000-0000-0000-0000-00000000000c', 'role', 'authenticated', 'email', 'c@test.com')::text, true); end $$;
select is((select count(*) from storage.objects where bucket_id = 'productos'), 0::bigint,
  'C no ve las fotos de un workspace ajeno');
select is_empty($$delete from storage.objects where bucket_id = 'productos' returning 1$$,
  'C no borra fotos ajenas');
reset role;
set local role authenticated;
do $$ begin perform set_config('request.jwt.claims', json_build_object('sub', 'a0000000-0000-0000-0000-00000000000a', 'role', 'authenticated', 'email', 'a@test.com')::text, true); end $$;
select is_empty($$update storage.objects set name = name || 'x' where bucket_id = 'productos' returning 1$$,
  'update en Storage siempre falla (A)');
reset role;
set local role authenticated;
do $$ begin perform set_config('request.jwt.claims', json_build_object('sub', 'b0000000-0000-0000-0000-00000000000b', 'role', 'authenticated', 'email', 'b@test.com')::text, true); end $$;
select is_empty($$update storage.objects set name = name || 'x' where bucket_id = 'productos' returning 1$$,
  'update en Storage siempre falla (B)');
reset role;
set local role authenticated;
do $$ begin perform set_config('request.jwt.claims', json_build_object('sub', 'a0000000-0000-0000-0000-00000000000a', 'role', 'authenticated', 'email', 'a@test.com')::text, true); end $$;
select lives_ok($$delete from storage.objects where name = (select id from ctx where clave = 'WA') || '/f1.webp'$$,
  'A borra una foto de su workspace');
select is((select count(*) from storage.objects where bucket_id = 'productos'), 1::bigint, 'la foto se borró');
reset role;
insert into storage.objects (bucket_id, name) values ('productos', 'legacy.webp');
reset role;
set local role authenticated;
do $$ begin perform set_config('request.jwt.claims', json_build_object('sub', 'a0000000-0000-0000-0000-00000000000a', 'role', 'authenticated', 'email', 'a@test.com')::text, true); end $$;
select is_empty($$select 1 from storage.objects where name = 'legacy.webp'$$, 'las fotos de la raíz no se leen por API');
select is_empty($$delete from storage.objects where name = 'legacy.webp' returning 1$$, 'las fotos de la raíz no se borran');

-- Salir y quitar ---------------------------------------------------------------------------------------
reset role;
set local role authenticated;
do $$ begin perform set_config('request.jwt.claims', json_build_object('sub', 'a0000000-0000-0000-0000-00000000000a', 'role', 'authenticated', 'email', 'a@test.com')::text, true); end $$;
select lives_ok($$delete from public.workspace_miembros where user_id = 'b0000000-0000-0000-0000-00000000000b'
  and workspace_id = (select id from ctx where clave = 'WA')$$, 'el dueño quita a un miembro');
reset role;
set local role authenticated;
do $$ begin perform set_config('request.jwt.claims', json_build_object('sub', 'b0000000-0000-0000-0000-00000000000b', 'role', 'authenticated', 'email', 'b@test.com')::text, true); end $$;
select is((select count(*) from public.productos where workspace_id = (select id from ctx where clave = 'WA')),
  0::bigint, 'B quitado ya no ve los productos del workspace');
reset role;
set local role authenticated;
do $$ begin perform set_config('request.jwt.claims', json_build_object('sub', 'a0000000-0000-0000-0000-00000000000a', 'role', 'authenticated', 'email', 'a@test.com')::text, true); end $$;
select lives_ok($$select public.invitar((select id from ctx where clave = 'WA'), 'b@test.com')$$, 'A invita de nuevo a B');
reset role;
set local role authenticated;
do $$ begin perform set_config('request.jwt.claims', json_build_object('sub', 'b0000000-0000-0000-0000-00000000000b', 'role', 'authenticated', 'email', 'b@test.com')::text, true); end $$;
select lives_ok($$select public.aceptar_invitacion((select id from public.invitaciones
  where workspace_id = (select id from ctx where clave = 'WA')))$$, 'B vuelve a aceptar');
select lives_ok($$delete from public.workspace_miembros where user_id = 'b0000000-0000-0000-0000-00000000000b'
  and workspace_id = (select id from ctx where clave = 'WA')$$, 'B sale del workspace');
reset role;
select is((select count(*) from public.workspace_miembros where workspace_id = (select id from ctx where clave = 'WA')),
  1::bigint, 'queda solo el dueño');

-- Límite de workspaces propios ---------------------------------------------------------------------------
reset role;
set local role authenticated;
do $$ begin perform set_config('request.jwt.claims', json_build_object('sub', 'a0000000-0000-0000-0000-00000000000a', 'role', 'authenticated', 'email', 'a@test.com')::text, true); end $$;
select lives_ok($$select count(public.crear_workspace('Extra ' || i)) from generate_series(1, 9) i$$, 'A llega a 10 workspaces propios');
select throws_ok($$select public.crear_workspace('Uno más')$$, 'P0001',
  'Limite de workspaces alcanzado (maximo 10 por usuario)', 'el undécimo workspace se rechaza');

-- anon no lee nada ---------------------------------------------------------------------------------------
reset role;
set local role anon;
do $$ begin perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true); end $$;
select throws_ok($$select * from public.workspaces$$, '42501', null, 'anon no lee workspaces');
select throws_ok($$select * from public.workspace_miembros$$, '42501', null, 'anon no lee workspace_miembros');
select throws_ok($$select * from public.invitaciones$$, '42501', null, 'anon no lee invitaciones');
select is((select count(*) from public.productos), 0::bigint, 'anon no lee productos');
select throws_ok($$select * from public.mis_workspaces()$$, '42501', null, 'anon no ejecuta las RPC');
select throws_ok($$select public.es_miembro_de('a0000000-0000-0000-0000-00000000000a')$$, '42501', null,
  'anon no ejecuta las funciones auxiliares');

-- Eliminar el workspace cae en cascada ----------------------------------------------------------------------
reset role;
set local role authenticated;
do $$ begin perform set_config('request.jwt.claims', json_build_object('sub', 'a0000000-0000-0000-0000-00000000000a', 'role', 'authenticated', 'email', 'a@test.com')::text, true); end $$;
select lives_ok($$delete from public.workspaces where id = (select id from ctx where clave = 'WA')$$,
  'el dueño elimina el workspace');
reset role;
select is((select count(*) from public.productos where workspace_id = (select id from ctx where clave = 'WA')),
  0::bigint, 'los productos caen en cascada');
select is((select count(*) from public.workspace_miembros where workspace_id = (select id from ctx where clave = 'WA')),
  0::bigint, 'las membresías caen en cascada');

select * from finish();
rollback;
