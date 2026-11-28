import { useState, type FormEvent } from 'react'
import { Marca } from '../ui/Navegacion'

interface Props {
  onEntrar: (correo: string, clave: string) => Promise<string | null>
  onRegistrar: (correo: string, clave: string) => Promise<{ ok: boolean; mensaje: string }>
}

export function Login({ onEntrar, onRegistrar }: Props) {
  const [creando, setCreando] = useState(false)
  const [correo, setCorreo] = useState('')
  const [clave, setClave] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null)

  const alEnviar = async (e: FormEvent) => {
    e.preventDefault()
    setEnviando(true)
    setAviso(null)
    if (creando) {
      const r = await onRegistrar(correo, clave)
      setAviso({ ok: r.ok, texto: r.mensaje })
    } else {
      const error = await onEntrar(correo, clave)
      if (error) setAviso({ ok: false, texto: error })
    }
    setEnviando(false)
  }

  return (
    <main className="grid min-h-dvh place-items-center px-5 py-10">
      <div className="w-full max-w-sm rounded-[2rem] border border-linea bg-superficie p-7 shadow-flota sm:p-9">
        <div className="flex flex-col items-center gap-4">
          <Marca grande />
          <h1 className="text-2xl font-semibold tracking-tight">SuperFeria</h1>
        </div>
        <p className="mt-1 text-center text-tinta-2">
          {creando ? 'Crea tu cuenta' : 'Entra con tu correo y contraseña'}
        </p>

        <form onSubmit={(e) => void alEnviar(e)} className="mt-8 flex flex-col gap-4">
          <label className="flex flex-col gap-2">
            <span className="etiqueta-campo">Correo</span>
            <input
              className="campo"
              type="email"
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              autoComplete="email"
              autoCapitalize="none"
              required
            />
          </label>
          <label className="flex flex-col gap-2">
            <span className="etiqueta-campo">Contraseña</span>
            <input
              className="campo"
              type="password"
              value={clave}
              onChange={(e) => setClave(e.target.value)}
              autoComplete={creando ? 'new-password' : 'current-password'}
              minLength={6}
              required
            />
          </label>

          {aviso && (
            <p
              role="alert"
              className={`rounded-xl px-4 py-3 text-sm leading-relaxed ${
                aviso.ok ? 'bg-acento-suave text-acento-tinta' : 'bg-peligro-suave text-peligro'
              }`}
            >
              {aviso.texto}
            </p>
          )}

          <button type="submit" className="btn-primario mt-1 h-12" disabled={enviando}>
            {enviando ? 'Un momento…' : creando ? 'Crear cuenta' : 'Entrar'}
          </button>
        </form>

        <button
          type="button"
          className="btn-fantasma mt-3 w-full text-sm text-acento hover:text-acento"
          onClick={() => {
            setCreando((c) => !c)
            setAviso(null)
          }}
        >
          {creando ? 'Ya tengo cuenta, entrar' : 'Crear cuenta'}
        </button>
      </div>
    </main>
  )
}
