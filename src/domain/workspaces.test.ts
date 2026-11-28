import { describe, expect, it } from 'vitest'
import { elegirActivo, normalizarEmail, type Workspace } from './workspaces'

function ws(id: string): Workspace {
  return { id, nombre: id, dueno: 'u1', rol: 'dueno', created_at: '2026-01-01T00:00:00Z' }
}

describe('elegirActivo', () => {
  it('devuelve el guardado si sigue existiendo', () => {
    expect(elegirActivo([ws('a'), ws('b')], 'b')).toBe('b')
  })

  it('cae al primero si el guardado ya no existe o no hay guardado', () => {
    expect(elegirActivo([ws('a'), ws('b')], 'zzz')).toBe('a')
    expect(elegirActivo([ws('a'), ws('b')], null)).toBe('a')
  })

  it('devuelve null sin workspaces', () => {
    expect(elegirActivo([], 'a')).toBeNull()
    expect(elegirActivo([], null)).toBeNull()
  })
})

describe('normalizarEmail', () => {
  it('recorta y pasa a minúscula', () => {
    expect(normalizarEmail('  Invitada.Ejemplo@Example.com ')).toBe('invitada.ejemplo@example.com')
  })

  it('rechaza vacío y formatos inválidos, en español', () => {
    expect(() => normalizarEmail('   ')).toThrow('Escribe un correo.')
    expect(() => normalizarEmail('sin-arroba')).toThrow('El correo no es válido.')
    expect(() => normalizarEmail('a@b')).toThrow('El correo no es válido.')
    expect(() => normalizarEmail('a b@c.cl')).toThrow('El correo no es válido.')
  })
})
