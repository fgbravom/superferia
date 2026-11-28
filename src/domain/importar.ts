import { CATEGORIAS, ETIQUETAS, type Categoria, type Etiqueta, type ProductoInput } from './tipos'

/**
 * Valida y normaliza el contenido de un JSON exportado (o escrito a mano).
 * Conserva solo los campos conocidos; lanza Error con mensaje en español si algo no calza.
 */
export function parsearImportacion(datos: unknown): ProductoInput[] {
  if (!Array.isArray(datos)) throw new Error('El archivo debe contener un arreglo de productos.')
  return datos.map((item, i) => {
    const fila = `Producto ${i + 1}`
    if (typeof item !== 'object' || item === null) throw new Error(`${fila}: formato inválido.`)
    const o = item as Record<string, unknown>

    const nombre = typeof o.nombre === 'string' ? o.nombre.trim() : ''
    if (!nombre) throw new Error(`${fila}: falta el nombre.`)

    if (!CATEGORIAS.includes(o.categoria as Categoria)) {
      throw new Error(`${fila} ("${nombre}"): categoría inválida.`)
    }

    let precio: number | null = null
    if (o.precio !== null && o.precio !== undefined) {
      if (typeof o.precio !== 'number' || !Number.isFinite(o.precio) || o.precio < 0) {
        throw new Error(`${fila} ("${nombre}"): precio inválido.`)
      }
      precio = Math.round(o.precio)
    }

    const cantidad =
      o.cantidad === null || o.cantidad === undefined || o.cantidad === ''
        ? null
        : String(o.cantidad).trim() || null

    const etiquetas = Array.isArray(o.etiquetas)
      ? ETIQUETAS.filter((e) => (o.etiquetas as unknown[]).includes(e))
      : []

    // Solo se conservan fotos con URL pública: las `idb:` viven en el navegador que exportó.
    const imagen = typeof o.imagen === 'string' && /^https?:\/\//.test(o.imagen) ? o.imagen : null

    return {
      nombre,
      categoria: o.categoria as Categoria,
      tenemos: o.tenemos === true,
      etiquetas: etiquetas as Etiqueta[],
      precio,
      cantidad,
      imagen,
    }
  })
}
