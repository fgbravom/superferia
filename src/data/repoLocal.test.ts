import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CLAVE_LOCAL, RepoLocal } from './repoLocal'
import { SEMILLA } from './semilla'
import type { ProductoInput } from '../domain/tipos'

const nuevo: ProductoInput = {
  nombre: 'Café',
  categoria: 'Despensa',
  estado: 'falta',
  etiquetas: ['Quincena'],
  precio: 5000,
  cantidad: '1',
  imagen: null,
}

beforeEach(() => {
  localStorage.clear()
})

describe('RepoLocal', () => {
  it('siembra desde seed.json en el primer uso, con ids únicos', async () => {
    const repo = new RepoLocal()
    const lista = await repo.list()
    expect(lista).toHaveLength(SEMILLA.length)
    expect(new Set(lista.map((p) => p.id)).size).toBe(SEMILLA.length)
    expect(lista.every((p) => typeof p.created_at === 'string')).toBe(true)
    expect(localStorage.getItem(CLAVE_LOCAL)).not.toBeNull()
  })

  it('no vuelve a sembrar si ya hay datos (aunque estén vacíos)', async () => {
    const repo = new RepoLocal(localStorage, [])
    await repo.create(nuevo)
    const otro = new RepoLocal(localStorage, SEMILLA)
    expect(await otro.list()).toHaveLength(1)
  })

  it('crea, actualiza y elimina', async () => {
    const repo = new RepoLocal(localStorage, [])
    const creado = await repo.create(nuevo)
    expect(creado.id).toBeTruthy()
    expect(await repo.list()).toEqual([creado])

    const act = await repo.update(creado.id, { estado: 'hay', precio: null })
    expect(act.estado).toBe('hay')
    expect(act.precio).toBeNull()
    expect(act.nombre).toBe('Café')
    expect((await repo.list())[0].estado).toBe('hay')

    await repo.remove(creado.id)
    expect(await repo.list()).toEqual([])
  })

  it('actualizar un id inexistente falla', async () => {
    const repo = new RepoLocal(localStorage, [])
    await expect(repo.update('no-existe', { estado: 'hay' })).rejects.toThrow()
  })

  it('persiste entre instancias', async () => {
    await new RepoLocal(localStorage, []).create(nuevo)
    const lista = await new RepoLocal(localStorage, []).list()
    expect(lista.map((p) => p.nombre)).toEqual(['Café'])
  })

  it('replaceAll reemplaza todo y regenera ids', async () => {
    const repo = new RepoLocal(localStorage, [])
    await repo.create(nuevo)
    await repo.replaceAll([
      { ...nuevo, nombre: 'Té' },
      { ...nuevo, nombre: 'Azúcar' },
    ])
    const lista = await repo.list()
    expect(lista.map((p) => p.nombre)).toEqual(['Té', 'Azúcar'])
    expect(new Set(lista.map((p) => p.id)).size).toBe(2)
  })

  it('convierte una vez los datos guardados con el modelo v1 y conserva ids', async () => {
    const v1 = [
      { id: 'a', nombre: 'Paltas', categoria: 'Alimentos', tenemos: true, etiquetas: [], precio: null, cantidad: null, created_at: 'x', updated_at: 'x' },
      { id: 'b', nombre: 'Cloro', categoria: 'Aseo', tenemos: true, etiquetas: ['Queda poco', 'Muy caro', 'Quincena'], precio: 900, cantidad: null, created_at: 'x', updated_at: 'x' },
    ]
    localStorage.setItem(CLAVE_LOCAL, JSON.stringify(v1))
    const lista = await new RepoLocal(localStorage, []).list()
    expect(lista).toEqual([
      { id: 'a', nombre: 'Paltas', categoria: 'Feria', estado: 'hay', etiquetas: [], precio: null, cantidad: null, imagen: null, created_at: 'x', updated_at: 'x' },
      { id: 'b', nombre: 'Cloro', categoria: 'Limpieza', estado: 'poco', etiquetas: ['Quincena'], precio: 900, cantidad: null, imagen: null, created_at: 'x', updated_at: 'x' },
    ])
    // Quedó reescrito en el formato nuevo.
    expect(JSON.parse(localStorage.getItem(CLAVE_LOCAL)!)).toEqual(lista)
  })

  it('subscribe reacciona al evento storage de la misma clave y se puede cancelar', () => {
    const repo = new RepoLocal(localStorage, [])
    const cb = vi.fn()
    const cancelar = repo.subscribe(cb)

    window.dispatchEvent(new StorageEvent('storage', { key: 'otra-clave' }))
    expect(cb).not.toHaveBeenCalled()

    window.dispatchEvent(new StorageEvent('storage', { key: CLAVE_LOCAL }))
    expect(cb).toHaveBeenCalledTimes(1)

    cancelar()
    window.dispatchEvent(new StorageEvent('storage', { key: CLAVE_LOCAL }))
    expect(cb).toHaveBeenCalledTimes(1)
  })
})
