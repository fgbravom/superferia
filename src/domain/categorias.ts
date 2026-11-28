import type { LucideIcon } from 'lucide-react'
import {
  BadgeDollarSign,
  BatteryLow,
  CalendarClock,
  Carrot,
  CookingPot,
  Gift,
  HandHeart,
  Leaf,
  ShowerHead,
  Snowflake,
  SprayCan,
  Wheat,
} from 'lucide-react'
import type { Categoria, Etiqueta } from './tipos'

/**
 * Cada categoría y etiqueta define solo su tono OKLCH (`h`, 0–360). La clase `.tinte` de index.css
 * calcula fondo y texto con la luminosidad del tema, así el contraste es parejo en claro y oscuro.
 * Los tonos están repartidos para que ninguna categoría se confunda con otra.
 */
export interface MetaVisual {
  icono: LucideIcon
  h: number
}

export const META_CATEGORIA: Record<Categoria, MetaVisual> = {
  Alimentos: { icono: Wheat, h: 80 },
  Aseo: { icono: SprayCan, h: 265 },
  Cocina: { icono: CookingPot, h: 45 },
  Condimentos: { icono: Leaf, h: 20 },
  Extras: { icono: Gift, h: 305 },
  Feria: { icono: Carrot, h: 140 },
  Higiene: { icono: ShowerHead, h: 195 },
  Personal: { icono: HandHeart, h: 345 },
  'Refrigerados/Congelados': { icono: Snowflake, h: 230 },
}

export const META_ETIQUETA: Record<Etiqueta, MetaVisual> = {
  'Queda poco': { icono: BatteryLow, h: 70 },
  'Muy caro': { icono: BadgeDollarSign, h: 325 },
  Quincena: { icono: CalendarClock, h: 250 },
}

/** Nombre corto para chips y menús (la categoría larga no cabe en un chip de celular). */
export function nombreCorto(categoria: Categoria): string {
  return categoria === 'Refrigerados/Congelados' ? 'Refrigerados' : categoria
}

/** Estilo en línea con el tono, para usar junto a la clase `tinte`. */
export function tono(h: number): React.CSSProperties {
  return { '--h': h } as React.CSSProperties
}
