import type { RepoWorkspaces } from '../data/repoWorkspaces'
import type { Invitacion, Workspace } from '../domain/workspaces'

/** Lo que la hoja del workspace llama directo sobre el repo (las pruebas lo reemplazan por uno falso). */
export type ApiHojaWorkspace = Pick<RepoWorkspaces, 'miembros' | 'invitar' | 'invitacionesDe' | 'cancelarInvitacion' | 'quitarMiembro'>

/** Todo lo que `Despensa` necesita para el selector, el aviso de invitaciones y la hoja. Ausente en modo local. */
export interface ContextoWorkspaces {
  repo: ApiHojaWorkspace
  userId: string
  workspaces: Workspace[]
  activo: Workspace
  invitaciones: Invitacion[]
  onActivar: (id: string) => void
  /** Crea (y deja activo) un workspace; true si salió bien. Los errores ya se avisan. */
  onCrear: (nombre: string, conSemilla: boolean) => Promise<boolean>
  onRenombrar: (id: string, nombre: string) => Promise<boolean>
  onEliminar: (id: string) => Promise<boolean>
  onSalir: (id: string) => Promise<boolean>
  onAceptar: (invitacionId: string) => Promise<string | null>
  onRechazar: (invitacionId: string) => Promise<boolean>
}
