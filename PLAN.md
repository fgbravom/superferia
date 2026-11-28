# Despensa — plan

Versión web del sistema de Notion **🛒 Super & Feria** (Casa & Familia): una lista de víveres
donde cada producto se marca como "tenemos" o "por comprar".

## Modelo (de Notion)

| Notion | App (`productos`) | Tipo |
|---|---|---|
| Producto | `nombre` | text, obligatorio |
| Categorías | `categoria` | una de: Alimentos, Aseo, Cocina, Condimentos, Extras, Feria, Higiene, Personal, Refrigerados/Congelados |
| Tenemos | `tenemos` | boolean |
| Etiquetas | `etiquetas` | text[] ⊂ {Queda poco, Muy caro, Quincena} |
| Precio estimado | `precio` | entero CLP, opcional (precio de la línea completa) |
| ° | `cantidad` | text libre ("10", "3kg"), opcional |

Vistas: **Por comprar** (`tenemos = false`, agrupada por categoría, con total estimado),
**En casa** (`tenemos = true`), **Todos**. Filtros por categoría, etiqueta y búsqueda.

## Stack

Vite + React 19 + TypeScript + Tailwind 3.4 + lucide-react, PWA (vite-plugin-pwa), Vitest.
Datos con dos repositorios bajo la misma interfaz:

- **Local** (localStorage, semilla con los 119 productos de Notion): funciona sin backend.
- **Supabase**: se activa si existen `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
  Login con correo y contraseña, RLS con lista blanca `miembros`, realtime entre dispositivos.

## Fases

1. Semilla desde Notion → `src/data/seed.json` y `supabase/seed.sql`.
2. Migración Supabase → `supabase/migrations/0001_init.sql`.
3. App: scaffold, capa de datos + pruebas, UI (vistas, filtros, alta/edición, compartir lista
   por WhatsApp, exportar/importar JSON), PWA.
4. Verificación: `npm run typecheck && npm test && npm run build` y prueba manual.
5. Backend: crear proyecto Supabase `despensa`, aplicar migración y semilla, agregar miembros,
   `.env.local`. Despliegue en Vercel (opcional).
