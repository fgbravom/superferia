import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { elegirActivo, type Invitacion, type Workspace } from '../domain/workspaces'
import type { RepoWorkspaces } from './repoWorkspaces'

/** Lo que usa el hook del repo (las pruebas lo reemplazan por uno falso). */
export type ApiWorkspaces = Pick<
  RepoWorkspaces,
  'listar' | 'invitaciones' | 'crear' | 'renombrar' | 'eliminar' | 'aceptar' | 'rechazarInvitacion' | 'salir'
>

function mensajeDe(e: unknown): string {
  return e instanceof Error ? e.message : 'Error desconocido'
}

const claveActivo = (userId: string) => `superferia:workspace:${userId}`

// localStorage puede fallar o no existir (modo privado, cuota): nunca debe romper la app.
function leerGuardado(userId: string): string | null {
  try {
    return localStorage.getItem(claveActivo(userId))
  } catch {
    return null
  }
}

function escribirGuardado(userId: string, id: string | null): void {
  try {
    if (id) localStorage.setItem(claveActivo(userId), id)
    else localStorage.removeItem(claveActivo(userId))
  } catch {
    // sin persistencia: se elegirá el primero la próxima vez
  }
}

/**
 * Mis workspaces e invitaciones, con el activo recordado por usuario. Cada acción llama al repo y
 * recarga; si falla, avisa con `avisar` y devuelve false (o null cuando devolvería un id).
 */
export function useWorkspaces(repo: ApiWorkspaces, userId: string, avisar: (mensaje: string) => void) {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([])
  const [invitaciones, setInvitaciones] = useState<Invitacion[]>([])
  const [idGuardado, setIdGuardado] = useState<string | null>(() => leerGuardado(userId))
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Solo vale la última lectura: una respuesta vieja no debe pisar a una más nueva.
  const ultima = useRef(0)

  const recargar = useCallback(async () => {
    const mia = ++ultima.current
    try {
      // Un fallo de invitaciones no debe tumbar la carga de workspaces: se muestran y las invitaciones quedan vacías.
      const [ws, inv] = await Promise.allSettled([repo.listar(), repo.invitaciones()])
      if (mia !== ultima.current) return
      if (ws.status === 'rejected') throw ws.reason
      setWorkspaces(ws.value)
      setInvitaciones(inv.status === 'fulfilled' ? inv.value : [])
      setError(null)
    } catch (e) {
      if (mia === ultima.current) setError(mensajeDe(e))
    } finally {
      if (mia === ultima.current) setCargando(false)
    }
  }, [repo])

  useEffect(() => {
    setIdGuardado(leerGuardado(userId))
    setWorkspaces([])
    setInvitaciones([])
    setCargando(true)
    void recargar()
  }, [userId, recargar])

  // Al volver a la pestaña se recarga, para ver invitaciones nuevas o cambios de membresía.
  useEffect(() => {
    const alVolver = () => {
      if (document.visibilityState === 'visible') void recargar()
    }
    window.addEventListener('focus', alVolver)
    document.addEventListener('visibilitychange', alVolver)
    return () => {
      window.removeEventListener('focus', alVolver)
      document.removeEventListener('visibilitychange', alVolver)
    }
  }, [recargar])

  const idActivo = elegirActivo(workspaces, idGuardado)
  const activo = useMemo(() => workspaces.find((w) => w.id === idActivo) ?? null, [workspaces, idActivo])

  const activar = useCallback(
    (id: string) => {
      setIdGuardado(id)
      escribirGuardado(userId, id)
    },
    [userId],
  )

  // Tras salir o eliminar, se quita del estado local sin esperar la recarga (si falla, no debe quedar activo un
  // workspace que ya no es mío) y se descarta cualquier lectura en vuelo, que podría traerlo de vuelta.
  const olvidar = useCallback(
    (id: string) => {
      ultima.current++
      setWorkspaces((ws) => ws.filter((w) => w.id !== id))
      if (leerGuardado(userId) === id) escribirGuardado(userId, null)
      setIdGuardado((g) => (g === id ? null : g))
    },
    [userId],
  )

  const ejecutar = useCallback(
    async <T,>(accion: () => Promise<T>, fallo: string, alFallar: T): Promise<T> => {
      try {
        return await accion()
      } catch (e) {
        avisar(`${fallo}: ${mensajeDe(e)}`)
        return alFallar
      }
    },
    [avisar],
  )

  /** Crea el workspace, lo recarga y lo deja activo. Devuelve su id (null si falló). */
  const crear = useCallback(
    (nombre: string) =>
      ejecutar<string | null>(
        async () => {
          const id = await repo.crear(nombre)
          await recargar()
          activar(id)
          return id
        },
        'No se pudo crear el workspace',
        null,
      ),
    [repo, recargar, activar, ejecutar],
  )

  const renombrar = useCallback(
    (id: string, nombre: string) =>
      ejecutar(
        async () => {
          await repo.renombrar(id, nombre)
          await recargar()
          return true
        },
        'No se pudo renombrar el workspace',
        false,
      ),
    [repo, recargar, ejecutar],
  )

  const eliminar = useCallback(
    (id: string) =>
      ejecutar(
        async () => {
          await repo.eliminar(id)
          olvidar(id)
          await recargar()
          return true
        },
        'No se pudo eliminar el workspace',
        false,
      ),
    [repo, recargar, olvidar, ejecutar],
  )

  /** Sale del workspace (yo mismo) y pasa a otro. */
  const salir = useCallback(
    (id: string) =>
      ejecutar(
        async () => {
          await repo.salir(id, userId)
          olvidar(id)
          await recargar()
          return true
        },
        'No se pudo salir del workspace',
        false,
      ),
    [repo, userId, recargar, olvidar, ejecutar],
  )

  /** Acepta la invitación y deja activo ese workspace. Devuelve su id (null si falló). */
  const aceptar = useCallback(
    (invitacionId: string) =>
      ejecutar<string | null>(
        async () => {
          const id = await repo.aceptar(invitacionId)
          await recargar()
          activar(id)
          return id
        },
        'No se pudo aceptar la invitación',
        null,
      ),
    [repo, recargar, activar, ejecutar],
  )

  const rechazar = useCallback(
    (invitacionId: string) =>
      ejecutar(
        async () => {
          await repo.rechazarInvitacion(invitacionId)
          await recargar()
          return true
        },
        'No se pudo rechazar la invitación',
        false,
      ),
    [repo, recargar, ejecutar],
  )

  return {
    workspaces,
    invitaciones,
    activo,
    cargando,
    error,
    activar,
    crear,
    renombrar,
    eliminar,
    salir,
    aceptar,
    rechazar,
    recargar,
  }
}
