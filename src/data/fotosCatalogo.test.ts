import { describe, expect, it } from 'vitest'
import { fotoCatalogo } from './fotosCatalogo'
import { SEMILLA } from './semilla'

/** Rutas públicas de los archivos que existen en public/productos ("/productos/x.webp"). */
const ARCHIVOS = new Set(
  Object.keys(import.meta.glob('/public/productos/*.webp')).map((ruta) => ruta.replace('/public', '')),
)

const SIN_FOTO = ['Desmaquillante', 'Limpiador cerave', 'Protector de calor']

describe('fotoCatalogo', () => {
  it('encuentra la foto sin importar mayúsculas, tildes ni espacios', () => {
    expect(fotoCatalogo('  ATUN ')).toBe('/productos/atun.webp')
    expect(fotoCatalogo('Producto inventado')).toBeNull()
  })

  it('cada producto de la semilla tiene foto (salvo los sin foto libre) y el archivo existe', () => {
    for (const p of SEMILLA) {
      if (SIN_FOTO.includes(p.nombre)) {
        expect(p.imagen, p.nombre).toBeNull()
        continue
      }
      expect(p.imagen, p.nombre).not.toBeNull()
      expect(ARCHIVOS.has(p.imagen!), p.imagen!).toBe(true)
    }
  })
})
