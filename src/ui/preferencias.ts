import { useCallback, useEffect, useState } from 'react'
import type { Disposicion } from '../domain/tipos'

export type Tema = 'sistema' | 'claro' | 'oscuro'

const CLAVE_TEMA = 'despensa:tema'
const CLAVE_DISPOSICION = 'despensa:disposicion'
const COLOR_BARRA = { claro: '#f8f6f1', oscuro: '#151410' }

function leer(clave: string): string | null {
  try {
    return localStorage.getItem(clave)
  } catch {
    return null
  }
}

function escribir(clave: string, valor: string) {
  try {
    localStorage.setItem(clave, valor)
  } catch {
    // Modo privado o almacenamiento bloqueado: la preferencia dura solo esta sesión.
  }
}

/** Tema claro/oscuro/sistema; aplica la clase `dark` en <html> y el color de la barra del sistema. */
export function useTema() {
  const [tema, setTemaEstado] = useState<Tema>(() => {
    const t = leer(CLAVE_TEMA)
    return t === 'claro' || t === 'oscuro' ? t : 'sistema'
  })

  useEffect(() => {
    const consulta = matchMedia('(prefers-color-scheme: dark)')
    const aplicar = () => {
      const oscuro = tema === 'oscuro' || (tema === 'sistema' && consulta.matches)
      document.documentElement.classList.toggle('dark', oscuro)
      document.querySelector('meta[name=theme-color]')?.setAttribute('content', oscuro ? COLOR_BARRA.oscuro : COLOR_BARRA.claro)
    }
    aplicar()
    consulta.addEventListener('change', aplicar)
    return () => consulta.removeEventListener('change', aplicar)
  }, [tema])

  const setTema = useCallback((t: Tema) => {
    escribir(CLAVE_TEMA, t)
    setTemaEstado(t)
  }, [])

  return { tema, setTema }
}

/** Lista o cuadrícula; por defecto, cuadrícula en pantallas anchas y lista en el celular. */
export function useDisposicion() {
  const [disposicion, setEstado] = useState<Disposicion>(() => {
    const d = leer(CLAVE_DISPOSICION)
    if (d === 'lista' || d === 'cuadricula') return d
    return matchMedia('(min-width: 1024px)').matches ? 'cuadricula' : 'lista'
  })

  const setDisposicion = useCallback((d: Disposicion) => {
    escribir(CLAVE_DISPOSICION, d)
    setEstado(d)
  }, [])

  return { disposicion, setDisposicion }
}

/**
 * Publica la altura del elemento en la variable CSS `--alto-encabezado`, para que los títulos de
 * categoría queden pegados justo debajo del encabezado (cuya altura cambia según el ancho).
 */
export function useAltoEncabezado<T extends HTMLElement>() {
  const [nodo, setNodo] = useState<T | null>(null)
  useEffect(() => {
    if (!nodo) return
    const raiz = document.documentElement
    const obs = new ResizeObserver(() => raiz.style.setProperty('--alto-encabezado', `${nodo.offsetHeight}px`))
    obs.observe(nodo)
    return () => obs.disconnect()
  }, [nodo])
  return setNodo
}

/** ¿El foco está en un campo de texto? (para no disparar atajos mientras se escribe). */
export function escribiendo(): boolean {
  const el = document.activeElement
  if (!(el instanceof HTMLElement)) return false
  return el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)
}
