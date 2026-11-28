import {
  CATEGORIAS,
  type Categoria,
  type Estado,
  type Etiqueta,
  type Filtros,
  type GrupoCategoria,
  type Producto,
  type Vista,
} from './tipos'

/** Lo mínimo que miran los filtros: sirve también para un producto que aún no se guarda. */
export type Filtrable = Pick<Producto, 'nombre' | 'categoria' | 'estado' | 'etiquetas'>

/** Minúsculas y sin tildes, para comparar texto. */
export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .trim()
}

/** Por comprar = lo que falta y lo que queda poco. En casa = lo que hay. */
export function estaEnVista(estado: Estado, vista: Vista): boolean {
  if (vista === 'por-comprar') return estado !== 'hay'
  if (vista === 'en-casa') return estado === 'hay'
  return true
}

/** La vista donde aparece un producto con ese estado (para "Ver" tras guardarlo fuera de la vista actual). */
export function vistaDe(estado: Estado): Exclude<Vista, 'todos'> {
  return estado === 'hay' ? 'en-casa' : 'por-comprar'
}

/** Busca en el nombre y en la categoría ("feria" muestra toda la feria). */
export function coincideBusqueda(p: Pick<Producto, 'nombre' | 'categoria'>, consulta: string): boolean {
  const q = normalizar(consulta)
  return !q || normalizar(p.nombre).includes(q) || normalizar(p.categoria).includes(q)
}

export function cumpleFiltros(p: Filtrable, f: Filtros): boolean {
  return (
    estaEnVista(p.estado, f.vista) &&
    (f.categoria === null || p.categoria === f.categoria) &&
    (f.etiqueta === null || p.etiquetas.includes(f.etiqueta)) &&
    coincideBusqueda(p, f.busqueda)
  )
}

export function filtrarPorVista<T extends Filtrable>(productos: T[], vista: Vista): T[] {
  return productos.filter((p) => estaEnVista(p.estado, vista))
}

export function filtrarPorCategoria<T extends Filtrable>(productos: T[], categoria: Categoria | null): T[] {
  return categoria ? productos.filter((p) => p.categoria === categoria) : productos
}

export function filtrarPorEtiqueta<T extends Filtrable>(productos: T[], etiqueta: Etiqueta | null): T[] {
  return etiqueta ? productos.filter((p) => p.etiquetas.includes(etiqueta)) : productos
}

export function buscar<T extends Filtrable>(productos: T[], consulta: string): T[] {
  return productos.filter((p) => coincideBusqueda(p, consulta))
}

export function filtrarProductos<T extends Filtrable>(productos: T[], filtros: Filtros): T[] {
  return productos.filter((p) => cumpleFiltros(p, filtros))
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
