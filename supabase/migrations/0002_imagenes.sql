-- Fotos de productos: columna `imagen` (URL pública) y bucket de Storage `productos`.
-- Lectura pública (las rutas son UUID no adivinables); subir, cambiar y borrar solo miembros.

alter table public.productos add column if not exists imagen text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('productos', 'productos', true, 2097152, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists productos_fotos_insert on storage.objects;
create policy productos_fotos_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'productos' and public.es_miembro());

drop policy if exists productos_fotos_update on storage.objects;
create policy productos_fotos_update on storage.objects
  for update to authenticated
  using (bucket_id = 'productos' and public.es_miembro())
  with check (bucket_id = 'productos' and public.es_miembro());

drop policy if exists productos_fotos_delete on storage.objects;
create policy productos_fotos_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'productos' and public.es_miembro());

-- Storage borra con `returning`: sin permiso de lectura vía API, remove() no borra nada.
drop policy if exists productos_fotos_select on storage.objects;
create policy productos_fotos_select on storage.objects
  for select to authenticated
  using (bucket_id = 'productos' and public.es_miembro());
