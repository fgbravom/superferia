// Orden fijo de las categorías (el mismo de Notion).
export const CATEGORIAS = [
  'Alimentos',
  'Aseo',
  'Cocina',
  'Condimentos',
  'Extras',
  'Feria',
  'Higiene',
  'Personal',
  'Refrigerados/Congelados',
] as const
export type Categoria = (typeof CATEGORIAS)[number]

export const ETIQUETAS = ['Queda poco', 'Muy caro', 'Quincena'] as const
export type Etiqueta = (typeof ETIQUETAS)[number]

export interface Producto {
  id: string
  nombre: string
  categoria: Categoria
  tenemos: boolean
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
