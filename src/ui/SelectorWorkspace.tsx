import { Check, ChevronDown, Mail, Plus, Users } from 'lucide-react'
import type { Workspace } from '../domain/workspaces'
import { Dialogo } from './Dialogo'

interface PropsSelector {
  nombre: string
  /** Invitaciones pendientes: se muestran como insignia. */
  pendientes: number
  /** bloque: ocupa todo el ancho (barra lateral). pildora: se ajusta al contenido (encabezado móvil). */
  variante: 'bloque' | 'pildora'
  onAbrir: () => void
}

/** Botón con el nombre del workspace activo y un chevron; abre `MenuWorkspace`. */
export function SelectorWorkspace({ nombre, pendientes, variante, onAbrir }: PropsSelector) {
  return (
    <button
      type="button"
      onClick={onAbrir}
      aria-haspopup="dialog"
      title="Cambiar de workspace"
      className={`flex h-11 items-center gap-2.5 rounded-xl border border-linea bg-superficie px-3 text-left text-[0.9375rem] font-medium transition hover:border-linea-fuerte active:scale-[0.98] ${
        variante === 'bloque' ? 'w-full' : 'max-w-full'
      }`}
    >
      <Users size={17} className="shrink-0 text-tinta-2" aria-hidden="true" />
      <span className="sr-only">Workspace:</span>
      <span className="min-w-0 flex-1 truncate">{nombre}</span>
      {pendientes > 0 && (
        <span className="min-w-5 shrink-0 rounded-full bg-acento px-1.5 text-center text-[0.6875rem] leading-5 font-bold text-sobre-acento tabular-nums">
          {pendientes}
          <span className="sr-only">{pendientes === 1 ? ' invitación pendiente' : ' invitaciones pendientes'}</span>
        </span>
      )}
      <ChevronDown size={16} className="shrink-0 text-tinta-3" aria-hidden="true" />
    </button>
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
