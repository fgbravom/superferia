import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Invitacion, Workspace } from '../domain/workspaces'
import { useWorkspaces, type ApiWorkspaces } from './useWorkspaces'

const USUARIO = 'u1'
const CLAVE = `superferia:workspace:${USUARIO}`

function ws(id: string, rol: Workspace['rol'] = 'dueno'): Workspace {
  return { id, nombre: id.toUpperCase(), dueno: USUARIO, rol, created_at: '2026-01-01T00:00:00Z' }
}

function inv(id: string, workspace_id: string): Invitacion {
  return { id, workspace_id, workspace_nombre: workspace_id, invitado_por_email: 'a@b.cl', created_at: '2026-01-02T00:00:00Z' }
}

/** Repo falso con estado en memoria: lo que crean, aceptan o borran las acciones se refleja en las lecturas. */
function repoFalso(iniciales: Workspace[], invitaciones: Invitacion[] = []) {
  let lista = [...iniciales]
  let pendientes = [...invitaciones]
  const repo = {
    listar: vi.fn(async () => [...lista]),
    invitaciones: vi.fn(async () => [...pendientes]),
    crear: vi.fn(async (nombre: string) => {
      lista = [...lista, ws(nombre.toLowerCase())]
      return nombre.toLowerCase()
    }),
    renombrar: vi.fn(async (id: string, nombre: string) => {
      lista = lista.map((w) => (w.id === id ? { ...w, nombre } : w))
    }),
    eliminar: vi.fn(async (id: string) => {
      lista = lista.filter((w) => w.id !== id)
    }),
    aceptar: vi.fn(async (idInv: string) => {
      const i = pendientes.find((p) => p.id === idInv)!
      pendientes = pendientes.filter((p) => p.id !== idInv)
      lista = [...lista, ws(i.workspace_id, 'miembro')]
      return i.workspace_id
    }),
    rechazarInvitacion: vi.fn(async (idInv: string) => {
      pendientes = pendientes.filter((p) => p.id !== idInv)
    }),
    salir: vi.fn(async (id: string) => {
      lista = lista.filter((w) => w.id !== id)
    }),
  }
  return repo satisfies ApiWorkspaces
}

async function montar(repo: ReturnType<typeof repoFalso>) {
  const avisar = vi.fn()
  const hook = renderHook(() => useWorkspaces(repo, USUARIO, avisar))
  await waitFor(() => expect(hook.result.current.cargando).toBe(false))
  return { avisar, hook }
}

beforeEach(() => localStorage.clear())
afterEach(() => vi.restoreAllMocks())

