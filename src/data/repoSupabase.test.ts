import { afterEach, describe, expect, it, vi } from 'vitest'
import { crearClienteFalso } from './clienteFalso'
import { RepoSupabase } from './repoSupabase'
import type { ProductoInput } from '../domain/tipos'

const WS = 'ws-1'

const base: ProductoInput = {
  nombre: 'Arroz',
  categoria: 'Despensa',
  estado: 'falta',
  etiquetas: [],
  precio: null,
  cantidad: null,
  imagen: null,
}

function montar(responder?: Parameters<typeof crearClienteFalso>[0]) {
  const falso = crearClienteFalso(responder)
  return { ...falso, repo: new RepoSupabase(falso.cliente, WS) }
}

afterEach(() => vi.useRealTimers())

describe('RepoSupabase (con workspace)', () => {
  it('list filtra por workspace', async () => {
    const { repo, llamadas } = montar(() => ({ data: [] }))
    await repo.list()
    expect(llamadas[0]).toMatchObject({ destino: 'productos', op: 'select' })
    expect(llamadas[0].filtros).toContainEqual(['eq:workspace_id', WS])
  })

  it('create agrega workspace_id', async () => {
    const { repo, llamadas } = montar(() => ({ data: { id: 'p1' } }))
    await repo.create(base)
    expect(llamadas[0].op).toBe('insert')
    expect(llamadas[0].payload).toEqual({ ...base, workspace_id: WS })
  })

  it('update y remove filtran también por workspace', async () => {
    const { repo, llamadas } = montar(() => ({ data: { id: 'p1' } }))
    await repo.update('p1', { estado: 'hay' })
    await repo.remove('p1')
    expect(llamadas).toHaveLength(2)
    for (const l of llamadas) {
      expect(l.filtros).toContainEqual(['eq:id', 'p1'])
      expect(l.filtros).toContainEqual(['eq:workspace_id', WS])
    }
  })

  it('replaceAll borra solo este workspace e inserta cada fila con workspace_id', async () => {
    const { repo, llamadas } = montar()
    await repo.replaceAll([base, { ...base, nombre: 'Sal' }])
    const [borrado, ...inserts] = llamadas
    expect(borrado.op).toBe('delete')
    // Solo el filtro por workspace: nada de "borrar todo lo visible".
    expect(borrado.filtros).toEqual([['eq:workspace_id', WS]])
    const filas = inserts.flatMap((l) => l.payload as Array<Record<string, unknown>>)
    expect(filas).toHaveLength(2)
    expect(filas.every((f) => f.workspace_id === WS)).toBe(true)
  })

  it('replaceAll inserta por lotes de 200, todos con workspace_id', async () => {
    const { repo, llamadas } = montar()
    await repo.replaceAll(Array.from({ length: 450 }, (_, i) => ({ ...base, nombre: `P${i}` })))
    const inserts = llamadas.filter((l) => l.op === 'insert')
    expect(inserts.map((l) => (l.payload as unknown[]).length)).toEqual([200, 200, 50])
    expect(inserts.every((l) => (l.payload as Array<Record<string, unknown>>).every((f) => f.workspace_id === WS))).toBe(true)
  })

  it('replaceAll no inserta si el borrado falla', async () => {
    const { repo, llamadas } = montar((l) => (l.op === 'delete' ? { error: { message: 'boom' } } : undefined))
    await expect(repo.replaceAll([base])).rejects.toThrow('boom')
    expect(llamadas.some((l) => l.op === 'insert')).toBe(false)
  })

  it('guardarImagen sube a la carpeta del workspace', async () => {
    const { repo, llamadas } = montar()
    const url = await repo.guardarImagen(new Blob(['x'], { type: 'image/webp' }))
    const subida = llamadas.find((l) => l.op === 'upload')!
    const [ruta] = subida.payload as [string]
    expect(ruta).toMatch(new RegExp(`^${WS}/[0-9a-f-]{36}\\.webp$`))
    expect(url).toContain(`/storage/v1/object/public/productos/${ruta}`)
  })

  it('borrarImagen quita la ruta con carpeta e ignora URL ajenas', async () => {
    const { repo, llamadas } = montar()
    await repo.borrarImagen(`https://x.supabase.co/storage/v1/object/public/productos/${WS}/a.webp`)
    await repo.borrarImagen('https://otro.com/foto.webp')
    const quitar = llamadas.filter((l) => l.op === 'remove')
    expect(quitar).toHaveLength(1)
    expect(quitar[0].payload).toEqual([`${WS}/a.webp`])
  })

  it('borrarImagen no toca fotos de otro workspace ni heredadas en la raíz', async () => {
    const { repo, llamadas } = montar()
    const base = 'https://x.supabase.co/storage/v1/object/public/productos/'
    await repo.borrarImagen(`${base}otro-ws/a.webp`)
    await repo.borrarImagen(`${base}${WS}-parecido/a.webp`)
    await repo.borrarImagen(`${base}raiz.webp`)
    expect(llamadas.filter((l) => l.op === 'remove')).toHaveLength(0)
  })

  it('subscribe: INSERT/UPDATE filtrados por workspace, DELETE sin filtro, y todos recargan', () => {
    vi.useFakeTimers()
    const { repo, escuchas, canalesCerrados } = montar()
    const onChange = vi.fn()
    const cancelar = repo.subscribe(onChange)
    expect(escuchas.map((e) => [e.filtro.event, e.filtro.filter])).toEqual([
      ['INSERT', `workspace_id=eq.${WS}`],
      ['UPDATE', `workspace_id=eq.${WS}`],
      ['DELETE', undefined],
    ])
    escuchas.forEach((e) => e.cb())
    vi.advanceTimersByTime(300)
    expect(onChange).toHaveBeenCalledTimes(1)
    cancelar()
    expect(canalesCerrados).toHaveLength(1)
  })

  it('subscribe agrupa una ráfaga de eventos en un solo aviso', () => {
    vi.useFakeTimers()
    const { repo, escuchas } = montar()
    const onChange = vi.fn()
    repo.subscribe(onChange)
    for (let i = 0; i < 119; i++) {
      escuchas[0].cb()
      vi.advanceTimersByTime(10) // la ráfaga no deja pasar 300 ms entre eventos
    }
    expect(onChange).not.toHaveBeenCalled()
    vi.advanceTimersByTime(300)
    expect(onChange).toHaveBeenCalledTimes(1)
    escuchas[2].cb()
    vi.advanceTimersByTime(300)
    expect(onChange).toHaveBeenCalledTimes(2)
  })

  it('cancelar la suscripción descarta el aviso pendiente', () => {
    vi.useFakeTimers()
    const { repo, escuchas } = montar()
    const onChange = vi.fn()
    const cancelar = repo.subscribe(onChange)
    escuchas[0].cb()
    cancelar()
    vi.advanceTimersByTime(1000)
    expect(onChange).not.toHaveBeenCalled()
  })
})
