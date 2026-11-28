-- SuperFeria: productos compartidos por el hogar.
-- Acceso: solo usuarios autenticados cuyo correo esté en public.miembros.

create table if not exists public.miembros (
  email text primary key check (email = lower(email)),
  created_at timestamptz not null default now()
);

create table if not exists public.productos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (length(trim(nombre)) > 0),
  categoria text not null check (categoria in (
    'Alimentos','Aseo','Cocina','Condimentos','Extras','Feria',
    'Higiene','Personal','Refrigerados/Congelados')),
  tenemos boolean not null default false,
  etiquetas text[] not null default '{}'
    check (etiquetas <@ array['Queda poco','Muy caro','Quincena']::text[]),
  precio integer check (precio is null or precio >= 0),
  cantidad text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists productos_categoria_idx on public.productos (categoria);

create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists productos_updated_at on public.productos;
create trigger productos_updated_at before update on public.productos
  for each row execute function public.set_updated_at();

-- security definer: la consulta a miembros no depende de las políticas de miembros.
create or replace function public.es_miembro() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.miembros
    where email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

revoke all on function public.es_miembro() from public;
grant execute on function public.es_miembro() to authenticated;

alter table public.miembros enable row level security;
alter table public.productos enable row level security;

-- Un usuario puede comprobar si él mismo es miembro (la app lo usa tras el login).
drop policy if exists miembros_self_select on public.miembros;
create policy miembros_self_select on public.miembros
  for select to authenticated
  using (email = lower(coalesce(auth.jwt() ->> 'email', '')));

drop policy if exists productos_miembros_all on public.productos;
create policy productos_miembros_all on public.productos
  for all to authenticated
  using (public.es_miembro())
  with check (public.es_miembro());

-- Realtime para sincronizar entre dispositivos.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'productos'
  ) then
    alter publication supabase_realtime add table public.productos;
  end if;
end $$;
