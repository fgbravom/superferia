# SuperFeria — plan

Versión web del sistema de Notion **🛒 Super & Feria** (Casa & Familia): una lista de víveres
donde cada producto se marca como "hay", "queda poco" o "falta".

## Modelo

| Notion | App (`productos`) | Tipo |
|---|---|---|
| Producto | `nombre` | text, obligatorio |
| Categorías | `categoria` | una de: Feria, Despensa, Condimentos, Refrigerados, Desechables, Limpieza, Cuidado personal, Mascotas |
| Tenemos + etiqueta "Queda poco" | `estado` | `hay` \| `poco` \| `falta` |
| Etiquetas | `etiquetas` | text[] ⊂ {Quincena} |
| Precio estimado | `precio` | entero CLP, opcional (precio de la línea completa) |
| ° | `cantidad` | text libre ("10", "3kg"), opcional |
| — | `imagen` | text, opcional: URL pública (Supabase) o `idb:<clave>` (local) |

Vistas: **Por comprar** (`estado` ≠ `hay`, agrupada por categoría, con total estimado),
**En casa** (`estado = hay`), **Todos**. Filtros por categoría, etiqueta y búsqueda (nombre y categoría).

### Modelo v2 (por qué cambió el de Notion)

- **Categorías con un solo criterio: el pasillo.** Las de Notion mezclaban tipo de producto (Alimentos),
  lugar (Feria), conservación (Refrigerados), uso (Cocina = desechables) y un cajón de sastre (Extras);
  Aseo, Higiene y Personal no tenían límites claros. El orden es el del recorrido de compra.
- **Estado en vez de `tenemos` + "Queda poco".** "Queda poco" era una etiqueta que no movía el producto de
  vista; ahora es un estado que lo pone en Por comprar, marcado como no urgente.
- **Fuera "Muy caro"**: repetía el precio. Queda solo "Quincena".
- La conversión v1 → v2 está en `src/domain/migracion.ts` (modo local e importación de respaldos viejos) y
  en `supabase/migrations/0003_estado_y_categorias.sql`, con las mismas reglas.

## Stack

Vite + React 19 + TypeScript + Tailwind 4 + lucide-react + Geist, PWA (vite-plugin-pwa), Vitest.
Datos con dos repositorios bajo la misma interfaz:

- **Local** (localStorage, semilla con los 119 productos de Notion): funciona sin backend.
- **Supabase**: se activa si existen `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
  Login con correo y contraseña, RLS por workspace (miembros e invitaciones), realtime entre dispositivos.

## Fases

1. Semilla desde Notion → `src/data/seed.json` y `supabase/seed.sql`.
2. Migración Supabase → `supabase/migrations/0001_init.sql`.
3. App: scaffold, capa de datos + pruebas, UI (vistas, filtros, alta/edición, compartir lista
   por WhatsApp, exportar/importar JSON), PWA.
4. Verificación: `npm run typecheck && npm test && npm run build` y prueba manual.
5. Backend: crear proyecto Supabase `despensa`, aplicar migración y semilla, agregar miembros,
   `.env.local`. Despliegue en Vercel (opcional).

## Rediseño (2026-11)

Mobile first sin descuidar el PC: barra lateral y atajos de teclado en escritorio, navegación inferior en el
celular; sistema de diseño con tokens OKLCH y tema claro/oscuro/sistema; fotos de productos (IndexedDB en local,
Storage en Supabase, migración `0002_imagenes.sql`); diálogos sobre `<dialog>` nativo; vista lista o cuadrícula.

Workspaces compartidos: ver docs/plan-workspaces.md
