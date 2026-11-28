import { describe, expect, it } from 'vitest'
import { enlaceWhatsApp, textoInvitacion } from './workspaces'

describe('compartir invitación', () => {
  it('arma el texto con nombre, enlace y correo', () => {
    expect(textoInvitacion('Departamento', 'ana@correo.cl', 'https://superferia.app')).toBe(
      'Te invité a «Departamento» en SuperFeria: https://superferia.app. Crea tu cuenta con ana@correo.cl y acepta la invitación.',
    )
  })

  it('codifica el texto en el enlace de WhatsApp', () => {
    const texto = textoInvitacion('Casa & Co', 'a@b.cl', 'https://x.cl')
    const url = enlaceWhatsApp(texto)
    expect(url.startsWith('https://wa.me/?text=')).toBe(true)
    expect(decodeURIComponent(url.slice('https://wa.me/?text='.length))).toBe(texto)
    expect(url).not.toContain(' ')
  })
})
