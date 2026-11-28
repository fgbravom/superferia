import type { SupabaseClient } from '@supabase/supabase-js'
import type { Invitacion, MiembroWorkspace, Workspace } from '../domain/workspaces'
import { normalizarEmail } from '../domain/workspaces'

const BUCKET = 'productos'
const PAGINA_STORAGE = 100
const MAX_PAGINAS_STORAGE = 50

/**
 * Traduce los errores conocidos buscando palabras clave en el mensaje; si ninguna calza, deja el original.
 * Textos que se esperan de las RPC (`raise exception` en la migración 0005), sin importar mayúsculas ni tildes
 * en lo posible:
 *  - 'no autorizado'  -> no soy dueño / no soy miembro / sin sesión (también "permission denied" y RLS de PostgREST)
 *  - 'ya es miembro'  -> `invitar` a alguien que ya está dentro
 *  - 'limite'         -> `crear_workspace` pasado de los 10 propios (acepta 'límite')
 *  - 'no confirmado'  -> correo sin confirmar (`crear_workspace`, `aceptar_invitacion`; acepta 'sin confirmar')
 *  - 'propio correo'  -> `invitar` a mi mismo correo
 * Los demás (nombre o correo inválido) llegan tal cual.
 */
export function traducirError(mensaje: string): string {
  if (/ya es miembro|already.*member/i.test(mensaje)) return 'Esa persona ya es miembro de este workspace.'
  if (/l[ií]mite|limite/i.test(mensaje)) return 'Llegaste al límite de workspaces propios (10).'
  if (/no confirmado|sin confirmar|not confirmed/i.test(mensaje)) {
    return 'Debes confirmar tu correo antes de hacer esto.'
  }
  if (/propio correo|tu mismo|ti mismo/i.test(mensaje)) return 'No puedes invitarte a ti mismo.'
  if (/no autorizado|permission denied|row-level security|no es miembro|no eres miembro|no soy miembro/i.test(mensaje)) {
    return 'No tienes permiso para hacer esto.'
  }
  return mensaje
}

// Los errores de PostgREST no son instancias de Error: se envuelven (traducidos) para mostrar el mensaje.
function fallar(error: { message: string }): never {
  throw new Error(traducirError(error.message))
}

function validarNombre(nombre: string): string {
  const limpio = nombre.trim()
  if (!limpio) throw new Error('Escribe un nombre para el workspace.')
  if (limpio.length > 60) throw new Error('El nombre es muy largo (máximo 60 caracteres).')
  return limpio
}

/**
 * Operaciones sobre workspaces, miembros e invitaciones. Los `delete` nunca encadenan `.select()`:
 * la lectura posterior se evalúa cuando ya no eres miembro y falla. Consecuencia: si RLS rechaza un
 * delete en silencio (0 filas), no hay error que mostrar.
 */
export class RepoWorkspaces {
  constructor(private readonly cliente: SupabaseClient) {}

  async listar(): Promise<Workspace[]> {
    const { data, error } = await this.cliente.rpc('mis_workspaces')
    if (error) fallar(error)
    return (data ?? []) as Workspace[]
  }

  async invitaciones(): Promise<Invitacion[]> {
    const { data, error } = await this.cliente.rpc('mis_invitaciones')
    if (error) fallar(error)
    return (data ?? []) as Invitacion[]
  }

  /** Crea el workspace (yo quedo como dueño) y devuelve su id. */
  async crear(nombre: string): Promise<string> {
    const { data, error } = await this.cliente.rpc('crear_workspace', { p_nombre: validarNombre(nombre) })
    if (error) fallar(error)
    return data as string
  }

  async renombrar(id: string, nombre: string): Promise<void> {
    const { error } = await this.cliente.from('workspaces').update({ nombre: validarNombre(nombre) }).eq('id', id)
    if (error) fallar(error)
  }

  /** Borra primero las fotos (después del cascade ya no sería miembro y Storage negaría el borrado) y luego el workspace. */
  async eliminar(id: string): Promise<void> {
    await this.borrarFotos(id)
    const { error } = await this.cliente.from('workspaces').delete().eq('id', id)
    if (error) fallar(error)
  }

  // Limpieza de mejor esfuerzo: si falla algo, las fotos quedan huérfanas pero el workspace se elimina igual.
  private async borrarFotos(id: string): Promise<void> {
    try {
      const bucket = this.cliente.storage.from(BUCKET)
      for (let pagina = 0; pagina < MAX_PAGINAS_STORAGE; pagina++) {
        // Siempre desde 0: lo ya borrado sale de la lista.
        const { data, error } = await bucket.list(id, { limit: PAGINA_STORAGE })
        if (error || !data || data.length === 0) return
        const { error: errorBorrar } = await bucket.remove(data.map((o) => `${id}/${o.name}`))
        if (errorBorrar || data.length < PAGINA_STORAGE) return
      }
    } catch {
      // sin bloquear
    }
  }

  async miembros(id: string): Promise<MiembroWorkspace[]> {
    const { data, error } = await this.cliente.rpc('miembros_de', { p_workspace: id })
    if (error) fallar(error)
    return (data ?? []) as MiembroWorkspace[]
  }

  /** Invita por correo (se normaliza antes de enviar) y devuelve el id de la invitación. */
  async invitar(id: string, email: string): Promise<string> {
    const { data, error } = await this.cliente.rpc('invitar', { p_workspace: id, p_email: normalizarEmail(email) })
    if (error) fallar(error)
    return data as string
  }

  /** Invitaciones pendientes de un workspace (solo las ve el dueño). */
  async invitacionesDe(id: string): Promise<Array<{ id: string; email: string; created_at: string }>> {
    const { data, error } = await this.cliente
      .from('invitaciones')
      .select('id, email, created_at')
      .eq('workspace_id', id)
      .order('created_at')
    if (error) fallar(error)
    return (data ?? []) as Array<{ id: string; email: string; created_at: string }>
  }

  /** Cancelar (dueño) y rechazar (invitado) son el mismo delete; RLS decide quién puede. */
  async cancelarInvitacion(id: string): Promise<void> {
    const { error } = await this.cliente.from('invitaciones').delete().eq('id', id)
    if (error) fallar(error)
  }

  async rechazarInvitacion(id: string): Promise<void> {
    return this.cancelarInvitacion(id)
  }

  /** Acepta la invitación y devuelve el id del workspace al que entré. */
  async aceptar(id: string): Promise<string> {
    const { data, error } = await this.cliente.rpc('aceptar_invitacion', { p_id: id })
    if (error) fallar(error)
    return data as string
  }

  /** Salir (yo mismo, si no soy dueño) y quitar a otro (dueño) son el mismo delete; RLS decide quién puede. */
  async salir(workspaceId: string, userId: string): Promise<void> {
    const { error } = await this.cliente
      .from('workspace_miembros')
      .delete()
      .eq('workspace_id', workspaceId)
      .eq('user_id', userId)
    if (error) fallar(error)
  }

  async quitarMiembro(workspaceId: string, userId: string): Promise<void> {
    return this.salir(workspaceId, userId)
  }
}
