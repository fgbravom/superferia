import { useMemo } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { Despensa } from './Despensa'
import { Login } from './auth/Login'
import { PantallaMensaje } from './auth/PantallaMensaje'
import { useAuth } from './auth/useAuth'
import { RepoLocal } from './data/repoLocal'
import { RepoSupabase } from './data/repoSupabase'
import { supabase } from './data/supabase'

// Una sola instancia por sesión de la app (la de Supabase se crea tras el login).
const repoLocal = supabase ? null : new RepoLocal()

export default function App() {
  if (supabase) return <ConAuth cliente={supabase} />
  return <Despensa repo={repoLocal!} />
}

function ConAuth({ cliente }: { cliente: SupabaseClient }) {
  const { estado, entrar, registrar, salir } = useAuth(cliente)
  const repo = useMemo(() => new RepoSupabase(cliente), [cliente])

  switch (estado.tipo) {
    case 'cargando':
    case 'verificando':
      return <PantallaMensaje titulo="Cargando…" />
    case 'sin-sesion':
      return <Login onEntrar={entrar} onRegistrar={registrar} />
    case 'no-autorizado':
      return (
        <PantallaMensaje titulo="Tu correo no está autorizado para usar SuperFeria" detalle={estado.email}>
          <button type="button" className="btn-primario mt-3" onClick={() => void salir()}>
            Cerrar sesión
          </button>
        </PantallaMensaje>
      )
    case 'error':
      return (
        <PantallaMensaje titulo="No se pudo verificar tu acceso" detalle={estado.mensaje}>
          <button type="button" className="btn-primario mt-3" onClick={() => void salir()}>
            Cerrar sesión
          </button>
        </PantallaMensaje>
      )
    case 'autorizado':
      return <Despensa repo={repo} email={estado.email} onSalir={() => void salir()} />
  }
}
