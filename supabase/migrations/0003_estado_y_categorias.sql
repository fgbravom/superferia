-- Modelo v2: estado de stock en vez de `tenemos` y categorías por pasillo.
--
--  * `estado` ('hay' | 'poco' | 'falta') reemplaza a `tenemos` + la etiqueta "Queda poco".
--  * Las categorías pasan a un solo criterio (dónde se compra), en el orden del recorrido.
--  * Etiquetas: queda solo "Quincena" ("Muy caro" repetía el precio).
--
-- Mismas reglas que src/domain/migracion.ts: si cambias una, cambia la otra.
-- Rompe a los clientes viejos (escriben `tenemos`): publicar el front junto con esta migración.

-- Se puede ejecutar más de una vez (por ejemplo, pegándola de nuevo en el SQL Editor).

-- 1. Estado ------------------------------------------------------------------------------------

alter table public.productos
  add column if not exists estado text not null default 'falta';

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'productos' and column_name = 'tenemos'
  ) then
    update public.productos
    set estado = case
      when 'Queda poco' = any(etiquetas) then 'poco'
      when tenemos then 'hay'
      else 'falta'
    end;
    alter table public.productos drop column tenemos;
  end if;
end $$;

alter table public.productos drop constraint if exists productos_estado_check;
alter table public.productos
  add constraint productos_estado_check check (estado in ('hay', 'poco', 'falta'));

-- 2. Etiquetas ---------------------------------------------------------------------------------

alter table public.productos drop constraint if exists productos_etiquetas_check;

update public.productos
set etiquetas = array(select e from unnest(etiquetas) as e where e = 'Quincena');

alter table public.productos
  add constraint productos_etiquetas_check check (etiquetas <@ array['Quincena']::text[]);

-- 3. Categorías --------------------------------------------------------------------------------

alter table public.productos drop constraint if exists productos_categoria_check;

-- Primero las excepciones por nombre (minúsculas y sin tildes, como normalizar() en TS);
-- después el mapeo general de cada categoría v1.
with v1 as (
  select id, categoria,
         lower(translate(trim(nombre), 'ÁÉÍÓÚÜÑáéíóúüñ', 'AEIOUUNaeiouun')) as clave
  from public.productos
  where categoria in ('Alimentos', 'Aseo', 'Cocina', 'Condimentos', 'Extras', 'Feria',
                      'Higiene', 'Personal', 'Refrigerados/Congelados')
)
update public.productos p
set categoria = case
  when v1.clave = 'paltas' then 'Feria'
  when v1.clave in ('ketchup', 'mayo', 'mostaza') then 'Condimentos'
  when v1.clave = 'papel higienico dyl' then 'Desechables'
  when v1.clave in ('comida moka bravery otto', 'panales moca 2', 'shampoo moca') then 'Mascotas'
  when v1.categoria in ('Alimentos', 'Extras') then 'Despensa'
  when v1.categoria = 'Aseo' then 'Limpieza'
  when v1.categoria = 'Cocina' then 'Desechables'
  when v1.categoria in ('Higiene', 'Personal') then 'Cuidado personal'
  when v1.categoria = 'Refrigerados/Congelados' then 'Refrigerados'
  else v1.categoria -- Condimentos y Feria se mantienen
end
from v1
where p.id = v1.id;

alter table public.productos
  add constraint productos_categoria_check check (categoria in (
    'Feria', 'Despensa', 'Condimentos', 'Refrigerados',
    'Desechables', 'Limpieza', 'Cuidado personal', 'Mascotas'));
