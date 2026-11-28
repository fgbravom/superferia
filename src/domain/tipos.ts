/**
 * Categorías: un solo criterio, el pasillo donde se compra. El orden es el del recorrido
 * (feria → supermercado → aseo), y es el mismo en que se agrupa la lista.
 */
export const CATEGORIAS = [
  'Feria',
  'Despensa',
  'Condimentos',
  'Refrigerados',
  'Desechables',
  'Limpieza',
  'Cuidado personal',
  'Mascotas',
] as const
export type Categoria = (typeof CATEGORIAS)[number]

/**
 * Cuánto queda en casa. `poco` cuenta como por comprar (no urgente) y se marca en la lista.
 * Reemplaza al antiguo `tenemos` + etiqueta "Queda poco".
 */
export const ESTADOS = ['hay', 'poco', 'falta'] as const
export type Estado = (typeof ESTADOS)[number]

/** Etiquetas: atributos opcionales que no dependen del stock ni del precio. */
export const ETIQUETAS = ['Quincena'] as const
export type Etiqueta = (typeof ETIQUETAS)[number]

export interface Producto {
  id: string
  nombre: string
  categoria: Categoria
  estado: Estado
  etiquetas: Etiqueta[]
  /** Precio estimado en CLP de la línea completa (no unitario). */
  precio: number | null
  /** Texto libre: "10", "3kg". */
  cantidad: string | null
  /** Referencia a la foto: URL pública (Supabase o importada) o `idb:<clave>` (modo local). */
  imagen: string | null
  created_at: string
  updated_at: string
}

export type ProductoInput = Omit<Producto, 'id' | 'created_at' | 'updated_at'>
export type ProductoPatch = Partial<ProductoInput>

export type Vista = 'por-comprar' | 'en-casa' | 'todos'

export type Disposicion = 'lista' | 'cuadricula'

export interface Filtros {
  vista: Vista
  categoria: Categoria | null
  etiqueta: Etiqueta | null
  busqueda: string
}

export interface GrupoCategoria {
  categoria: Categoria
  productos: Producto[]
}
