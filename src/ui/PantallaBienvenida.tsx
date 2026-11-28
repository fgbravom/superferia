import type { Invitacion } from '../domain/workspaces'
import { AvisoInvitaciones } from './AvisoInvitaciones'
import { FormCrearWorkspace } from './FormCrearWorkspace'
import { Marca } from './Navegacion'

interface Props {
  email: string
  invitaciones: Invitacion[]
  onAceptar: (invitacionId: string) => Promise<unknown>
  onRechazar: (invitacionId: string) => Promise<unknown>
  onCrear: (nombre: string, conSemilla: boolean) => Promise<boolean>
  onSalir: () => void
}

/** Primera pantalla de quien aún no pertenece a ningún workspace: aceptar una invitación o crear el suyo. */
export function PantallaBienvenida({ email, invitaciones, onAceptar, onRechazar, onCrear, onSalir }: Props) {
  return (
    <main className="grid min-h-dvh place-items-center px-5 py-10">
      <div className="w-full max-w-md">
        <div className="flex flex-col items-center gap-3 text-center">
          <Marca grande />
          <h1 className="text-2xl font-semibold tracking-tight">Te damos la bienvenida</h1>
          <p className="max-w-xs text-tinta-2">
            Un workspace es una lista de víveres que puedes compartir con quienes viven contigo.
          </p>
        </div>

        <div className="mt-8">
          <AvisoInvitaciones invitaciones={invitaciones} onAceptar={onAceptar} onRechazar={onRechazar} />
        </div>

        <section aria-labelledby="crear-ws" className="rounded-[2rem] border border-linea bg-superficie p-6 shadow-flota sm:p-7">
          <h2 id="crear-ws" className="mb-4 text-lg font-semibold tracking-tight">
            Crear workspace
          </h2>
          <FormCrearWorkspace onCrear={onCrear} />
        </section>

        <div className="mt-5 flex flex-col items-center gap-1 text-center">
          <p className="max-w-full truncate text-sm text-tinta-3">{email}</p>
          <button type="button" className="btn-fantasma text-sm" onClick={onSalir}>
            Cerrar sesión
          </button>
        </div>
      </div>
    </main>
  )
}
