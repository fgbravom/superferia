import { BatteryLow, Check } from 'lucide-react'
import { META_CATEGORIA, META_ETIQUETA, TONO_POCO, tono } from '../domain/categorias'
import type { Categoria, Etiqueta } from '../domain/tipos'
import { useUrlImagen } from '../data/imagenes'

/** Foto del producto o, si no tiene, un mosaico con el ícono y el tono de su categoría. */
export function ImagenProducto({
  imagen,
  categoria,
  className = '',
  tamanoIcono = 22,
}: {
  imagen: string | null
  categoria: Categoria
  className?: string
  tamanoIcono?: number
}) {
  const url = useUrlImagen(imagen)
  const meta = META_CATEGORIA[categoria]
  const Icono = meta.icono
  return (
    <span className={`tinte relative grid shrink-0 place-items-center overflow-hidden ${className}`} style={tono(meta.h)}>
      <Icono size={tamanoIcono} strokeWidth={1.75} aria-hidden="true" className="opacity-80" />
      {url && (
        <img
          src={url}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          className="absolute inset-0 size-full object-cover"
        />
      )}
    </span>
  )
}

export function ChipsEtiquetas({ etiquetas, compacto }: { etiquetas: Etiqueta[]; compacto?: boolean }) {
  if (etiquetas.length === 0) return null
  return (
    <span className="flex flex-wrap gap-1">
      {etiquetas.map((e) => {
        const meta = META_ETIQUETA[e]
        const Icono = meta.icono
        return (
          <span
            key={e}
            className={`tinte inline-flex items-center gap-1 rounded-md font-medium ${
              compacto ? 'h-5 px-1.5 text-[0.6875rem]' : 'h-6 px-2 text-xs'
            }`}
            style={tono(meta.h)}
          >
            <Icono size={compacto ? 11 : 12} strokeWidth={2.25} aria-hidden="true" />
            {e}
          </span>
        )
      })}
    </span>
  )
}

/** Aviso ámbar de "Queda poco" (estado, no etiqueta: no se puede filtrar por él). */
export function ChipPoco({ compacto }: { compacto?: boolean }) {
  return (
    <span
      className={`tinte inline-flex items-center gap-1 rounded-md font-medium ${
        compacto ? 'h-5 px-1.5 text-[0.6875rem]' : 'h-6 px-2 text-xs'
      }`}
      style={tono(TONO_POCO)}
    >
      <BatteryLow size={compacto ? 11 : 12} strokeWidth={2.25} aria-hidden="true" />
      Queda poco
    </span>
  )
}

/** Círculo de "hay en casa". El área táctil la pone el botón que lo contiene. */
export function MarcaTenemos({ activo }: { activo: boolean }) {
  return (
    <span
      className={`grid size-7 place-items-center rounded-full border-2 transition-colors ${
        activo ? 'border-acento bg-acento text-sobre-acento' : 'border-linea-fuerte bg-superficie text-transparent'
      }`}
    >
      <Check size={16} strokeWidth={3} className={activo ? 'animate-pop' : ''} />
    </span>
  )
}
