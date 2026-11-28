import { useCallback, useEffect, useRef, useState } from 'react'
import type { Producto, ProductoInput, ProductoPatch } from '../domain/tipos'
import type { Repositorio } from './repositorio'

function mensajeDe(e: unknown): string {
  return e instanceof Error ? e.message : 'Error desconocido'
}

/**
 * Estado de los productos con actualización optimista: el cambio se ve al instante y,
 * si el repositorio falla, se revierte y se avisa con `avisar`.
 */
export function useProductos(repo: Repositorio, avisar: (mensaje: string) => void) {
  const [productos, setProductos] = useState<Producto[]>([])
  const [cargando, setCargando] = useState(true)
  const [errorCarga, setErrorCarga] = useState<string | null>(null)

  // Espejo síncrono del estado, para leer el valor vigente dentro de los handlers.
  const actual = useRef<Producto[]>([])
  const pendientes = useRef(0)
  const version = useRef(0)
  const sucio = useRef(false)

  const poner = useCallback((fn: (ps: Producto[]) => Producto[]) => {
    actual.current = fn(actual.current)
    setProductos(actual.current)
  }, [])

  const recargar = useCallback(async () => {
    // Si hay cambios en vuelo, se difiere: una lista leída ahora pisaría el estado optimista.
    if (pendientes.current > 0) {
      sucio.current = true
      return
    }
    const versionInicial = version.current
    try {
      const lista = await repo.list()
      if (version.current !== versionInicial) {
        sucio.current = true // hubo cambios mientras se leía: la lectura quedó vieja
      } else {
        poner(() => lista)
        setErrorCarga(null)
      }
    } catch (e) {
      setErrorCarga(mensajeDe(e))
    } finally {
      setCargando(false)
    }
  }, [repo, poner])

  useEffect(() => {
    void recargar()
    return repo.subscribe(() => void recargar())
  }, [repo, recargar])

  const iniciar = () => {
    pendientes.current++
    version.current++
  }
  const terminar = () => {
    pendientes.current--
    if (pendientes.current === 0 && sucio.current) {
      sucio.current = false
      void recargar()
    }
  }

  const crear = useCallback(
    async (input: ProductoInput): Promise<boolean> => {
      iniciar()
      try {
        const nuevo = await repo.create(input)
        poner((ps) => (ps.some((p) => p.id === nuevo.id) ? ps : [...ps, nuevo]))
        return true
      } catch (e) {
        avisar(`No se pudo crear el producto: ${mensajeDe(e)}`)
        return false
      } finally {
        terminar()
      }
    },
    [repo, poner, avisar],
  )

  const actualizar = useCallback(
    async (id: string, patch: ProductoPatch): Promise<boolean> => {
      const anterior = actual.current.find((p) => p.id === id)
      if (!anterior) return false
      poner((ps) => ps.map((p) => (p.id === id ? { ...p, ...patch } : p)))
      iniciar()
      try {
        await repo.update(id, patch)
        return true
      } catch (e) {
        const previo: Record<string, unknown> = {}
        for (const k of Object.keys(patch)) previo[k] = anterior[k as keyof Producto]
        poner((ps) => ps.map((p) => (p.id === id ? { ...p, ...previo } : p)))
        avisar(`No se pudo guardar el cambio (se revirtió): ${mensajeDe(e)}`)
        return false
      } finally {
        terminar()
      }
    },
    [repo, poner, avisar],
  )

  const eliminar = useCallback(
    async (id: string): Promise<boolean> => {
      const anterior = actual.current.find((p) => p.id === id)
      if (!anterior) return false
      poner((ps) => ps.filter((p) => p.id !== id))
      iniciar()
      try {
        await repo.remove(id)
        return true
      } catch (e) {
        poner((ps) => (ps.some((p) => p.id === id) ? ps : [...ps, anterior]))
        avisar(`No se pudo eliminar (se restauró): ${mensajeDe(e)}`)
        return false
      } finally {
        terminar()
      }
    },
    [repo, poner, avisar],
  )

  const reemplazar = useCallback(
    async (inputs: ProductoInput[]): Promise<boolean> => {
      iniciar()
      try {
        await repo.replaceAll(inputs)
        const lista = await repo.list()
        poner(() => lista)
        return true
      } catch (e) {
        avisar(`No se pudo reemplazar la lista: ${mensajeDe(e)}`)
        return false
      } finally {
        terminar()
      }
    },
    [repo, poner, avisar],
  )

  return { productos, cargando, errorCarga, crear, actualizar, eliminar, reemplazar, recargar }
}
