import { categoriaDe, estadoDe, etiquetasDe } from './migracion'
import type { ProductoInput } from './tipos'

/**
 * Valida y normaliza el contenido de un JSON exportado (o escrito a mano).
 * Acepta respaldos del modelo v1 (`tenemos`, categorías de Notion) y los convierte.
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

    const categoria = categoriaDe(nombre, o.categoria)
    if (!categoria) throw new Error(`${fila} ("${nombre}"): categoría inválida.`)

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

    // Solo se conservan fotos con URL pública: las `idb:` viven en el navegador que exportó.
    const imagen = typeof o.imagen === 'string' && /^https?:\/\//.test(o.imagen) ? o.imagen : null

    return {
      nombre,
      categoria,
      estado: estadoDe(o),
      etiquetas: etiquetasDe(o.etiquetas),
      precio,
      cantidad,
      imagen,
    }
  })
}
