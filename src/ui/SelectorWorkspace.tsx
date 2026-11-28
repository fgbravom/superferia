import { useEffect, useRef, useState, type KeyboardEvent, type Ref } from 'react'
import { Check, ChevronDown, Mail, Plus, Settings2, Users } from 'lucide-react'
import type { Workspace } from '../domain/workspaces'
import { Dialogo } from './Dialogo'

interface OpcionesDesplegable {
  workspaces: Workspace[]
  activoId: string
  onActivar: (id: string) => void
  onAdministrar: () => void
  onNuevo: () => void
}

interface PropsSelector {
  nombre: string
  /** Invitaciones pendientes: se muestran como insignia. */
  pendientes: number
  /** bloque: botón a todo el ancho (barra lateral). etiqueta: texto discreto sobre el título (móvil). */
  variante: 'bloque' | 'etiqueta'
  onAbrir: () => void
  /** Si viene, el botón despliega la lista bajo él (escritorio) en vez de llamar a `onAbrir` (hoja en móvil). */
  desplegable?: OpcionesDesplegable
}

/** Botón con el nombre del workspace activo y un chevron; abre `MenuWorkspace` o, con `desplegable`, un menú bajo él. */
export function SelectorWorkspace({ desplegable, ...props }: PropsSelector) {
  if (desplegable) return <SelectorDesplegable {...props} opciones={desplegable} />
  return <BotonSelector {...props} onClick={props.onAbrir} />
}

function BotonSelector({
  nombre,
  pendientes,
  variante,
  onClick,
  abierto,
  boton,
}: Omit<PropsSelector, 'onAbrir' | 'desplegable'> & {
  onClick: () => void
  abierto?: boolean
  boton?: Ref<HTMLButtonElement>
}) {
  return (
    <button
      ref={boton}
      type="button"
      onClick={onClick}
      aria-haspopup={abierto === undefined ? 'dialog' : 'menu'}
      aria-expanded={abierto}
      title="Cambiar de workspace"
      className={
        variante === 'bloque'
          ? 'flex h-11 w-full items-center gap-2.5 rounded-xl border border-linea bg-superficie px-3 text-left text-[0.9375rem] font-medium transition hover:border-linea-fuerte active:scale-[0.98]'
          : // Área táctil de 44 px; los márgenes negativos evitan que empuje el título.
            '-mx-2 -my-2.5 flex h-11 max-w-[calc(100%+1rem)] items-center gap-1.5 rounded-lg px-2 text-left text-sm font-medium text-tinta-2 transition hover:text-tinta active:opacity-70'
      }
    >
      <Users size={variante === 'bloque' ? 17 : 15} className="shrink-0 text-tinta-2" aria-hidden="true" />
      <span className="sr-only">Workspace:</span>
      <span className="min-w-0 flex-1 truncate">{nombre}</span>
      {pendientes > 0 && (
        <span className="min-w-5 shrink-0 rounded-full bg-acento px-1.5 text-center text-[0.6875rem] leading-5 font-bold text-sobre-acento tabular-nums">
          {pendientes}
          <span className="sr-only">{pendientes === 1 ? ' invitación pendiente' : ' invitaciones pendientes'}</span>
        </span>
      )}
      <ChevronDown
        size={16}
        className={`shrink-0 text-tinta-3 transition-transform ${abierto ? 'rotate-180' : ''}`}
        aria-hidden="true"
      />
    </button>
  )
}

/**
 * Menú desplegable bajo el botón: un clic para ver los workspaces y otro para cambiar.
 * Se cierra con Escape (el foco vuelve al botón), con un clic fuera o al elegir; flechas para moverse.
 */
