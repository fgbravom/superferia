import { describe, expect, it, vi } from 'vitest'
import type { ProductoInput } from '../domain/tipos'
import { crearWorkspaceConLista } from './crearConLista'

const SEMILLA_FALSA = [{ nombre: 'Arroz' }] as unknown as ProductoInput[]

describe('crearWorkspaceConLista', () => {
  it('sin semilla solo crea', async () => {
    const crear = vi.fn(async () => 'ws1')
    const sembrar = vi.fn(async () => undefined)
    const r = await crearWorkspaceConLista(crear, sembrar, 'Casa', false, SEMILLA_FALSA)
    expect(r).toEqual({ id: 'ws1', avisoSemilla: null })
    expect(sembrar).not.toHaveBeenCalled()
  })

  it('con semilla crea y llena ese workspace antes de devolver el id', async () => {
    const orden: string[] = []
    const crear = vi.fn(async () => {
      orden.push('crear')
      return 'ws1'
    })
    const sembrar = vi.fn(async () => {
      await Promise.resolve()
      orden.push('sembrar')
    })
    const r = await crearWorkspaceConLista(crear, sembrar, 'Casa', true, SEMILLA_FALSA)
    orden.push('devuelto')
    expect(sembrar).toHaveBeenCalledWith('ws1', SEMILLA_FALSA)
    expect(orden).toEqual(['crear', 'sembrar', 'devuelto'])
    expect(r.avisoSemilla).toBeNull()
  })

  it('si falla el llenado, el workspace queda creado y se avisa', async () => {
    const r = await crearWorkspaceConLista(
      async () => 'ws1',
      async () => {
        throw new Error('sin red')
      },
      'Casa',
      true,
      SEMILLA_FALSA,
    )
    expect(r.id).toBe('ws1')
    expect(r.avisoSemilla).toContain('Casa')
    expect(r.avisoSemilla).toContain('sin red')
  })

  it('si falla la creación, lanza y no llena nada', async () => {
    const sembrar = vi.fn(async () => undefined)
    await expect(
      crearWorkspaceConLista(
        async () => {
          throw new Error('Llegaste al límite')
        },
        sembrar,
        'Casa',
        true,
        SEMILLA_FALSA,
      ),
    ).rejects.toThrow('límite')
    expect(sembrar).not.toHaveBeenCalled()
  })
})
