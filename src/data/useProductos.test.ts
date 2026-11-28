import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RepoLocal } from './repoLocal'
import { useProductos } from './useProductos'
import type { ProductoInput } from '../domain/tipos'

const base: ProductoInput = {
  nombre: 'Arroz',
  categoria: 'Despensa',
  estado: 'falta',
  etiquetas: [],
  precio: null,
  cantidad: null,
  imagen: null,
}

beforeEach(() => localStorage.clear())

async function montar(repo = new RepoLocal(localStorage, [base, { ...base, nombre: 'Sal', categoria: 'Condimentos' }])) {
  const avisar = vi.fn()
  const hook = renderHook(() => useProductos(repo, avisar))
  await waitFor(() => expect(hook.result.current.cargando).toBe(false))
  return { repo, avisar, hook }
}

describe('useProductos', () => {
  it('carga la lista', async () => {
    const { hook } = await montar()
    expect(hook.result.current.productos.map((p) => p.nombre)).toEqual(['Arroz', 'Sal'])
  })

  it('actualiza de forma optimista, antes de que el repositorio responda', async () => {
    const { repo, hook } = await montar()
    let liberar!: () => void
    const original = repo.update.bind(repo)
    repo.update = (id, patch) => new Promise((res) => (liberar = () => res(original(id, patch))))

    const id = hook.result.current.productos[0].id
    let promesa!: Promise<boolean>
    act(() => {
      promesa = hook.result.current.actualizar(id, { estado: 'hay' })
    })
    expect(hook.result.current.productos[0].estado).toBe('hay') // ya visible
    await act(async () => {
      liberar()
      await promesa
    })
    expect(hook.result.current.productos[0].estado).toBe('hay')
  })

  it('revierte y avisa si el repositorio falla', async () => {
    const { repo, avisar, hook } = await montar()
    repo.update = () => Promise.reject(new Error('sin red'))
    const id = hook.result.current.productos[0].id
    let ok = true
    await act(async () => {
      ok = await hook.result.current.actualizar(id, { estado: 'hay', precio: 100 })
    })
    expect(ok).toBe(false)
    expect(hook.result.current.productos[0].estado).toBe('falta')
    expect(hook.result.current.productos[0].precio).toBeNull()
    expect(avisar).toHaveBeenCalledWith(expect.stringContaining('sin red'))
  })

  it('crea y elimina; al fallar eliminar, restaura', async () => {
    const { repo, avisar, hook } = await montar()
    await act(async () => {
      await hook.result.current.crear({ ...base, nombre: 'Pan' })
    })
    expect(hook.result.current.productos).toHaveLength(3)

    const id = hook.result.current.productos[2].id
    await act(async () => {
      await hook.result.current.eliminar(id)
    })
    expect(hook.result.current.productos).toHaveLength(2)

    repo.remove = () => Promise.reject(new Error('boom'))
    const otro = hook.result.current.productos[0].id
    await act(async () => {
      await hook.result.current.eliminar(otro)
    })
    expect(hook.result.current.productos).toHaveLength(2)
    expect(avisar).toHaveBeenCalled()
  })

  it('reemplaza todo el contenido', async () => {
    const { hook } = await montar()
    await act(async () => {
      await hook.result.current.reemplazar([{ ...base, nombre: 'Té' }])
    })
    expect(hook.result.current.productos.map((p) => p.nombre)).toEqual(['Té'])
  })
})