function SelectorDesplegable({
  opciones,
  ...props
}: Omit<PropsSelector, 'onAbrir' | 'desplegable'> & { opciones: OpcionesDesplegable }) {
  const [abierto, setAbierto] = useState(false)
  const contenedor = useRef<HTMLDivElement>(null)
  const boton = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)

  const cerrar = (devolverFoco: boolean) => {
    setAbierto(false)
    if (devolverFoco) boton.current?.focus()
  }

  useEffect(() => {
    if (!abierto) return
    // Foco al workspace activo al abrir, para elegir otro con las flechas.
    menu.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus()
    const alPulsarFuera = (e: PointerEvent) => {
      if (!contenedor.current?.contains(e.target as Node)) setAbierto(false)
    }
    document.addEventListener('pointerdown', alPulsarFuera)
    return () => document.removeEventListener('pointerdown', alPulsarFuera)
  }, [abierto])

  const alTeclear = (e: KeyboardEvent<HTMLDivElement>) => {
    // Que los atajos globales de la app (1–3, N, /) no se disparen mientras el menú está abierto.
    e.stopPropagation()
    const items = [...(menu.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])]
    const i = items.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'Escape') {
      e.preventDefault()
      cerrar(true)
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const paso = e.key === 'ArrowDown' ? 1 : -1
      items[(i + paso + items.length) % items.length]?.focus()
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault()
      items[e.key === 'Home' ? 0 : items.length - 1]?.focus()
    } else if (e.key === 'Tab') {
      setAbierto(false)
    }
  }

  const elegir = (accion: () => void) => {
    cerrar(false)
    accion()
  }

  return (
    <div ref={contenedor} className="relative" onKeyDown={abierto ? alTeclear : undefined}>
      <BotonSelector {...props} boton={boton} abierto={abierto} onClick={() => setAbierto((a) => !a)} />
      {abierto && (
        <div
          ref={menu}
          role="menu"
          aria-label="Workspaces"
          className="absolute inset-x-0 top-full z-30 mt-1.5 flex flex-col gap-1 rounded-2xl border border-linea bg-superficie p-1.5 shadow-lg"
        >
          {opciones.workspaces.map((w) => {
            const activo = w.id === opciones.activoId
            return (
              <button
                key={w.id}
                type="button"
                role="menuitemradio"
                aria-checked={activo}
                tabIndex={-1}
                onClick={() => (activo ? cerrar(true) : elegir(() => opciones.onActivar(w.id)))}
                className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left outline-none transition hover:bg-superficie-2 focus-visible:bg-superficie-2 aria-checked:font-medium"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[0.9375rem]">{w.nombre}</span>
                  {w.rol === 'dueno' && <span className="block text-xs font-normal text-tinta-3">Dueño</span>}
                </span>
                {activo && <Check size={17} className="shrink-0 text-acento" aria-hidden="true" />}
              </button>
            )
          })}

          {props.pendientes > 0 && (
            <p className="mx-1 flex items-center gap-2 rounded-xl bg-acento-suave px-3 py-2 text-[0.8125rem] text-acento-tinta">
              <Mail size={15} className="shrink-0" aria-hidden="true" />
              {props.pendientes === 1 ? '1 invitación pendiente, arriba de la lista' : `${props.pendientes} invitaciones pendientes, arriba de la lista`}
            </p>
          )}

          <div className="my-0.5 border-t border-linea" role="separator" />
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            onClick={() => elegir(opciones.onAdministrar)}
            className="flex h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left text-sm text-tinta-2 outline-none transition hover:bg-superficie-2 focus-visible:bg-superficie-2"
          >
            <Settings2 size={16} aria-hidden="true" /> Administrar workspace
          </button>
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            onClick={() => elegir(opciones.onNuevo)}
            className="flex h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left text-sm text-tinta-2 outline-none transition hover:bg-superficie-2 focus-visible:bg-superficie-2"
          >
            <Plus size={16} aria-hidden="true" /> Nuevo workspace
          </button>
        </div>
      )}
    </div>
  )
}

interface PropsMenu {
  workspaces: Workspace[]
  activoId: string
  pendientes: number
  onActivar: (id: string) => void
  onAdministrar: () => void
  onNuevo: () => void
  onCerrar: () => void
}

/** Menú de workspaces como diálogo nativo: foco atrapado, Escape cierra y el foco vuelve al botón. */
export function MenuWorkspace({ workspaces, activoId, pendientes, onActivar, onAdministrar, onNuevo, onCerrar }: PropsMenu) {
  return (
    <Dialogo titulo="Workspaces" onCerrar={onCerrar}>
      <div className="flex flex-col gap-5">
        <ul className="flex flex-col gap-1" aria-label="Tus workspaces">
          {workspaces.map((w) => {
            const activo = w.id === activoId
            return (
              <li key={w.id}>
                <button
                  type="button"
                  aria-current={activo ? 'true' : undefined}
                  data-autofocus={activo ? true : undefined}
                  onClick={() => (activo ? onCerrar() : onActivar(w.id))}
                  className="flex min-h-14 w-full items-center gap-3 rounded-2xl px-3.5 py-2 text-left transition hover:bg-superficie-2 aria-[current=true]:bg-superficie-2"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[0.9375rem] font-medium">{w.nombre}</span>
                    {w.rol === 'dueno' && <span className="block text-[0.8125rem] text-tinta-3">Dueño</span>}
                  </span>
                  {activo && <Check size={19} className="shrink-0 text-acento" aria-label="Activo" />}
                </button>
              </li>
            )
          })}
        </ul>

        {pendientes > 0 && (
          <p className="flex items-center gap-2.5 rounded-xl bg-acento-suave px-3.5 py-3 text-sm text-acento-tinta">
            <Mail size={17} className="shrink-0" aria-hidden="true" />
            {pendientes === 1 ? 'Tienes 1 invitación pendiente, arriba de la lista.' : `Tienes ${pendientes} invitaciones pendientes, arriba de la lista.`}
          </p>
        )}

        <div className="flex flex-col gap-2 border-t border-linea pt-4">
          <button type="button" className="btn-secundario h-12 justify-start" onClick={onAdministrar}>
            <Users size={18} aria-hidden="true" /> Administrar workspace
          </button>
          <button type="button" className="btn-secundario h-12 justify-start" onClick={onNuevo}>
            <Plus size={18} aria-hidden="true" /> Nuevo workspace
          </button>
        </div>
      </div>
    </Dialogo>
  )
}
