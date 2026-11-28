import { memo } from 'react'
import { formatoCLP } from '../domain/formato'
import type { Producto } from '../domain/tipos'
import { ChipPoco, ChipsEtiquetas, ImagenProducto, MarcaTenemos } from './piezas'

interface Props {
  producto: Producto
  onAlternar: (producto: Producto) => void
  onEditar: (producto: Producto) => void
}

function etiquetaAlternar(p: Producto) {
  return p.estado === 'hay' ? `${p.nombre}: hay en casa (marcar que falta)` : `${p.nombre}: marcar que ya hay en casa`
}

/** Fila de la vista lista: foto, datos y, a la derecha (al alcance del pulgar), la marca. */
export const FilaProducto = memo(function FilaProducto({ producto: p, onAlternar, onEditar }: Props) {
  const hay = p.estado === 'hay'
  return (
    <li className="relative flex items-center gap-1 rounded-2xl bg-superficie pl-2.5 transition-colors hover:bg-superficie-2">
      <button
        type="button"
        onClick={() => onEditar(p)}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl py-2.5 text-left after:absolute after:inset-0 after:rounded-2xl"
        aria-label={`Editar ${p.nombre}`}
      >
        <ImagenProducto imagen={p.imagen} categoria={p.categoria} className="size-12 rounded-xl" tamanoIcono={20} />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className={`text-[0.9375rem] leading-snug font-medium break-words ${hay ? 'text-tinta-3' : ''}`}>
            {p.nombre}
          </span>
          {(p.cantidad || p.precio !== null || p.etiquetas.length > 0 || p.estado === 'poco') && (
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.8125rem] text-tinta-3">
              {p.estado === 'poco' && <ChipPoco compacto />}
              {p.cantidad && <span className="font-medium text-tinta-2">× {p.cantidad}</span>}
              {p.precio !== null && <span className="tabular-nums">{formatoCLP(p.precio)}</span>}
              <ChipsEtiquetas etiquetas={p.etiquetas} compacto />
            </span>
          )}
        </span>
      </button>
      <button
        type="button"
        role="checkbox"
        aria-checked={hay}
        aria-label={etiquetaAlternar(p)}
        onClick={() => onAlternar(p)}
        className="relative z-10 grid size-14 shrink-0 place-items-center rounded-2xl"
      >
        <MarcaTenemos activo={hay} />
      </button>
    </li>
  )
})

/** Tarjeta de la vista cuadrícula: foto grande arriba, marca flotante en la esquina. */
export const TarjetaProducto = memo(function TarjetaProducto({ producto: p, onAlternar, onEditar }: Props) {
  const hay = p.estado === 'hay'
  return (
    <li className="relative flex flex-col overflow-hidden rounded-2xl border border-linea bg-superficie transition hover:-translate-y-0.5 hover:border-linea-fuerte hover:shadow-flota">
      <button
        type="button"
        onClick={() => onEditar(p)}
        className="flex flex-1 flex-col text-left after:absolute after:inset-0"
        aria-label={`Editar ${p.nombre}`}
      >
        <ImagenProducto
          imagen={p.imagen}
          categoria={p.categoria}
          className={`aspect-[4/3] w-full transition ${hay ? 'opacity-55 saturate-50' : ''}`}
          tamanoIcono={34}
        />
        <span className="flex flex-1 flex-col gap-1.5 p-3">
          <span className={`line-clamp-2 text-[0.9375rem] leading-snug font-medium ${hay ? 'text-tinta-3' : ''}`}>
            {p.nombre}
          </span>
          {(p.cantidad || p.precio !== null) && (
            <span className="mt-auto flex items-baseline justify-between gap-2 text-[0.8125rem] text-tinta-3">
              <span className="font-medium text-tinta-2">{p.cantidad ? `× ${p.cantidad}` : ''}</span>
              {p.precio !== null && <span className="tabular-nums">{formatoCLP(p.precio)}</span>}
            </span>
          )}
          {(p.estado === 'poco' || p.etiquetas.length > 0) && (
            <span className="flex flex-wrap gap-1">
              {p.estado === 'poco' && <ChipPoco compacto />}
              <ChipsEtiquetas etiquetas={p.etiquetas} compacto />
            </span>
          )}
        </span>
      </button>
      <button
        type="button"
        role="checkbox"
        aria-checked={hay}
        aria-label={etiquetaAlternar(p)}
        onClick={() => onAlternar(p)}
        className="absolute top-1 right-1 z-10 grid size-12 place-items-center rounded-full"
      >
        <span className="rounded-full shadow-sm">
          <MarcaTenemos activo={hay} />
        </span>
      </button>
    </li>
  )
})
