import { useCallback, useEffect, useState } from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'

export type EstadoAuth =
  | { tipo: 'cargando' }
  | { tipo: 'sin-sesion' }
  | { tipo: 'autorizado'; email: string; userId: string }

function traducir(mensaje: string): string {
  if (/invalid login credentials/i.test(mensaje)) return 'Correo o contraseña incorrectos.'
  if (/email not confirmed/i.test(mensaje)) return 'Debes confirmar tu correo antes de entrar.'
  if (/already registered/i.test(mensaje)) return 'Ese correo ya tiene una cuenta. Prueba entrar.'
  if (/password should be at least/i.test(mensaje)) return 'La contraseña es muy corta (mínimo 6 caracteres).'
  return mensaje
}

export function useAuth(cliente: SupabaseClient) {
  // undefined = aún no se sabe si hay sesión guardada.
  const [session, setSession] = useState<Session | null | undefined>(undefined)

  useEffect(() => {
    void cliente.auth.getSession().then(({ data }) => setSession(data.session))
    // Solo se guarda la sesión: consultar la base dentro de este callback puede bloquear el cliente.
    const { data } = cliente.auth.onAuthStateChange((_evento, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [cliente])

  const email = session?.user.email?.toLowerCase() ?? null

  const entrar = useCallback(
    async (correo: string, clave: string): Promise<string | null> => {
      const { error } = await cliente.auth.signInWithPassword({ email: correo.trim(), password: clave })
      return error ? traducir(error.message) : null
    },
    [cliente],
  )

  /** Devuelve un aviso para mostrar (éxito o error) y si salió bien. */
  const registrar = useCallback(
    async (correo: string, clave: string): Promise<{ ok: boolean; mensaje: string }> => {
      // El link del correo vuelve al sitio desde donde se registró (si está en las Redirect URLs de Supabase).
      const { data, error } = await cliente.auth.signUp({
        email: correo.trim(),
        password: clave,
        options: { emailRedirectTo: window.location.origin },
      })
      if (error) return { ok: false, mensaje: traducir(error.message) }
      return {
        ok: true,
        mensaje: data.session
          ? 'Cuenta creada.'
          : 'Cuenta creada. Puede que debas confirmar tu correo (revisa tu bandeja) antes de entrar.',
      }
    },
    [cliente],
  )

  const salir = useCallback(async () => {
    await cliente.auth.signOut()
  }, [cliente])

  // El acceso lo da la pertenencia a un workspace, no la sesión: eso lo resuelve useWorkspaces.
  let estado: EstadoAuth
  if (session === undefined) estado = { tipo: 'cargando' }
  else if (!session || !email) estado = { tipo: 'sin-sesion' }
  else estado = { tipo: 'autorizado', email, userId: session.user.id }

  return { estado, entrar, registrar, salir }
}
