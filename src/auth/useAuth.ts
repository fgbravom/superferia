import { useCallback, useEffect, useState } from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'

export type EstadoAuth =
  | { tipo: 'cargando' }
  | { tipo: 'sin-sesion' }
  | { tipo: 'verificando' }
  | { tipo: 'no-autorizado'; email: string }
  | { tipo: 'error'; mensaje: string }
  | { tipo: 'autorizado'; email: string }

type Miembro = 'si' | 'no' | { error: string }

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
  // Resultado de la consulta a `miembros`, atado al correo consultado para no reusarlo con otra cuenta.
  const [consulta, setConsulta] = useState<{ email: string; miembro: Miembro } | null>(null)

  useEffect(() => {
    void cliente.auth.getSession().then(({ data }) => setSession(data.session))
    // Solo se guarda la sesión: consultar la base dentro de este callback puede bloquear el cliente.
    const { data } = cliente.auth.onAuthStateChange((_evento, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [cliente])

  const email = session?.user.email?.toLowerCase() ?? null

  useEffect(() => {
    if (!email) return
    let vigente = true
    void cliente
      .from('miembros')
      .select('email')
      .eq('email', email)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!vigente) return
        setConsulta({ email, miembro: error ? { error: error.message } : data ? 'si' : 'no' })
      })
    return () => {
      vigente = false
    }
  }, [cliente, email])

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
      const { data, error } = await cliente.auth.signUp({ email: correo.trim(), password: clave })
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

  const miembro = consulta && consulta.email === email ? consulta.miembro : 'verificando'
  let estado: EstadoAuth
  if (session === undefined) estado = { tipo: 'cargando' }
  else if (!session || !email) estado = { tipo: 'sin-sesion' }
  else if (miembro === 'verificando') estado = { tipo: 'verificando' }
  else if (miembro === 'si') estado = { tipo: 'autorizado', email }
  else if (miembro === 'no') estado = { tipo: 'no-autorizado', email }
  else estado = { tipo: 'error', mensaje: miembro.error }

  return { estado, entrar, registrar, salir }
}