describe('useWorkspaces', () => {
  it('carga workspaces e invitaciones y elige el primero', async () => {
    const { hook } = await montar(repoFalso([ws('a'), ws('b')], [inv('i1', 'c')]))
    expect(hook.result.current.workspaces.map((w) => w.id)).toEqual(['a', 'b'])
    expect(hook.result.current.invitaciones).toHaveLength(1)
    expect(hook.result.current.activo?.id).toBe('a')
    expect(hook.result.current.error).toBeNull()
  })

  it('sin workspaces el activo es null', async () => {
    const { hook } = await montar(repoFalso([]))
    expect(hook.result.current.activo).toBeNull()
  })

  it('respeta el activo guardado, y lo ignora si ya no existe', async () => {
    localStorage.setItem(CLAVE, 'b')
    const { hook } = await montar(repoFalso([ws('a'), ws('b')]))
    expect(hook.result.current.activo?.id).toBe('b')

    localStorage.setItem(CLAVE, 'fantasma')
    const otro = await montar(repoFalso([ws('a'), ws('b')]))
    expect(otro.hook.result.current.activo?.id).toBe('a')
  })

  it('activar cambia el activo y lo persiste por usuario', async () => {
    const { hook } = await montar(repoFalso([ws('a'), ws('b')]))
    act(() => hook.result.current.activar('b'))
    expect(hook.result.current.activo?.id).toBe('b')
    expect(localStorage.getItem(CLAVE)).toBe('b')
  })

  it('crear devuelve el id, lo recarga y lo activa', async () => {
    const { hook } = await montar(repoFalso([ws('a')]))
    let id: string | null = null
    await act(async () => {
      id = await hook.result.current.crear('Casa')
    })
    expect(id).toBe('casa')
    expect(hook.result.current.activo?.id).toBe('casa')
    expect(localStorage.getItem(CLAVE)).toBe('casa')
  })

  it('aceptar activa el workspace de la invitación y la quita de la lista', async () => {
    const { hook } = await montar(repoFalso([ws('a')], [inv('i1', 'depto')]))
    await act(async () => {
      await hook.result.current.aceptar('i1')
    })
    expect(hook.result.current.activo?.id).toBe('depto')
    expect(hook.result.current.invitaciones).toEqual([])
  })

  it('rechazar quita la invitación', async () => {
    const { hook } = await montar(repoFalso([ws('a')], [inv('i1', 'depto')]))
    await act(async () => {
      await hook.result.current.rechazar('i1')
    })
    expect(hook.result.current.invitaciones).toEqual([])
    expect(hook.result.current.activo?.id).toBe('a')
  })

  it('salir del activo pasa a otro workspace y olvida el guardado', async () => {
    const repo = repoFalso([ws('a'), ws('b', 'miembro')])
    localStorage.setItem(CLAVE, 'b')
    const { hook } = await montar(repo)
    expect(hook.result.current.activo?.id).toBe('b')
    await act(async () => {
      await hook.result.current.salir('b')
    })
    expect(repo.salir).toHaveBeenCalledWith('b', USUARIO)
    expect(hook.result.current.activo?.id).toBe('a')
    expect(localStorage.getItem(CLAVE)).toBeNull()
  })

  it('eliminar el único workspace deja activo en null', async () => {
    const { hook } = await montar(repoFalso([ws('a')]))
    await act(async () => {
      await hook.result.current.eliminar('a')
    })
    expect(hook.result.current.activo).toBeNull()
  })

  it('salir y eliminar quitan el workspace del estado aunque la recarga falle', async () => {
    const repo = repoFalso([ws('a'), ws('b'), ws('c')])
    localStorage.setItem(CLAVE, 'b')
    const { hook } = await montar(repo)
    repo.listar.mockRejectedValue(new Error('sin red'))
    await act(async () => {
      await hook.result.current.salir('b')
    })
    expect(hook.result.current.workspaces.map((w) => w.id)).toEqual(['a', 'c'])
    expect(hook.result.current.activo?.id).toBe('a')
    await act(async () => {
      await hook.result.current.eliminar('a')
    })
    expect(hook.result.current.workspaces.map((w) => w.id)).toEqual(['c'])
    expect(hook.result.current.activo?.id).toBe('c')
  })

  it('un fallo de invitaciones no tumba los workspaces', async () => {
    const repo = repoFalso([ws('a')], [inv('i1', 'x')])
    repo.invitaciones.mockRejectedValue(new Error('rpc caída'))
    const { hook } = await montar(repo)
    expect(hook.result.current.workspaces.map((w) => w.id)).toEqual(['a'])
    expect(hook.result.current.activo?.id).toBe('a')
    expect(hook.result.current.invitaciones).toEqual([])
    expect(hook.result.current.error).toBeNull()
  })

  it('renombrar recarga el nombre', async () => {
    const { hook } = await montar(repoFalso([ws('a')]))
    await act(async () => {
      await hook.result.current.renombrar('a', 'Nuevo')
    })
    expect(hook.result.current.activo?.nombre).toBe('Nuevo')
  })

  it('si una acción falla avisa y devuelve el valor de fallo', async () => {
    const repo = repoFalso([ws('a')])
    repo.crear.mockRejectedValueOnce(new Error('límite de workspaces'))
    repo.salir.mockRejectedValueOnce(new Error('sin permiso'))
    const { avisar, hook } = await montar(repo)
    let id: string | null = 'x'
    let ok = true
    await act(async () => {
      id = await hook.result.current.crear('Otro')
      ok = await hook.result.current.salir('a')
    })
    expect(id).toBeNull()
    expect(ok).toBe(false)
    expect(avisar).toHaveBeenCalledWith(expect.stringContaining('límite de workspaces'))
    expect(avisar).toHaveBeenCalledWith(expect.stringContaining('sin permiso'))
    expect(hook.result.current.activo?.id).toBe('a')
  })

  it('un fallo de carga queda en `error`', async () => {
    const repo = repoFalso([])
    repo.listar.mockRejectedValue(new Error('sin red'))
    const { hook } = await montar(repo)
    expect(hook.result.current.error).toBe('sin red')
  })

  it('recarga al volver el foco a la pestaña', async () => {
    const repo = repoFalso([ws('a')])
    const { hook } = await montar(repo)
    expect(repo.listar).toHaveBeenCalledTimes(1)
    await act(async () => {
      window.dispatchEvent(new Event('focus'))
    })
    await waitFor(() => expect(repo.listar).toHaveBeenCalledTimes(2))
    expect(hook.result.current.cargando).toBe(false)
  })

  it('funciona aunque localStorage lance errores', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('bloqueado')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('bloqueado')
    })
    const { hook } = await montar(repoFalso([ws('a'), ws('b')]))
    expect(hook.result.current.activo?.id).toBe('a')
    act(() => hook.result.current.activar('b'))
    expect(hook.result.current.activo?.id).toBe('b')
  })
})
