import { agruparPorCategoria, totalEstimado } from './filtros'
import type { Producto } from './tipos'

const clp = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 })

export function formatoCLP(monto: number): string {
  return clp.format(monto)
}

export function textoProductos(n: number): string {
  return `${n} ${n === 1 ? 'producto' : 'productos'}`
}

/**
 * Texto de la lista de compras para WhatsApp (negritas con asteriscos). Recibe solo lo que se va a
 * comprar; lo que queda poco va marcado para que quien compra sepa que no es urgente.
 */
export function textoCompartir(productos: Producto[]): string {
  const lineas = ['🛒 *Lista de compras*']
  for (const { categoria, productos: grupo } of agruparPorCategoria(productos)) {
    lineas.push('', `*${categoria}*`)
    for (const p of grupo) {
      const detalle = [p.cantidad, p.estado === 'poco' ? 'queda poco' : null].filter(Boolean).join(', ')
      lineas.push(detalle ? `• ${p.nombre} (${detalle})` : `• ${p.nombre}`)
    }
  }
  if (productos.some((p) => p.precio !== null)) {
    lineas.push('', `Total estimado: ${formatoCLP(totalEstimado(productos))}`)
  }
  return lineas.join('\n')
}
