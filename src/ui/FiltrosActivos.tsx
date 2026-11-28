import { Search, X } from 'lucide-react'
import { META_CATEGORIA, META_ETIQUETA, tono } from '../domain/categorias'
import type { Categoria, Etiqueta } from '../domain/tipos'

interface Props {
  categoria: Categoria | null
  etiqueta: Etiqueta | null
  busqueda: string
  onCategoria: (c: null) => void
  onEtiqueta: (e: null) => void
  onBusqueda: (texto: string) => void
  onLimpiar: () => void
}

/**
 * Resumen de los filtros aplicados, sobre la lista. Los filtros se mantienen al cambiar de vista:
 * esta barra deja claro por qué falta algo y permite quitarlos de a uno o todos juntos.
 */
export function FiltrosActivos({ categoria, etiqueta, busqueda, onCategoria, onEtiqueta, onBusqueda, onLimpiar }: Props) {
  const texto = busqueda.trim()
  const cuantos = Number(categoria !== null) + Number(etiqueta !== null) + Number(texto !== '')
  if (cuantos === 0) return null

  const pastilla = 'tinte inline-flex h-8 items-center gap-1.5 rounded-full pr-1 pl-2.5 text-sm font-medium'
  const quitar = 'grid size-6 place-items-center rounded-full hover:bg-black/10 dark:hover:bg-white/10'

  return (
    <div role="status" className="mb-4 flex flex-wrap items-center gap-2 text-sm">
      <span className="text-tinta-3">Filtrando por</span>
      {categoria && (
        <span className={pastilla} style={tono(META_CATEGORIA[categoria].h)}>
          {categoria}
          <button type="button" className={quitar} onClick={() => onCategoria(null)} aria-label={`Quitar filtro ${categoria}`}>
            <X size={14} />
          </button>
        </span>
      )}
      {etiqueta && (
        <span className={pastilla} style={tono(META_ETIQUETA[etiqueta].h)}>
          {etiqueta}
          <button type="button" className={quitar} onClick={() => onEtiqueta(null)} aria-label={`Quitar filtro ${etiqueta}`}>
            <X size={14} />
          </button>
        </span>
      )}
      {texto && (
        <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-superficie-2 pr-1 pl-2.5 font-medium">
          <Search size={13} aria-hidden="true" className="text-tinta-3" />«{texto}»
          <button type="button" className={quitar} onClick={() => onBusqueda('')} aria-label="Borrar búsqueda">
            <X size={14} />
          </button>
        </span>
      )}
      {cuantos > 1 && (
        <button type="button" onClick={onLimpiar} className="ml-1 font-medium text-acento hover:underline">
          Quitar todos
        </button>
      )}
    </div>
  )
}
