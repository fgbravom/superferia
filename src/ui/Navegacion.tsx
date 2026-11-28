import type { ReactNode } from 'react'
import { Cloud, HardDrive, House, Layers, Plus, Settings, Share2, ShoppingBasket, type LucideIcon } from 'lucide-react'
import type { ModoDatos } from '../data/repositorio'
import { META_CATEGORIA, META_ETIQUETA, tono } from '../domain/categorias'
import { formatoCLP } from '../domain/formato'
import { CATEGORIAS, ETIQUETAS, type Categoria, type Etiqueta, type Vista } from '../domain/tipos'

export const VISTAS: { vista: Vista; nombre: string; icono: LucideIcon }[] = [
  { vista: 'por-comprar', nombre: 'Por comprar', icono: ShoppingBasket },
  { vista: 'en-casa', nombre: 'En casa', icono: House },
  { vista: 'todos', nombre: 'Todos', icono: Layers },
]

export function Marca({ grande }: { grande?: boolean }) {
  return (
    <span
      className={`grid shrink-0 place-items-center bg-acento text-sobre-acento shadow-sm ${
        grande ? 'size-14 rounded-[1.1rem]' : 'size-9 rounded-xl'
      }`}
      aria-hidden="true"
    >
      <ShoppingBasket size={grande ? 28 : 19} strokeWidth={2.25} />
    </span>
  )
}

// ---------------------------------------------------------------------------------------------
// Escritorio: barra lateral con vistas, categorías y etiquetas (con conteos).
// ---------------------------------------------------------------------------------------------

interface PropsLateral {
  vista: Vista
  categoria: Categoria | null
  etiqueta: Etiqueta | null
  contadorVista: Record<Vista, number>
  contadorCategoria: Record<Categoria, number>
  contadorEtiqueta: Record<Etiqueta, number>
  modo: ModoDatos
  email?: string
  onVista: (v: Vista) => void
  onCategoria: (c: Categoria | null) => void
  onEtiqueta: (e: Etiqueta | null) => void
  onAjustes: () => void
  /** Selector de workspace (solo con cuenta): va arriba de las vistas. */
  selector?: ReactNode
}

const itemLateral =
  'flex h-10 w-full items-center gap-3 rounded-xl px-3 text-left text-[0.9375rem] text-tinta-2 transition hover:bg-superficie-2 hover:text-tinta aria-[current=true]:bg-superficie aria-[current=true]:font-medium aria-[current=true]:text-tinta aria-[current=true]:shadow-sm aria-pressed:bg-superficie aria-pressed:font-medium aria-pressed:text-tinta aria-pressed:shadow-sm'

export function BarraLateral(p: PropsLateral) {
  return (
    <aside className="sticky top-0 hidden h-dvh flex-col border-r border-linea bg-superficie-2/50 lg:flex">
      <div className="flex items-center gap-3 px-6 pt-6 pb-5">
        <Marca />
        <span className="text-lg font-semibold tracking-tight">SuperFeria</span>
      </div>

      {p.selector && <div className="px-3 pb-3">{p.selector}</div>}

      <nav aria-label="Vistas" className="flex flex-col gap-0.5 px-3">
        {VISTAS.map(({ vista, nombre, icono: Icono }) => (
          <button
            key={vista}
            type="button"
            aria-current={p.vista === vista}
            onClick={() => p.onVista(vista)}
            className={itemLateral}
          >
            <Icono size={18} aria-hidden="true" />
            <span className="flex-1">{nombre}</span>
            <span
              className={`min-w-6 rounded-full px-1.5 text-center text-xs leading-5 font-semibold tabular-nums ${
                vista === 'por-comprar' && p.contadorVista[vista] > 0 ? 'bg-acento text-sobre-acento' : 'text-tinta-3'
              }`}
            >
              {p.contadorVista[vista]}
            </span>
          </button>
        ))}
      </nav>

      <div className="mt-6 min-h-0 flex-1 overflow-y-auto px-3 pb-4">
        <Seccion titulo="Categorías" hayFiltro={p.categoria !== null} onLimpiar={() => p.onCategoria(null)}>
          {CATEGORIAS.map((c) => {
            const meta = META_CATEGORIA[c]
            const Icono = meta.icono
            const activo = p.categoria === c
            return (
              <button
                key={c}
                type="button"
                aria-pressed={activo}
                onClick={() => p.onCategoria(activo ? null : c)}
                className={itemLateral}
                title={meta.descripcion}
              >
                <span className="tinte grid size-6 place-items-center rounded-md" style={tono(meta.h)}>
                  <Icono size={14} aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1 truncate">{c}</span>
                <span className="text-xs text-tinta-3 tabular-nums">{p.contadorCategoria[c]}</span>
              </button>
            )
          })}
        </Seccion>

        <Seccion titulo="Etiquetas" hayFiltro={p.etiqueta !== null} onLimpiar={() => p.onEtiqueta(null)}>
          {ETIQUETAS.map((e) => {
            const meta = META_ETIQUETA[e]
            const Icono = meta.icono
            const activo = p.etiqueta === e
            return (
              <button
                key={e}
                type="button"
                aria-pressed={activo}
                onClick={() => p.onEtiqueta(activo ? null : e)}
                className={itemLateral}
              >
                <span className="tinte grid size-6 place-items-center rounded-md" style={tono(meta.h)}>
                  <Icono size={14} aria-hidden="true" />
                </span>
                <span className="flex-1">{e}</span>
                <span className="text-xs text-tinta-3 tabular-nums">{p.contadorEtiqueta[e]}</span>
              </button>
            )
          })}
        </Seccion>
      </div>

      <div className="border-t border-linea p-3">
        <button type="button" onClick={p.onAjustes} className={`${itemLateral} h-auto py-2.5`}>
          {p.modo === 'local' ? <HardDrive size={18} aria-hidden="true" /> : <Cloud size={18} aria-hidden="true" />}
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium text-tinta">{p.modo === 'local' ? 'En este dispositivo' : 'Sincronizado'}</span>
            <span className="block truncate text-xs text-tinta-3">{p.email ?? 'Modo local · sin cuenta'}</span>
          </span>
          <Settings size={18} aria-hidden="true" />
          <span className="sr-only">Ajustes</span>
        </button>
      </div>
    </aside>
  )
}

