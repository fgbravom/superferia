import { describe, expect, it } from 'vitest'
import { crearClienteFalso, type Llamada, type Respuesta } from './clienteFalso'
import { RepoWorkspaces, traducirError } from './repoWorkspaces'

function montar(responder?: (l: Llamada) => Respuesta | undefined) {
  const falso = crearClienteFalso(responder)
  return { ...falso, repo: new RepoWorkspaces(falso.cliente) }
}

const conError = (message: string) => () => ({ error: { message } })

describe('RepoWorkspaces: RPC', () => {
  it('listar e invitaciones llaman a su RPC y devuelven las filas', async () => {
    const { repo, llamadas } = montar((l) => ({ data: l.destino === 'rpc:mis_workspaces' ? [{ id: 'a' }] : [{ id: 'i' }] }))
    expect(await repo.listar()).toEqual([{ id: 'a' }])
    expect(await repo.invitaciones()).toEqual([{ id: 'i' }])
    expect(llamadas.map((l) => l.destino)).toEqual(['rpc:mis_workspaces', 'rpc:mis_invitaciones'])
  })

  it('crear manda p_nombre recortado y devuelve el id', async () => {
    const { repo, llamadas } = montar(() => ({ data: 'ws-9' }))
    expect(await repo.crear('  Casa ')).toBe('ws-9')
    expect(llamadas[0]).toMatchObject({ destino: 'rpc:crear_workspace', payload: { p_nombre: 'Casa' } })
  })

  it('crear rechaza nombres vacíos o largos sin llamar a la base', async () => {
    const { repo, llamadas } = montar()
    await expect(repo.crear('   ')).rejects.toThrow('Escribe un nombre')
    await expect(repo.crear('x'.repeat(61))).rejects.toThrow('muy largo')
    expect(llamadas).toHaveLength(0)
  })

  it('miembros, invitar y aceptar usan los parámetros del contrato', async () => {
    const { repo, llamadas } = montar(() => ({ data: 'uuid' }))
    await repo.miembros('ws')
    expect(await repo.invitar('ws', ' Ana@Mail.com ')).toBe('uuid')
    expect(await repo.aceptar('inv')).toBe('uuid')
    expect(llamadas.map((l) => [l.destino, l.payload])).toEqual([
      ['rpc:miembros_de', { p_workspace: 'ws' }],
      ['rpc:invitar', { p_workspace: 'ws', p_email: 'ana@mail.com' }],
      ['rpc:aceptar_invitacion', { p_id: 'inv' }],
    ])
  })

  it('invitar valida el correo antes de llamar', async () => {
    const { repo, llamadas } = montar()
    await expect(repo.invitar('ws', 'nada')).rejects.toThrow('El correo no es válido.')
    expect(llamadas).toHaveLength(0)
  })

  it('traduce los errores conocidos y deja el resto', async () => {
    await expect(montar(conError('ya es miembro del workspace')).repo.invitar('ws', 'a@b.cl')).rejects.toThrow(
      'Esa persona ya es miembro de este workspace.',
    )
    await expect(montar(conError('limite de workspaces alcanzado')).repo.crear('X')).rejects.toThrow('límite')
    await expect(montar(conError('correo no confirmado')).repo.aceptar('i')).rejects.toThrow('confirmar tu correo')
    await expect(montar(conError('no autorizado')).repo.miembros('ws')).rejects.toThrow('No tienes permiso')
    await expect(montar(conError('algo raro')).repo.listar()).rejects.toThrow('algo raro')
  })
})

describe('traducirError', () => {
  it('cubre RLS y permisos de PostgREST', () => {
    expect(traducirError('new row violates row-level security policy for table "x"')).toBe('No tienes permiso para hacer esto.')
    expect(traducirError('permission denied for table workspaces')).toBe('No tienes permiso para hacer esto.')
  })
})

