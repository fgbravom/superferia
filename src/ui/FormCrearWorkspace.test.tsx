import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FormCrearWorkspace } from './FormCrearWorkspace'

afterEach(cleanup)

describe('FormCrearWorkspace', () => {
  it('no deja crear sin nombre', () => {
    render(<FormCrearWorkspace onCrear={vi.fn()} />)
    expect((screen.getByRole('button', { name: 'Crear workspace' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('crea con el nombre recortado y la casilla de la lista de ejemplo (apagada por defecto)', async () => {
    const onCrear = vi.fn(async () => true)
    const onListo = vi.fn()
    render(<FormCrearWorkspace onCrear={onCrear} onListo={onListo} />)
    fireEvent.change(screen.getByLabelText('Nombre del workspace'), { target: { value: '  Casa ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Crear workspace' }))
    await waitFor(() => expect(onCrear).toHaveBeenCalledWith('Casa', false))
    await waitFor(() => expect(onListo).toHaveBeenCalled())

    fireEvent.click(screen.getByLabelText(/Empezar con la lista de ejemplo/))
    fireEvent.click(screen.getByRole('button', { name: 'Crear workspace' }))
    await waitFor(() => expect(onCrear).toHaveBeenLastCalledWith('Casa', true))
  })

  it('si falla, no avisa listo y deja el formulario como estaba', async () => {
    const onCrear = vi.fn(async () => false)
    const onListo = vi.fn()
    render(<FormCrearWorkspace onCrear={onCrear} onListo={onListo} />)
    fireEvent.change(screen.getByLabelText('Nombre del workspace'), { target: { value: 'Casa' } })
    fireEvent.click(screen.getByRole('button', { name: 'Crear workspace' }))
    await waitFor(() => expect(onCrear).toHaveBeenCalled())
    expect(onListo).not.toHaveBeenCalled()
    await waitFor(() => expect((screen.getByLabelText('Nombre del workspace') as HTMLInputElement).value).toBe('Casa'))
  })
})
