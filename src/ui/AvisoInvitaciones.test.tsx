import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Invitacion } from '../domain/workspaces'
import { AvisoInvitaciones } from './AvisoInvitaciones'

afterEach(cleanup)

const inv = (id: string, nombre: string, por: string | null): Invitacion => ({
  id,
  workspace_id: `ws-${id}`,
  workspace_nombre: nombre,
  invitado_por_email: por,
  created_at: '2026-01-01T00:00:00Z',
})

describe('AvisoInvitaciones', () => {
  it('no muestra nada sin invitaciones', () => {
    const { container } = render(<AvisoInvitaciones invitaciones={[]} onAceptar={vi.fn()} onRechazar={vi.fn()} />)
    expect(container.innerHTML).toBe('')
  })

  it('muestra el workspace y quién invita (si se sabe)', () => {
    render(
      <AvisoInvitaciones
        invitaciones={[inv('1', 'Departamento', 'ana@correo.cl'), inv('2', 'Casa', null)]}
        onAceptar={vi.fn()}
        onRechazar={vi.fn()}
      />,
    )
    expect(screen.getByText('Te invitaron a «Departamento»')).toBeTruthy()
    expect(screen.getByText('de ana@correo.cl')).toBeTruthy()
    expect(screen.getByText('Te invitaron a «Casa»')).toBeTruthy()
    expect(screen.queryAllByText(/^de /)).toHaveLength(1)
  })

  it('Aceptar y Rechazar llaman con el id de esa invitación', async () => {
    const onAceptar = vi.fn(async () => 'ws-1')
    const onRechazar = vi.fn(async () => true)
    render(
      <AvisoInvitaciones invitaciones={[inv('1', 'Departamento', null), inv('2', 'Casa', null)]} onAceptar={onAceptar} onRechazar={onRechazar} />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Aceptar invitación a Casa' }))
    await waitFor(() => expect(onAceptar).toHaveBeenCalledWith('2'))
    fireEvent.click(screen.getByRole('button', { name: 'Rechazar invitación a Departamento' }))
    await waitFor(() => expect(onRechazar).toHaveBeenCalledWith('1'))
  })

  it('bloquea los botones de la invitación mientras se resuelve', async () => {
    let terminar: (v: string) => void = () => undefined
    const onAceptar = vi.fn(() => new Promise<string>((r) => (terminar = r)))
    render(<AvisoInvitaciones invitaciones={[inv('1', 'Casa', null)]} onAceptar={onAceptar} onRechazar={vi.fn()} />)
    const boton = screen.getByRole('button', { name: 'Aceptar invitación a Casa' }) as HTMLButtonElement
    fireEvent.click(boton)
    await waitFor(() => expect(boton.disabled).toBe(true))
    fireEvent.click(boton)
    expect(onAceptar).toHaveBeenCalledTimes(1)
    terminar('ws-1')
    await waitFor(() => expect(boton.disabled).toBe(false))
  })
})
