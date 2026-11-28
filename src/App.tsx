import { useCallback, useMemo } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { Despensa } from './Despensa'
import { Login } from './auth/Login'
import { PantallaMensaje } from './auth/PantallaMensaje'
import { useAuth } from './auth/useAuth'
import { crearWorkspaceConLista } from './data/crearConLista'
import { RepoLocal } from './data/repoLocal'
import { RepoSupabase } from './data/repoSupabase'
import { RepoWorkspaces } from './data/repoWorkspaces'
import { supabase } from './data/supabase'
import { useWorkspaces } from './data/useWorkspaces'
import { PantallaBienvenida } from './ui/PantallaBienvenida'
import type { ContextoWorkspaces } from './ui/tiposWorkspaces'
import { Toast } from './ui/Toast'
import { useToast } from './ui/useToast'

// Una sola instancia por sesión de la app (la de Supabase se crea tras el login).
const repoLocal = supabase ? null : new RepoLocal()

export default function App() {
  if (supabase) return <ConAuth cliente={supabase} />
  return <Despensa repo={repoLocal!} />
}

function ConAuth({ cliente }: { cliente: SupabaseClient }) {
  const { estado, entrar, registrar, salir } = useAuth(cliente)

  switch (estado.tipo) {
    case 'cargando':
      return <PantallaMensaje titulo="Cargando…" />
    case 'sin-sesion':
      return <Login onEntrar={entrar} onRegistrar={registrar} />
    case 'autorizado':
      return <ConWorkspace cliente={cliente} email={estado.email} userId={estado.userId} onSalir={() => void salir()} />
  }
}

function ConWorkspace({
  cliente,
  email,
  userId,
  onSalir,
}: {
  cliente: SupabaseClient
  email: string
  userId: string
  onSalir: () => void
}) {
  // El aviso de errores de las acciones de workspace (crear, aceptar, salir…) vive aquí, no en Despensa:
  // también tiene que verse en la bienvenida, donde Despensa no existe. `mostrar` es estable.
  const { toast, mostrar, cerrar } = useToast()
  const repoWs = useMemo(() => new RepoWorkspaces(cliente), [cliente])
  const { workspaces, invitaciones, activo, cargando, error, activar, renombrar, eliminar, salir, aceptar, rechazar, recargar } =
    useWorkspaces(repoWs, userId, mostrar)
  const activoId = activo?.id ?? null
  const repo = useMemo(() => (activoId ? new RepoSupabase(cliente, activoId) : null), [cliente, activoId])

  // No usa `crear` del hook: este activa el workspace apenas existe, y con la lista de ejemplo Despensa
  // se montaría (y cargaría vacío) mientras `replaceAll` aún corre. Aquí se crea, se llena y recién ahí se activa.
  const crear = useCallback(
    async (nombre: string, conSemilla: boolean) => {
      try {
        const { id, avisoSemilla } = await crearWorkspaceConLista(
          (n) => repoWs.crear(n),
          (id, productos) => new RepoSupabase(cliente, id).replaceAll(productos),
          nombre,
          conSemilla,
        )
        await recargar()
        activar(id)
        if (avisoSemilla) mostrar(avisoSemilla)
        return true
      } catch (e) {
        mostrar(`No se pudo crear el workspace: ${e instanceof Error ? e.message : 'error desconocido'}`)
        return false
      }
    },
    [repoWs, cliente, recargar, activar, mostrar],
  )

  let contenido
  if (cargando) {
    contenido = <PantallaMensaje titulo="Cargando…" />
  } else if (!activo || !repo) {
    contenido = error ? (
      <PantallaMensaje titulo="No se pudieron cargar tus workspaces" detalle={error}>
        <button type="button" className="btn-primario mt-3" onClick={() => void recargar()}>
          Reintentar
        </button>
        <button type="button" className="btn-fantasma" onClick={onSalir}>
          Cerrar sesión
        </button>
      </PantallaMensaje>
    ) : (
      <PantallaBienvenida
        email={email}
        invitaciones={invitaciones}
        onAceptar={aceptar}
        onRechazar={rechazar}
        onCrear={crear}
        onSalir={onSalir}
      />
    )
  } else {
    const contexto: ContextoWorkspaces = {
      repo: repoWs,
      userId,
      workspaces,
      activo,
      invitaciones,
      onActivar: activar,
      onCrear: crear,
      onRenombrar: renombrar,
      onEliminar: eliminar,
      onSalir: salir,
      onAceptar: aceptar,
      onRechazar: rechazar,
    }
    // El `key` reinicia el estado de la lista (y de sus diálogos) al cambiar de workspace.
    contenido = <Despensa key={activo.id} repo={repo} email={email} onSalir={onSalir} workspaces={contexto} />
  }

  return (
    <>
      {contenido}
      <Toast toast={toast} onCerrar={cerrar} />
    </>
  )
}
