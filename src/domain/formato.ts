import { agruparPorCategoria, totalEstimado } from './filtros'
import type { Producto } from './tipos'

const clp = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 })

export function formatoCLP(monto: number): string {
  return clp.format(monto)
}

/** Texto de la lista de compras para WhatsApp (negritas con asteriscos). Recibe solo lo que se va a comprar. */
export function textoCompartir(productos: Producto[]): string {
  const lineas = ['🛒 *Lista de compras*']
  for (const { categoria, productos: grupo } of agruparPorCategoria(productos)) {
    lineas.push('', `*${categoria}*`)
    for (const p of grupo) {
      lineas.push(p.cantidad ? `• ${p.nombre} (${p.cantidad})` : `• ${p.nombre}`)
    }
  }
  if (productos.some((p) => p.precio !== null)) {
    lineas.push('', `Total estimado: ${formatoCLP(totalEstimado(productos))}`)
  }
  return lineas.join('\n')
}
