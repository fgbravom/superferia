import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { MiembroWorkspace, Workspace } from '../domain/workspaces'
import './dialogoJsdom'
import { HojaWorkspace } from './HojaWorkspace'
import type { ApiHojaWorkspace } from './tiposWorkspaces'

afterEach(cleanup)

const YO = 'u-yo'
const miembro = (user_id: string, email: string, rol: MiembroWorkspace['rol']): MiembroWorkspace => ({
  user_id,
  email,
  rol,
  created_at: '2026-01-01T00:00:00Z',
})

function repoFalso(sobre: Partial<ApiHojaWorkspace> = {}) {
  return {
    miembros: vi.fn(async () => [miembro('u-otra', 'otra@correo.cl', 'miembro'), miembro(YO, 'yo@correo.cl', 'dueno')]),
    invitacionesDe: vi.fn(async () => [] as Array<{ id: string; email: string; created_at: string }>),
    invitar: vi.fn(async () => 'inv-1'),
    cancelarInvitacion: vi.fn(async () => undefined),
    quitarMiembro: vi.fn(async () => undefined),
    ...sobre,
  }
}

function montar(rol: Workspace['rol'], repo: ApiHojaWorkspace) {
  const ws: Workspace = { id: 'ws1', nombre: 'Departamento', dueno: YO, rol, created_at: '2026-01-01T00:00:00Z' }
  const props = {
    workspace: ws,
    userId: YO,
    repo,
    onRenombrar: vi.fn(async () => true),
    onEliminar: vi.fn(async () => true),
    onSalir: vi.fn(async () => true),
    onCerrar: vi.fn(),
    avisar: vi.fn(),
  }
  render(<HojaWorkspace {...props} />)
  return props
}

