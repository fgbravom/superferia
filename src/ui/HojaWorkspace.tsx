import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { LoaderCircle, LogOut, MessageCircle, Send, Trash2, UserMinus, X } from 'lucide-react'
import {
  enlaceWhatsApp,
  normalizarEmail,
  textoInvitacion,
  type MiembroWorkspace,
  type Workspace,
} from '../domain/workspaces'
import { Confirmar, Dialogo } from './Dialogo'
import type { ApiHojaWorkspace } from './tiposWorkspaces'

interface Props {
  workspace: Workspace
  userId: string
  repo: ApiHojaWorkspace
  onRenombrar: (id: string, nombre: string) => Promise<boolean>
  onEliminar: (id: string) => Promise<boolean>
  onSalir: (id: string) => Promise<boolean>
  onCerrar: () => void
  avisar: (mensaje: string) => void
}

type Pendiente = { id: string; email: string; created_at: string }
type Confirmacion = { tipo: 'salir' } | { tipo: 'eliminar' } | { tipo: 'quitar'; miembro: MiembroWorkspace }

function mensajeDe(e: unknown): string {
  return e instanceof Error ? e.message : 'Error desconocido'
}

/** Hoja de administración del workspace activo: nombre, miembros, invitaciones y salir/eliminar. */
export function HojaWorkspace({ workspace, userId, repo, onRenombrar, onEliminar, onSalir, onCerrar, avisar }: Props) {
  const { id } = workspace
  const esDueno = workspace.rol === 'dueno'

  const [miembros, setMiembros] = useState<MiembroWorkspace[]>([])
  const [pendientes, setPendientes] = useState<Pendiente[]>([])
  const [cargando, setCargando] = useState(true)
  const [errorCarga, setErrorCarga] = useState<string | null>(null)

  const [nombre, setNombre] = useState(workspace.nombre)
  const [guardandoNombre, setGuardandoNombre] = useState(false)

  const [correo, setCorreo] = useState('')
  const [invitando, setInvitando] = useState(false)
  const [errorInvitar, setErrorInvitar] = useState<string | null>(null)
  const [ultimoInvitado, setUltimoInvitado] = useState<string | null>(null)

  const [confirmacion, setConfirmacion] = useState<Confirmacion | null>(null)
  const [errorAccion, setErrorAccion] = useState<string | null>(null)

  const cargar = useCallback(async () => {
    try {
      const [m, p] = await Promise.all([repo.miembros(id), esDueno ? repo.invitacionesDe(id) : Promise.resolve([])])
      setMiembros([...m].sort((a, b) => Number(b.rol === 'dueno') - Number(a.rol === 'dueno')))
      setPendientes(p)
      setErrorCarga(null)
    } catch (e) {
      setErrorCarga(mensajeDe(e))
    } finally {
      setCargando(false)
    }
  }, [repo, id, esDueno])

  useEffect(() => {
    void cargar()
  }, [cargar])

  const nombreLimpio = nombre.trim()
  const nombreCambio = nombreLimpio !== workspace.nombre && nombreLimpio.length > 0

  const guardarNombre = async (e: FormEvent) => {
    e.preventDefault()
    if (!nombreCambio || guardandoNombre) return
    setGuardandoNombre(true)
    try {
      if (await onRenombrar(id, nombreLimpio)) avisar('Nombre actualizado')
    } finally {
      setGuardandoNombre(false)
    }
  }

  const invitar = async (e: FormEvent) => {
    e.preventDefault()
    if (invitando) return
    setErrorInvitar(null)
    let email: string
    try {
      email = normalizarEmail(correo)
    } catch (err) {
      setErrorInvitar(mensajeDe(err))
      return
    }
    setInvitando(true)
    try {
      await repo.invitar(id, email)
      setUltimoInvitado(email)
      setCorreo('')
      await cargar()
    } catch (err) {
      setErrorInvitar(mensajeDe(err))
    } finally {
      setInvitando(false)
    }
  }

  const accion = async (hacer: () => Promise<void>) => {
    setErrorAccion(null)
    try {
      await hacer()
      await cargar()
    } catch (err) {
      setErrorAccion(mensajeDe(err))
    }
  }

  const confirmar = async () => {
    const c = confirmacion
    setConfirmacion(null)
    if (!c) return
    if (c.tipo === 'quitar') {
      await accion(() => repo.quitarMiembro(id, c.miembro.user_id))
      return
    }
    // Al salir o eliminar, `Despensa` pasa a otro workspace (o a la bienvenida) y esta hoja se desmonta.
    const ok = await (c.tipo === 'salir' ? onSalir(id) : onEliminar(id))
    if (ok) onCerrar()
  }

  return (
    <Dialogo titulo="Workspace" onCerrar={onCerrar}>
      <div className="flex flex-col gap-7">
        <Seccion titulo="Nombre">
          {esDueno ? (
            <form onSubmit={(e) => void guardarNombre(e)} className="flex gap-2">
              <input
                className="campo min-w-0 flex-1"
                aria-label="Nombre del workspace"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                maxLength={60}
                autoComplete="off"
              />
              <button type="submit" className="btn-primario h-12 rounded-xl" disabled={!nombreCambio || guardandoNombre}>
                {guardandoNombre ? <LoaderCircle size={18} className="animate-spin" /> : 'Guardar'}
              </button>
            </form>
          ) : (
            <p className="px-1 text-[1.0625rem] font-medium">{workspace.nombre}</p>
          )}
        </Seccion>

        <Seccion titulo="Miembros">
          {cargando ? (
            <p className="px-1 text-sm text-tinta-3">Cargando…</p>
          ) : errorCarga ? (
            <div role="alert" className="flex flex-col items-start gap-2 rounded-xl bg-peligro-suave px-4 py-3 text-sm text-peligro">
              <p>{errorCarga}</p>
              <button type="button" className="font-semibold underline" onClick={() => void cargar()}>
                Reintentar
              </button>
            </div>
          ) : (
            <ul className="overflow-hidden rounded-2xl border border-linea">
              {miembros.map((m) => {
                const yo = m.user_id === userId
                return (
                  <li key={m.user_id} className="flex min-h-14 items-center gap-3 border-b border-linea bg-superficie px-3.5 py-2 last:border-b-0">
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-acento-suave text-sm font-semibold text-acento-tinta uppercase" aria-hidden="true">
                      {m.email.charAt(0)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline gap-1.5 text-[0.9375rem] font-medium">
                        <span className="min-w-0 truncate">{m.email}</span>
                        {yo && <span className="shrink-0 text-[0.8125rem] font-normal text-tinta-3">(tú)</span>}
                      </span>
                      <span className="block text-[0.8125rem] text-tinta-3">{m.rol === 'dueno' ? 'Dueño' : 'Miembro'}</span>
                    </span>
                    {esDueno && !yo && m.rol !== 'dueno' && (
                      <button
                        type="button"
                        className="btn-fantasma h-10 rounded-xl px-3 text-sm text-peligro hover:text-peligro"
                        aria-label={`Quitar a ${m.email}`}
                        onClick={() => setConfirmacion({ tipo: 'quitar', miembro: m })}
                      >
                        <UserMinus size={16} aria-hidden="true" /> Quitar
                      </button>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </Seccion>

        {esDueno && (
          <Seccion titulo="Invitar">
            <form onSubmit={(e) => void invitar(e)} noValidate className="flex flex-col gap-2">
              <label className="flex flex-col gap-2">
                <span className="etiqueta-campo">Correo de la persona</span>
                <span className="flex gap-2">
                  <input
                    className="campo min-w-0 flex-1"
                    type="email"
                    inputMode="email"
                    autoCapitalize="none"
                    autoComplete="off"
                    placeholder="nombre@correo.com"
                    value={correo}
                    onChange={(e) => {
                      setCorreo(e.target.value)
                      setErrorInvitar(null)
                    }}
                    aria-invalid={errorInvitar ? true : undefined}
                  />
                  <button type="submit" className="btn-primario h-12 rounded-xl" disabled={invitando}>
                    {invitando ? <LoaderCircle size={18} className="animate-spin" /> : <Send size={17} aria-hidden="true" />}
                    Invitar
                  </button>
                </span>
              </label>
              {errorInvitar && (
                <p role="alert" className="rounded-xl bg-peligro-suave px-4 py-2.5 text-sm text-peligro">
                  {errorInvitar}
                </p>
              )}
            </form>

            {ultimoInvitado && (
              <div className="mt-3 flex flex-col gap-2 rounded-2xl bg-acento-suave p-4 text-acento-tinta">
                <p className="text-sm">
                  Invitación lista para <strong className="font-semibold break-all">{ultimoInvitado}</strong>. Avísale por WhatsApp.
                </p>
                <a
                  className="btn-primario h-12"
                  href={enlaceWhatsApp(textoInvitacion(workspace.nombre, ultimoInvitado, window.location.origin))}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <MessageCircle size={18} aria-hidden="true" /> Compartir por WhatsApp
                </a>
              </div>
            )}

            {pendientes.length > 0 && (
              <div className="mt-4">
                <h4 className="mb-2 px-1 text-[0.8125rem] font-semibold text-tinta-2">Invitaciones pendientes</h4>
                <ul className="overflow-hidden rounded-2xl border border-linea">
                  {pendientes.map((p) => (
                    <li key={p.id} className="flex min-h-14 items-center gap-3 border-b border-linea bg-superficie px-3.5 py-2 last:border-b-0">
                      <span className="min-w-0 flex-1 truncate text-[0.9375rem]">{p.email}</span>
                      <button
                        type="button"
                        className="btn-fantasma h-10 rounded-xl px-3 text-sm"
                        aria-label={`Cancelar invitación a ${p.email}`}
                        onClick={() => void accion(() => repo.cancelarInvitacion(p.id))}
                      >
                        <X size={16} aria-hidden="true" /> Cancelar
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Seccion>
        )}

        {errorAccion && (
          <p role="alert" className="rounded-xl bg-peligro-suave px-4 py-3 text-sm text-peligro">
            {errorAccion}
          </p>
        )}

        <div className="border-t border-linea pt-5">
          {esDueno ? (
            <button
              type="button"
              className="btn-secundario h-12 w-full text-peligro"
              onClick={() => setConfirmacion({ tipo: 'eliminar' })}
            >
              <Trash2 size={18} aria-hidden="true" /> Eliminar workspace
            </button>
          ) : (
            <button type="button" className="btn-secundario h-12 w-full text-peligro" onClick={() => setConfirmacion({ tipo: 'salir' })}>
              <LogOut size={18} aria-hidden="true" /> Salir del workspace
            </button>
          )}
        </div>
      </div>

      {confirmacion && (
        <Confirmar
          titulo={
            confirmacion.tipo === 'eliminar'
              ? '¿Eliminar workspace?'
              : confirmacion.tipo === 'salir'
                ? '¿Salir del workspace?'
                : `¿Quitar a ${confirmacion.miembro.email}?`
          }
          mensaje={
            confirmacion.tipo === 'eliminar'
              ? `Se eliminará «${workspace.nombre}» con todos sus productos y fotos, para todos sus miembros. No se puede deshacer.`
              : confirmacion.tipo === 'salir'
                ? `Dejarás de ver «${workspace.nombre}». Para volver, el dueño tendrá que invitarte otra vez.`
                : `Ya no podrá ver ni editar «${workspace.nombre}».`
          }
          confirmarTexto={confirmacion.tipo === 'eliminar' ? 'Eliminar' : confirmacion.tipo === 'salir' ? 'Salir' : 'Quitar'}
          peligro
          onConfirmar={() => void confirmar()}
          onCancelar={() => setConfirmacion(null)}
        />
      )}
    </Dialogo>
  )
}

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-2.5 px-1 text-xs font-semibold tracking-wide text-tinta-3 uppercase">{titulo}</h3>
      {children}
    </section>
  )
}