describe('RepoWorkspaces: tablas', () => {
  it('renombrar actualiza solo nombre, filtrado por id', async () => {
    const { repo, llamadas } = montar()
    await repo.renombrar('ws', ' Nuevo ')
    expect(llamadas[0]).toMatchObject({ destino: 'workspaces', op: 'update', payload: { nombre: 'Nuevo' } })
    expect(llamadas[0].filtros).toEqual([['eq:id', 'ws']])
  })

  it('invitacionesDe filtra por workspace', async () => {
    const { repo, llamadas } = montar(() => ({ data: [{ id: 'i', email: 'a@b.cl', created_at: 'x' }] }))
    expect(await repo.invitacionesDe('ws')).toHaveLength(1)
    expect(llamadas[0]).toMatchObject({ destino: 'invitaciones', op: 'select' })
    expect(llamadas[0].filtros).toContainEqual(['eq:workspace_id', 'ws'])
  })

  it('cancelar y rechazar borran la invitación sin .select()', async () => {
    const { repo, llamadas } = montar()
    await repo.cancelarInvitacion('i1')
    await repo.rechazarInvitacion('i2')
    expect(llamadas.map((l) => [l.destino, l.op, l.filtros, l.devuelve])).toEqual([
      ['invitaciones', 'delete', [['eq:id', 'i1']], false],
      ['invitaciones', 'delete', [['eq:id', 'i2']], false],
    ])
  })

  it('salir y quitarMiembro borran la membresía sin .select()', async () => {
    const { repo, llamadas } = montar()
    await repo.salir('ws', 'yo')
    await repo.quitarMiembro('ws', 'otro')
    for (const l of llamadas) {
      expect(l).toMatchObject({ destino: 'workspace_miembros', op: 'delete', devuelve: false })
    }
    expect(llamadas.map((l) => l.filtros)).toEqual([
      [['eq:workspace_id', 'ws'], ['eq:user_id', 'yo']],
      [['eq:workspace_id', 'ws'], ['eq:user_id', 'otro']],
    ])
  })
})

describe('RepoWorkspaces.eliminar', () => {
  it('borra las fotos de la carpeta y después el workspace, sin .select()', async () => {
    const { repo, llamadas } = montar((l) => (l.op === 'list' ? { data: [{ name: 'a.webp' }, { name: 'b.webp' }] } : undefined))
    await repo.eliminar('ws')
    expect(llamadas.map((l) => [l.destino, l.op])).toEqual([
      ['storage:productos', 'list'],
      ['storage:productos', 'remove'],
      ['workspaces', 'delete'],
    ])
    expect(llamadas[1].payload).toEqual(['ws/a.webp', 'ws/b.webp'])
    expect(llamadas[2].filtros).toEqual([['eq:id', 'ws']])
    expect(llamadas[2].devuelve).toBe(false)
  })

  it('si Storage falla igual elimina el workspace', async () => {
    const { repo, llamadas } = montar((l) => (l.destino === 'storage:productos' ? { error: { message: 'sin permiso' } } : undefined))
    await repo.eliminar('ws')
    expect(llamadas.at(-1)).toMatchObject({ destino: 'workspaces', op: 'delete' })
  })

  it('si Storage lanza una excepción igual elimina el workspace', async () => {
    const falso = crearClienteFalso()
    const roto = {
      ...falso.cliente,
      storage: { from: () => ({ list: () => Promise.reject(new Error('red')) }) },
    } as unknown as ConstructorParameters<typeof RepoWorkspaces>[0]
    const repo = new RepoWorkspaces(roto)
    // `from` se hereda del falso por el spread: la excepción de Storage no debe frenar el delete.
    await repo.eliminar('ws')
    expect(falso.llamadas.at(-1)).toMatchObject({ destino: 'workspaces', op: 'delete' })
  })

  it('propaga el error del delete del workspace', async () => {
    const { repo } = montar((l) => (l.op === 'delete' ? { error: { message: 'no autorizado' } } : undefined))
    await expect(repo.eliminar('ws')).rejects.toThrow('No tienes permiso')
  })
})
