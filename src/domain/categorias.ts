import type { LucideIcon } from 'lucide-react'
import { Apple, CalendarClock, Croissant, Leaf, PawPrint, Scroll, ShowerHead, Snowflake, SprayCan } from 'lucide-react'
import type { Categoria, Estado, Etiqueta } from './tipos'

/**
 * Cada categoría y etiqueta define solo su tono OKLCH (`h`, 0–360). La clase `.tinte` de index.css
 * calcula fondo y texto con la luminosidad del tema, así el contraste es parejo en claro y oscuro.
 * Los tonos están repartidos para que ninguna categoría se confunda con otra.
 */
export interface MetaVisual {
  icono: LucideIcon
  h: number
}

export const META_CATEGORIA: Record<Categoria, MetaVisual & { descripcion: string }> = {
  Feria: { icono: Apple, h: 140, descripcion: 'Frutas y verduras' },
  Despensa: { icono: Croissant, h: 80, descripcion: 'Abarrotes, desayuno, bebidas y colaciones' },
  Condimentos: { icono: Leaf, h: 20, descripcion: 'Especias, salsas y aderezos' },
  Refrigerados: { icono: Snowflake, h: 230, descripcion: 'Lácteos, carnes y congelados' },
  Desechables: { icono: Scroll, h: 45, descripcion: 'Papeles, bolsas y envoltorios' },
  Limpieza: { icono: SprayCan, h: 265, descripcion: 'Aseo de la casa y la ropa' },
  'Cuidado personal': { icono: ShowerHead, h: 195, descripcion: 'Higiene, cosmética y bebé' },
  Mascotas: { icono: PawPrint, h: 305, descripcion: 'Comida y cuidado de mascotas' },
}

export const META_ETIQUETA: Record<Etiqueta, MetaVisual> = {
  Quincena: { icono: CalendarClock, h: 250 },
}

export const META_ESTADO: Record<Estado, { nombre: string; detalle: string }> = {
  hay: { nombre: 'Hay', detalle: 'Aparece en «En casa».' },
  poco: { nombre: 'Queda poco', detalle: 'Aparece en «Por comprar», marcado como no urgente.' },
  falta: { nombre: 'Falta', detalle: 'Aparece en «Por comprar».' },
}

/** Tono del aviso "Queda poco" (ámbar), compartido por la fila, la tarjeta y el formulario. */
export const TONO_POCO = 70

/** Estilo en línea con el tono, para usar junto a la clase `tinte`. */
export function tono(h: number): React.CSSProperties {
  return { '--h': h } as React.CSSProperties
}
