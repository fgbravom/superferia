import { normalizar } from './filtros'
import { CATEGORIAS, ESTADOS, ETIQUETAS, type Categoria, type Estado, type Etiqueta } from './tipos'

/**
 * Conversión del modelo v1 (categorías de Notion, `tenemos` boolean, etiquetas "Queda poco" y
 * "Muy caro") al modelo actual. La usan el modo local al leer datos viejos y la importación de
 * respaldos viejos. La migración SQL `0003_estado_y_categorias.sql` aplica las mismas reglas:
 * si cambias una, cambia la otra.
 */

const CATEGORIA_V1: Record<string, Categoria> = {
  Alimentos: 'Despensa',
  Aseo: 'Limpieza',
  Cocina: 'Desechables',
  Condimentos: 'Condimentos',
  Extras: 'Despensa',
  Feria: 'Feria',
  Higiene: 'Cuidado personal',
  Personal: 'Cuidado personal',
  'Refrigerados/Congelados': 'Refrigerados',
}

/** Productos que la categoría v1 dejaba en un pasillo equivocado (clave: nombre normalizado). */
const EXCEPCIONES_V1: Record<string, Categoria> = {
  paltas: 'Feria',
  ketchup: 'Condimentos',
  mayo: 'Condimentos',
  mostaza: 'Condimentos',
  'papel higienico dyl': 'Desechables',
  'comida moka bravery otto': 'Mascotas',
  'panales moca 2': 'Mascotas',
  'shampoo moca': 'Mascotas',
}

export function esCategoria(valor: unknown): valor is Categoria {
  return CATEGORIAS.includes(valor as Categoria)
}

export function esEstado(valor: unknown): valor is Estado {
  return ESTADOS.includes(valor as Estado)
}

/** Categoría actual de un producto; acepta categorías v1. Devuelve null si no la reconoce. */
export function categoriaDe(nombre: string, categoria: unknown): Categoria | null {
  if (esCategoria(categoria)) return categoria
  if (typeof categoria !== 'string' || !(categoria in CATEGORIA_V1)) return null
  return EXCEPCIONES_V1[normalizar(nombre)] ?? CATEGORIA_V1[categoria]
}

/** Estado actual; si no viene, lo deduce de `tenemos` y la etiqueta v1 "Queda poco". */
export function estadoDe(o: { estado?: unknown; tenemos?: unknown; etiquetas?: unknown }): Estado {
  if (esEstado(o.estado)) return o.estado
  if (Array.isArray(o.etiquetas) && o.etiquetas.includes('Queda poco')) return 'poco'
  return o.tenemos === true ? 'hay' : 'falta'
}

/** Solo las etiquetas vigentes, en el orden canónico (descarta "Queda poco" y "Muy caro"). */
export function etiquetasDe(etiquetas: unknown): Etiqueta[] {
  return Array.isArray(etiquetas) ? ETIQUETAS.filter((e) => etiquetas.includes(e)) : []
}

/** ¿Viene en formato v1? (sirve para saber si hay que reescribir lo guardado). */
export function esV1(o: Record<string, unknown>): boolean {
  return !esEstado(o.estado) || !esCategoria(o.categoria) || 'tenemos' in o
}
