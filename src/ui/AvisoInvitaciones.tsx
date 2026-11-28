import { useState } from 'react'
import { Mail } from 'lucide-react'
import type { Invitacion } from '../domain/workspaces'

interface Props {
  invitaciones: Invitacion[]
  onAceptar: (invitacionId: string) => Promise<unknown>
  onRechazar: (invitacionId: string) => Promise<unknown>
}

/** Franja con las invitaciones pendientes: Aceptar cambia al workspace, Rechazar la descarta. */
export function AvisoInvitaciones({ invitaciones, onAceptar, onRechazar }: Props) {
  const [ocupada, setOcupada] = useState<string | null>(null)
  if (invitaciones.length === 0) return null

  const resolver = async (id: string, accion: (id: string) => Promise<unknown>) => {
    setOcupada(id)
    try {
      await accion(id)
    } finally {
      setOcupada(null)
    }
  }

  return (
    <section aria-label="Invitaciones" className="mb-4 flex flex-col gap-2">
      {invitaciones.map((inv) => (
        <div
          key={inv.id}
          className="flex flex-col gap-3 rounded-2xl border border-acento/30 bg-acento-suave p-4 text-acento-tinta sm:flex-row sm:items-center"
        >
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <Mail size={20} className="mt-0.5 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="font-semibold break-words">{`Te invitaron a «${inv.workspace_nombre}»`}</p>
              {inv.invitado_por_email && <p className="truncate text-sm opacity-80">{`de ${inv.invitado_por_email}`}</p>}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">
            <button
              type="button"
              className="btn-secundario"
              disabled={ocupada === inv.id}
              aria-label={`Rechazar invitación a ${inv.workspace_nombre}`}
              onClick={() => void resolver(inv.id, onRechazar)}
            >
              Rechazar
            </button>
            <button
              type="button"
              className="btn-primario"
              disabled={ocupada === inv.id}
              aria-label={`Aceptar invitación a ${inv.workspace_nombre}`}
              onClick={() => void resolver(inv.id, onAceptar)}
            >
              Aceptar
            </button>
          </div>
        </div>
      ))}
    </section>
  )
}
