import type { ReactNode, Ref } from 'react'
import { LayoutGrid, List, Plus, Search, Settings, Share2, X } from 'lucide-react'
import { META_CATEGORIA, META_ETIQUETA, tono } from '../domain/categorias'
import { CATEGORIAS, ETIQUETAS, type Categoria, type Disposicion, type Etiqueta } from '../domain/tipos'
import { useAltoEncabezado } from './preferencias'

interface Props {
  titulo: string
  resumen: string
  busqueda: string
  categoria: Categoria | null
  etiqueta: Etiqueta | null
  contadorCategoria: Record<Categoria, number>
  contadorEtiqueta: Record<Etiqueta, number>
  disposicion: Disposicion
  puedeCompartir: boolean
  refBusqueda: Ref<HTMLInputElement>
  onBusqueda: (texto: string) => void
  onCategoria: (categoria: Categoria | null) => void
  onEtiqueta: (etiqueta: Etiqueta | null) => void
  onDisposicion: (d: Disposicion) => void
  onCompartir: () => void
  onAgregar: () => void
  onAjustes: () => void
  /** Selector de workspace (solo con cuenta): fila propia sobre el buscador, hasta lg. */
  selector?: ReactNode
}

/**
 * Encabezado pegajoso. En el celular: buscador + filtros en chips (el título va en el contenido,
 * para que lo pegajoso sea bajo). En escritorio: título, buscador y acciones en una sola fila;
 * los filtros viven en la barra lateral.
 */
export function Encabezado(props: Props) {
  const refAlto = useAltoEncabezado<HTMLElement>()
  const { disposicion, onDisposicion } = props

  return (
    <header
      ref={refAlto}
      className="sticky top-0 z-20 border-b border-linea/70 bg-fondo/85 pt-[env(safe-area-inset-top)] backdrop-blur-xl backdrop-saturate-150"
    >
      {props.selector && <div className="flex px-4 pt-3 md:px-6 lg:hidden">{props.selector}</div>}
      <div className="flex items-center gap-2 px-4 pt-3 pb-2 md:px-6 lg:gap-4 lg:px-10 lg:py-4">
        <div className="hidden min-w-0 lg:block lg:w-64 lg:shrink-0">
          <h1 className="truncate text-2xl font-semibold tracking-tight">{props.titulo}</h1>
          <p className="truncate text-sm text-tinta-3 tabular-nums">{props.resumen}</p>
        </div>

        <Buscador {...props} />

        <div
          role="group"
          aria-label="Disposición"
          className="hidden shrink-0 rounded-xl border border-linea bg-superficie p-0.5 sm:flex"
        >
          {(
            [
              ['lista', List, 'Ver como lista'],
              ['cuadricula', LayoutGrid, 'Ver como cuadrícula'],
            ] as const
          ).map(([valor, Icono, etiqueta]) => (
            <button
              key={valor}
              type="button"
              aria-pressed={disposicion === valor}
              aria-label={etiqueta}
              title={etiqueta}
              onClick={() => onDisposicion(valor)}
              className="grid size-10 place-items-center rounded-[0.625rem] text-tinta-3 transition hover:text-tinta aria-pressed:bg-superficie-3 aria-pressed:text-tinta"
            >
              <Icono size={18} />
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => onDisposicion(disposicion === 'lista' ? 'cuadricula' : 'lista')}
          aria-label={disposicion === 'lista' ? 'Ver como cuadrícula' : 'Ver como lista'}
          className="btn-icono rounded-xl sm:hidden"
        >
          {disposicion === 'lista' ? <LayoutGrid size={20} /> : <List size={20} />}
        </button>

        <button type="button" onClick={props.onAjustes} aria-label="Ajustes" className="btn-icono -mr-1.5 rounded-xl lg:hidden">
          <Settings size={20} />
        </button>

        <div className="hidden shrink-0 items-center gap-2 lg:flex">
          {props.puedeCompartir && (
            <button type="button" className="btn-secundario" onClick={props.onCompartir}>
              <Share2 size={18} /> Compartir
            </button>
          )}
          <button type="button" className="btn-primario" onClick={props.onAgregar} title="Agregar producto (N)">
            <Plus size={19} strokeWidth={2.5} /> Agregar
            <span className="kbd ml-1 border-white/25 bg-white/15 text-sobre-acento/80 dark:border-black/15 dark:bg-black/10">N</span>
          </button>
        </div>
      </div>

      <FiltrosChips {...props} />
    </header>
  )
}

function Buscador({ busqueda, onBusqueda, refBusqueda }: Props) {
  return (
    <div className="relative min-w-0 flex-1 lg:max-w-xl">
      <Search
        size={18}
        className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-tinta-3"
        aria-hidden="true"
      />
      <input
        ref={refBusqueda}
        type="search"
        value={busqueda}
        onChange={(e) => onBusqueda(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && busqueda) {
            e.preventDefault()
            onBusqueda('')
          }
        }}
        placeholder="Buscar producto"
        aria-label="Buscar producto"
        enterKeyHint="search"
        autoComplete="off"
        className="campo h-11 rounded-2xl pr-11 pl-10 [&::-webkit-search-cancel-button]:hidden"
      />
      {busqueda ? (
        <button
          type="button"
          onClick={() => onBusqueda('')}
          aria-label="Borrar búsqueda"
          className="absolute top-0 right-0 grid size-11 place-items-center rounded-2xl text-tinta-3 hover:text-tinta"
        >
          <X size={18} />
        </button>
      ) : (
        <span className="kbd pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 pointer-fine:inline-grid">
          /
        </span>
      )}
    </div>
  )
}

/**
 * Chips de filtro (solo hasta lg: en escritorio están en la barra lateral). Cada chip muestra
 * cuántos productos quedarían al elegirlo; los que no tienen ninguno se atenúan.
 */
function FiltrosChips({ categoria, etiqueta, contadorCategoria, contadorEtiqueta, onCategoria, onEtiqueta }: Props) {
  return (
    <div
      className="sin-scroll flex items-center gap-2 overflow-x-auto px-4 pb-3 md:flex-wrap md:px-6 lg:hidden"
      aria-label="Filtros"
      role="group"
    >
      {CATEGORIAS.map((c) => {
        const meta = META_CATEGORIA[c]
        const Icono = meta.icono
        const activo = c === categoria
        const n = contadorCategoria[c]
        return (
          <button
            key={c}
            type="button"
            aria-pressed={activo}
            onClick={() => onCategoria(activo ? null : c)}
            className={`chip ${n === 0 && !activo ? 'opacity-50' : ''}`}
          >
            <Icono size={15} aria-hidden="true" className={activo ? '' : 'tinte-texto'} style={tono(meta.h)} />
            {c}
            <span className="text-xs tabular-nums opacity-70">{n}</span>
          </button>
        )
      })}
      <span className="mx-1 h-5 w-px shrink-0 bg-linea-fuerte" aria-hidden="true" />
      {ETIQUETAS.map((e) => {
        const meta = META_ETIQUETA[e]
        const Icono = meta.icono
        const activo = e === etiqueta
        const n = contadorEtiqueta[e]
        return (
          <button
            key={e}
            type="button"
            aria-pressed={activo}
            onClick={() => onEtiqueta(activo ? null : e)}
            className={`chip ${n === 0 && !activo ? 'opacity-50' : ''}`}
          >
            <Icono size={15} aria-hidden="true" className={activo ? '' : 'tinte-texto'} style={tono(meta.h)} />
            {e}
            <span className="text-xs tabular-nums opacity-70">{n}</span>
          </button>
        )
      })}
    </div>
  )
}
