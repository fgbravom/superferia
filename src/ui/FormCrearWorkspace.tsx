import { useState, type FormEvent } from 'react'
import { LoaderCircle, Plus } from 'lucide-react'
import { Dialogo } from './Dialogo'

interface Props {
  /** true si el workspace quedó creado (y activo). Los errores los avisa quien lo implementa. */
  onCrear: (nombre: string, conSemilla: boolean) => Promise<boolean>
  onListo?: () => void
}

/** Formulario de "Crear workspace": lo usan la pantalla de bienvenida y el diálogo "Nuevo workspace". */
export function FormCrearWorkspace({ onCrear, onListo }: Props) {
  const [nombre, setNombre] = useState('')
  const [semilla, setSemilla] = useState(false)
  const [creando, setCreando] = useState(false)
  const valido = nombre.trim().length > 0

  const alEnviar = async (e: FormEvent) => {
    e.preventDefault()
    if (!valido || creando) return
    setCreando(true)
    try {
      if (await onCrear(nombre.trim(), semilla)) onListo?.()
    } finally {
      setCreando(false)
    }
  }

  return (
    <form onSubmit={(e) => void alEnviar(e)} className="flex flex-col gap-4">
      <label className="flex flex-col gap-2">
        <span className="etiqueta-campo">Nombre del workspace</span>
        <input
          className="campo"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          placeholder="Casa, Departamento…"
          maxLength={60}
          autoCapitalize="sentences"
          autoComplete="off"
          data-autofocus
          disabled={creando}
        />
      </label>

      <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-superficie-2 p-3.5 select-none">
        <input
          type="checkbox"
          checked={semilla}
          onChange={(e) => setSemilla(e.target.checked)}
          className="mt-0.5 size-5 shrink-0 accent-acento"
          disabled={creando}
        />
        <span className="text-sm">
          <span className="block font-medium">Empezar con la lista de ejemplo</span>
          <span className="block text-[0.8125rem] text-tinta-3">Carga víveres comunes para partir; después los editas.</span>
        </span>
      </label>

      <button type="submit" className="btn-primario h-12" disabled={!valido || creando}>
        {creando ? <LoaderCircle size={19} className="animate-spin" /> : <Plus size={19} strokeWidth={2.5} />}
        {creando ? (semilla ? 'Creando y cargando la lista…' : 'Creando…') : 'Crear workspace'}
      </button>
    </form>
  )
}

export function DialogoNuevoWorkspace({ onCrear, onCerrar }: { onCrear: Props['onCrear']; onCerrar: () => void }) {
  return (
    <Dialogo titulo="Nuevo workspace" onCerrar={onCerrar}>
      <FormCrearWorkspace onCrear={onCrear} onListo={onCerrar} />
    </Dialogo>
  )
}