describe('HojaWorkspace', () => {
  it('lista los miembros con su rol y marca "tú"; el dueño puede quitar a otros pero no a sí mismo', async () => {
    montar('dueno', repoFalso())
    await screen.findByText('otra@correo.cl')
    expect(screen.getByText('(tú)')).toBeTruthy()
    expect(screen.getAllByText('Dueño').length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: 'Quitar a otra@correo.cl' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Quitar a yo@correo.cl' })).toBeNull()
  })

  it('un miembro no ve invitar, quitar, renombrar ni eliminar; sí "Salir del workspace"', async () => {
    const repo = repoFalso({
      miembros: vi.fn(async () => [miembro('u-dueno', 'dueno@correo.cl', 'dueno'), miembro(YO, 'yo@correo.cl', 'miembro')]),
    })
    montar('miembro', repo)
    await screen.findByText('dueno@correo.cl')
    expect(screen.queryByText('Correo de la persona')).toBeNull()
    expect(screen.queryByRole('button', { name: /^Quitar a/ })).toBeNull()
    expect(screen.queryByLabelText('Nombre del workspace')).toBeNull()
    expect(screen.queryByRole('button', { name: /Eliminar workspace/ })).toBeNull()
    expect(screen.getByRole('button', { name: /Salir del workspace/ })).toBeTruthy()
    expect(repo.invitacionesDe).not.toHaveBeenCalled()
  })

  it('rechaza un correo inválido sin llamar al repo', async () => {
    const repo = repoFalso()
    montar('dueno', repo)
    await screen.findByText('otra@correo.cl')
    fireEvent.change(screen.getByLabelText('Correo de la persona'), { target: { value: 'esto-no-es-correo' } })
    fireEvent.click(screen.getByRole('button', { name: 'Invitar' }))
    expect((await screen.findByRole('alert')).textContent).toBe('El correo no es válido.')
    expect(repo.invitar).not.toHaveBeenCalled()
  })

  it('pide un correo si el campo está vacío', async () => {
    const repo = repoFalso()
    montar('dueno', repo)
    await screen.findByText('otra@correo.cl')
    fireEvent.click(screen.getByRole('button', { name: 'Invitar' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Escribe un correo.')
    expect(repo.invitar).not.toHaveBeenCalled()
  })

  it('invita con el correo normalizado y ofrece compartir por WhatsApp con el texto acordado', async () => {
    const repo = repoFalso()
    montar('dueno', repo)
    await screen.findByText('otra@correo.cl')
    fireEvent.change(screen.getByLabelText('Correo de la persona'), { target: { value: '  Invitada.Ejemplo@Example.com ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Invitar' }))
    await waitFor(() => expect(repo.invitar).toHaveBeenCalledWith('ws1', 'invitada.ejemplo@example.com'))

    const enlace = (await screen.findByRole('link', { name: /Compartir por WhatsApp/ })) as HTMLAnchorElement
    const texto = decodeURIComponent(enlace.href.split('?text=')[1])
    expect(texto).toBe(
      `Te invité a «Departamento» en SuperFeria: ${window.location.origin}. Crea tu cuenta con invitada.ejemplo@example.com y acepta la invitación.`,
    )
    expect(enlace.href.startsWith('https://wa.me/')).toBe(true)
    expect((screen.getByLabelText('Correo de la persona') as HTMLInputElement).value).toBe('')
  })

  it('muestra el error del repo (p. ej. "ya es miembro") sin ofrecer WhatsApp', async () => {
    const repo = repoFalso({
      invitar: vi.fn(async () => {
        throw new Error('Esa persona ya es miembro de este workspace.')
      }),
    })
    montar('dueno', repo)
    await screen.findByText('otra@correo.cl')
    fireEvent.change(screen.getByLabelText('Correo de la persona'), { target: { value: 'otra@correo.cl' } })
    fireEvent.click(screen.getByRole('button', { name: 'Invitar' }))
    expect((await screen.findByRole('alert')).textContent).toContain('ya es miembro')
    expect(screen.queryByRole('link', { name: /WhatsApp/ })).toBeNull()
  })

  it('cancela una invitación pendiente y recarga la lista', async () => {
    const repo = repoFalso({
      invitacionesDe: vi.fn(async () => [{ id: 'i1', email: 'pendiente@correo.cl', created_at: '2026-01-02T00:00:00Z' }]),
    })
    montar('dueno', repo)
    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar invitación a pendiente@correo.cl' }))
    await waitFor(() => expect(repo.cancelarInvitacion).toHaveBeenCalledWith('i1'))
    await waitFor(() => expect(repo.invitacionesDe).toHaveBeenCalledTimes(2))
  })

  it('quitar un miembro pide confirmación', async () => {
    const repo = repoFalso()
    montar('dueno', repo)
    fireEvent.click(await screen.findByRole('button', { name: 'Quitar a otra@correo.cl' }))
    expect(repo.quitarMiembro).not.toHaveBeenCalled()
    const alerta = await screen.findByRole('alertdialog')
    fireEvent.click(within(alerta).getByRole('button', { name: 'Quitar' }))
    await waitFor(() => expect(repo.quitarMiembro).toHaveBeenCalledWith('ws1', 'u-otra'))
  })

  it('eliminar explica que borra los productos y recién llama tras confirmar', async () => {
    const repo = repoFalso()
    const p = montar('dueno', repo)
    await screen.findByText('otra@correo.cl')
    fireEvent.click(screen.getByRole('button', { name: /Eliminar workspace/ }))
    const alerta = await screen.findByRole('alertdialog')
    expect(alerta.textContent).toContain('todos sus productos')
    expect(p.onEliminar).not.toHaveBeenCalled()
    fireEvent.click(within(alerta).getByRole('button', { name: 'Eliminar' }))
    await waitFor(() => expect(p.onEliminar).toHaveBeenCalledWith('ws1'))
    await waitFor(() => expect(p.onCerrar).toHaveBeenCalled())
  })

  it('salir (miembro) confirma y llama onSalir', async () => {
    const repo = repoFalso({ miembros: vi.fn(async () => [miembro(YO, 'yo@correo.cl', 'miembro')]) })
    const p = montar('miembro', repo)
    await screen.findByText('yo@correo.cl')
    fireEvent.click(screen.getByRole('button', { name: /Salir del workspace/ }))
    const alerta = await screen.findByRole('alertdialog')
    fireEvent.click(within(alerta).getByRole('button', { name: 'Salir' }))
    await waitFor(() => expect(p.onSalir).toHaveBeenCalledWith('ws1'))
  })

  it('renombrar: solo se puede guardar si el nombre cambió', async () => {
    const repo = repoFalso()
    const p = montar('dueno', repo)
    await screen.findByText('otra@correo.cl')
    const guardar = screen.getByRole('button', { name: 'Guardar' }) as HTMLButtonElement
    expect(guardar.disabled).toBe(true)
    fireEvent.change(screen.getByLabelText('Nombre del workspace'), { target: { value: ' Casa ' } })
    expect(guardar.disabled).toBe(false)
    fireEvent.click(guardar)
    await waitFor(() => expect(p.onRenombrar).toHaveBeenCalledWith('ws1', 'Casa'))
  })
})
