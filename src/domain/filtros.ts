import {
  CATEGORIAS,
  type Categoria,
  type Etiqueta,
  type Filtros,
  type GrupoCategoria,
  type Producto,
  type Vista,
} from './tipos'

/** Minúsculas y sin tildes, para comparar texto. */
export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .trim()
}

export function filtrarPorVista(productos: Producto[], vista: Vista): Producto[] {
  if (vista === 'por-comprar') return productos.filter((p) => !p.tenemos)
  if (vista === 'en-casa') return productos.filter((p) => p.tenemos)
  return productos
}

export function filtrarPorCategoria(productos: Producto[], categoria: Categoria | null): Producto[] {
  return categoria ? productos.filter((p) => p.categoria === categoria) : productos
}

export function filtrarPorEtiqueta(productos: Producto[], etiqueta: Etiqueta | null): Producto[] {
  return etiqueta ? productos.filter((p) => p.etiquetas.includes(etiqueta)) : productos
}

export function buscar(productos: Producto[], consulta: string): Producto[] {
  const q = normalizar(consulta)
  if (!q) return productos
  return productos.filter((p) => normalizar(p.nombre).includes(q))
}

export function filtrarProductos(productos: Producto[], filtros: Filtros): Producto[] {
  return buscar(
    filtrarPorEtiqueta(filtrarPorCategoria(filtrarPorVista(productos, filtros.vista), filtros.categoria), filtros.etiqueta),
    filtros.busqueda,
  )
}

export function compararPorNombre(a: Producto, b: Producto): number {
  return a.nombre.localeCompare(b.nombre, 'es')
}

/** Agrupa en el orden fijo de categorías, con los productos ordenados por nombre. Omite grupos vacíos. */
export function agruparPorCategoria(productos: Producto[]): GrupoCategoria[] {
  return CATEGORIAS.map((categoria) => ({
    categoria,
    productos: productos.filter((p) => p.categoria === categoria).sort(compararPorNombre),
  })).filter((g) => g.productos.length > 0)
}

/** Suma de los precios no nulos (cada precio ya es el de la línea completa). */
export function totalEstimado(productos: Producto[]): number {
  return productos.reduce((suma, p) => suma + (p.precio ?? 0), 0)
}