function Seccion({
  titulo,
  hayFiltro,
  onLimpiar,
  children,
}: {
  titulo: string
  hayFiltro: boolean
  onLimpiar: () => void
  children: React.ReactNode
}) {
  return (
    <section className="mb-5">
      <div className="flex h-8 items-center justify-between px-3">
        <h2 className="text-xs font-semibold tracking-wide text-tinta-3 uppercase">{titulo}</h2>
        {hayFiltro && (
          <button type="button" onClick={onLimpiar} className="text-xs font-medium text-acento hover:underline">
            Quitar filtro
          </button>
        )}
      </div>
      <div className="flex flex-col gap-0.5">{children}</div>
    </section>
  )
}

// ---------------------------------------------------------------------------------------------
// Celular y tablet: navegación inferior + dock flotante con el total y el botón de agregar.
// ---------------------------------------------------------------------------------------------

interface PropsInferior {
  vista: Vista
  contadorVista: Record<Vista, number>
  total: number
  cantidad: number
  mostrarResumen: boolean
  onVista: (v: Vista) => void
  onCompartir: () => void
  onAgregar: () => void
}

export function NavInferior(p: PropsInferior) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 lg:hidden">
      <div className="mx-auto flex max-w-2xl items-end gap-3 px-4 pb-3">
        {p.mostrarResumen && (
          <div className="pointer-events-auto flex h-14 min-w-0 flex-1 animate-aparece items-center gap-2 rounded-2xl border border-linea bg-superficie/90 pr-1.5 pl-4 shadow-flota backdrop-blur-xl">
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-[0.6875rem] font-medium tracking-wide text-tinta-3 uppercase">
                {p.cantidad} {p.cantidad === 1 ? 'producto' : 'productos'}
              </p>
              <p className="truncate text-lg font-semibold tabular-nums">{formatoCLP(p.total)}</p>
            </div>
            <button type="button" className="btn-secundario h-11 rounded-xl px-3.5" onClick={p.onCompartir} disabled={p.cantidad === 0}>
              <Share2 size={18} /> Compartir
            </button>
          </div>
        )}
        <button
          type="button"
          onClick={p.onAgregar}
          aria-label="Agregar producto"
          className="pointer-events-auto ml-auto grid size-14 shrink-0 place-items-center rounded-2xl bg-acento text-sobre-acento shadow-flota transition hover:bg-acento-hover active:scale-95"
        >
          <Plus size={26} strokeWidth={2.5} />
        </button>
      </div>

      <nav
        aria-label="Vistas"
        className="pointer-events-auto border-t border-linea bg-superficie/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl backdrop-saturate-150"
      >
        <div className="mx-auto grid max-w-2xl grid-cols-3">
          {VISTAS.map(({ vista, nombre, icono: Icono }) => {
            const activa = p.vista === vista
            return (
              <button
                key={vista}
                type="button"
                aria-current={activa ? 'page' : undefined}
                onClick={() => p.onVista(vista)}
                className={`relative flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium transition ${
                  activa ? 'text-acento' : 'text-tinta-3 hover:text-tinta'
                }`}
              >
                <span className={`relative grid h-8 w-14 place-items-center rounded-full transition ${activa ? 'bg-acento-suave text-acento-tinta' : ''}`}>
                  <Icono size={20} strokeWidth={activa ? 2.25 : 1.9} aria-hidden="true" />
                  {vista === 'por-comprar' && p.contadorVista[vista] > 0 && (
                    <span className="absolute -top-1 right-1 min-w-[1.125rem] rounded-full bg-acento px-1 text-center text-[0.625rem] leading-[1.125rem] font-bold text-sobre-acento tabular-nums">
                      {p.contadorVista[vista]}
                    </span>
                  )}
                </span>
                {nombre}
              </button>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
