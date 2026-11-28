import { useCallback, useEffect, useRef, useState } from 'react'

export interface AccionToast {
  etiqueta: string
  onClick: () => void
}

export interface EstadoToast {
  id: number
  mensaje: string
  accion?: AccionToast
}

const DURACION_MS = 4000

export function useToast() {
  const [toast, setToast] = useState<EstadoToast | null>(null)
  const contador = useRef(0)
  const temporizador = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const cerrar = useCallback(() => {
    clearTimeout(temporizador.current)
    setToast(null)
  }, [])

  const mostrar = useCallback((mensaje: string, accion?: AccionToast) => {
    clearTimeout(temporizador.current)
    const id = ++contador.current
    setToast({ id, mensaje, accion })
    temporizador.current = setTimeout(() => setToast((t) => (t?.id === id ? null : t)), DURACION_MS)
  }, [])

  useEffect(() => () => clearTimeout(temporizador.current), [])

  return { toast, mostrar, cerrar }
}
