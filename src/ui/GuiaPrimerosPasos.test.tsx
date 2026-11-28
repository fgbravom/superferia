import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import './dialogoJsdom'
import { GuiaPrimerosPasos } from './GuiaPrimerosPasos'

afterEach(cleanup)

const siguiente = () => fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }))

describe('GuiaPrimerosPasos', () => {
  it('avanza, retrocede y termina con Empezar', () => {
    const onCerrar = vi.fn()
    render(<GuiaPrimerosPasos conWorkspace onCerrar={onCerrar} />)
    expect(screen.getByText('Paso 1 de 6')).toBeTruthy()
    expect(screen.getByText('Marca lo que hay en casa')).toBeTruthy()

    siguiente()
    expect(screen.getByText('Paso 2 de 6')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Paso anterior' }))
    expect(screen.getByText('Paso 1 de 6')).toBeTruthy()

    for (let n = 0; n < 5; n++) siguiente()
    expect(screen.getByText('Compártela con tu casa')).toBeTruthy()
    expect(onCerrar).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Empezar' }))
    expect(onCerrar).toHaveBeenCalledTimes(1)
  })

  it('se puede saltar desde el primer paso', () => {
    const onCerrar = vi.fn()
    render(<GuiaPrimerosPasos conWorkspace={false} onCerrar={onCerrar} />)
    fireEvent.click(screen.getByRole('button', { name: 'Saltar' }))
    expect(onCerrar).toHaveBeenCalledTimes(1)
  })

  it('sin cuenta, el último paso recuerda exportar una copia', () => {
    render(<GuiaPrimerosPasos conWorkspace={false} onCerrar={vi.fn()} />)
    for (let n = 0; n < 5; n++) siguiente()
    expect(screen.getByText('Guarda una copia')).toBeTruthy()
    expect(screen.queryByText('Compártela con tu casa')).toBeNull()
  })
})
