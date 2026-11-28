export type RolWorkspace = 'dueno' | 'miembro'

/** Workspace visible para mí (`mis_workspaces`): `rol` es el mío dentro de él. */
export interface Workspace {
  id: string
  nombre: string
  dueno: string
  rol: RolWorkspace
  created_at: string
}

/** Invitación dirigida a mi correo (`mis_invitaciones`). */
export interface Invitacion {
  id: string
  workspace_id: string
  workspace_nombre: string
  invitado_por_email: string | null
  created_at: string
}

export interface MiembroWorkspace {
  user_id: string
  email: string
  rol: RolWorkspace
  created_at: string
}

/** El guardado si sigue existiendo; si no, el primero; null si no hay ninguno. */
export function elegirActivo(workspaces: Workspace[], idGuardado: string | null): string | null {
  if (idGuardado && workspaces.some((w) => w.id === idGuardado)) return idGuardado
  return workspaces[0]?.id ?? null
}

// Validación básica a propósito: la definitiva la hace Supabase al enviar el correo de confirmación.
const FORMATO_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Correo recortado y en minúscula (así lo guarda la base). Lanza Error en español si no calza. */
export function normalizarEmail(texto: string): string {
  const email = texto.trim().toLowerCase()
  if (!email) throw new Error('Escribe un correo.')
  if (!FORMATO_EMAIL.test(email)) throw new Error('El correo no es válido.')
  return email
}

/** Texto que el dueño manda por WhatsApp a quien invita. */
export function textoInvitacion(nombre: string, correo: string, origen: string): string {
  return `Te invité a «${nombre}» en SuperFeria: ${origen}. Crea tu cuenta con ${correo} y acepta la invitación.`
}

export function enlaceWhatsApp(texto: string): string {
  return `https://wa.me/?text=${encodeURIComponent(texto)}`
}
