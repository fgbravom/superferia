import { describe, expect, it } from 'vitest'
import {
  agruparPorCategoria,
  buscar,
  filtrarPorCategoria,
  filtrarPorEtiqueta,
  filtrarPorVista,
  filtrarProductos,
  normalizar,
  totalEstimado,
} from './filtros'
import { formatoCLP, textoCompartir } from './formato'
import { parsearImportacion } from './importar'
import type { Producto } from './tipos'

let n = 0
function prod(parcial: Partial<Producto> & Pick<Producto, 'nombre'>): Producto {
  n++
  return {
    id: `id-${n}`,
    categoria: 'Alimentos',
    tenemos: false,
    etiquetas: [],
    precio: null,
    cantidad: null,
    imagen: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...parcial,
  }
}

const lista: Producto[] = [
  prod({ nombre: 'Arroz', categoria: 'Alimentos', precio: 2500, cantidad: '2kg' }),
  prod({ nombre: 'Ají en pasta', categoria: 'Condimentos', tenemos: true, etiquetas: ['Queda poco'] }),
  prod({ nombre: 'Detergente', categoria: 'Aseo', precio: 6000, etiquetas: ['Muy caro', 'Quincena'] }),
  prod({ nombre: 'Aceite', categoria: 'Alimentos', precio: 4000 }),
  prod({ nombre: 'Ñoquis', categoria: 'Refrigerados/Congelados', tenemos: true }),
]

describe('normalizar', () => {
  it('quita tildes y mayúsculas', () => {
    expect(normalizar('  ÁJÍ Ñandú ')).toBe('aji nandu')
  })
})

describe('filtros', () => {
  it('filtra por vista', () => {
    expect(filtrarPorVista(lista, 'por-comprar').map((p) => p.nombre)).toEqual(['Arroz', 'Detergente', 'Aceite'])
    expect(filtrarPorVista(lista, 'en-casa').map((p) => p.nombre)).toEqual(['Ají en pasta', 'Ñoquis'])
    expect(filtrarPorVista(lista, 'todos')).toHaveLength(5)
  })

  it('filtra por categoría y etiqueta; null no filtra', () => {
    expect(filtrarPorCategoria(lista, 'Aseo').map((p) => p.nombre)).toEqual(['Detergente'])
    expect(filtrarPorCategoria(lista, null)).toHaveLength(5)
    expect(filtrarPorEtiqueta(lista, 'Quincena').map((p) => p.nombre)).toEqual(['Detergente'])
    expect(filtrarPorEtiqueta(lista, null)).toHaveLength(5)
  })

  it('busca sin distinguir mayúsculas ni tildes', () => {
    expect(buscar(lista, 'AJI').map((p) => p.nombre)).toEqual(['Ají en pasta'])
    expect(buscar(lista, 'noquis').map((p) => p.nombre)).toEqual(['Ñoquis'])
    expect(buscar(lista, 'ac').map((p) => p.nombre)).toEqual(['Aceite'])
    expect(buscar(lista, '  ')).toHaveLength(5)
  })

  it('combina todos los filtros', () => {
    const r = filtrarProductos(lista, { vista: 'por-comprar', categoria: 'Alimentos', etiqueta: null, busqueda: 'ar' })
    expect(r.map((p) => p.nombre)).toEqual(['Arroz'])
  })
})

describe('agruparPorCategoria', () => {
  it('respeta el orden fijo de categorías y ordena por nombre en español', () => {
    const grupos = agruparPorCategoria(lista)
    expect(grupos.map((g) => g.categoria)).toEqual(['Alimentos', 'Aseo', 'Condimentos', 'Refrigerados/Congelados'])
    expect(grupos[0].productos.map((p) => p.nombre)).toEqual(['Aceite', 'Arroz'])
  })

  it('ordena la eñe después de la ene', () => {
    const grupos = agruparPorCategoria([prod({ nombre: 'Ñame' }), prod({ nombre: 'Zapallo' }), prod({ nombre: 'Nuez' })])
    expect(grupos[0].productos.map((p) => p.nombre)).toEqual(['Nuez', 'Ñame', 'Zapallo'])
  })

  it('no muta la lista original', () => {
    const copia = [...lista]
    agruparPorCategoria(lista)
    expect(lista).toEqual(copia)
  })
})

describe('totalEstimado y formato', () => {
  it('suma solo los precios no nulos', () => {
    expect(totalEstimado(lista)).toBe(12500)
    expect(totalEstimado([])).toBe(0)
  })

  it('formatea CLP con separador de miles', () => {
    expect(formatoCLP(13000)).toBe('$13.000')
    expect(formatoCLP(0)).toBe('$0')
    expect(formatoCLP(1234567)).toBe('$1.234.567')
  })
})

describe('textoCompartir', () => {
  it('agrupa por categoría, muestra cantidad y total al final', () => {
    const texto = textoCompartir(filtrarPorVista(lista, 'por-comprar'))
    expect(texto).toBe(
      [
        '🛒 *Lista de compras*',
        '',
        '*Alimentos*',
        '• Aceite',
        '• Arroz (2kg)',
        '',
        '*Aseo*',
        '• Detergente',
        '',
        'Total estimado: $12.500',
      ].join('\n'),
    )
  })

  it('omite el total si ningún producto tiene precio', () => {
    expect(textoCompartir([prod({ nombre: 'Sal', categoria: 'Condimentos' })])).not.toContain('Total')
  })
})

describe('parsearImportacion', () => {
  it('normaliza y descarta campos desconocidos', () => {
    const r = parsearImportacion([
      { id: 'x', nombre: ' Pan ', categoria: 'Alimentos', tenemos: true, etiquetas: ['Quincena', 'Otra'], precio: 1500.4, cantidad: 3 },
      { nombre: 'Sal', categoria: 'Condimentos' },
    ])
    expect(r[0]).toEqual({ nombre: 'Pan', categoria: 'Alimentos', tenemos: true, etiquetas: ['Quincena'], precio: 1500, cantidad: '3', imagen: null })
    expect(r[1]).toEqual({ nombre: 'Sal', categoria: 'Condimentos', tenemos: false, etiquetas: [], precio: null, cantidad: null, imagen: null })
  })

  it('conserva solo fotos con URL pública', () => {
    const r = parsearImportacion([
      { nombre: 'A', categoria: 'Aseo', imagen: 'https://x.supabase.co/storage/v1/object/public/productos/a.webp' },
      { nombre: 'B', categoria: 'Aseo', imagen: 'idb:123' },
    ])
    expect(r.map((p) => p.imagen)).toEqual(['https://x.supabase.co/storage/v1/object/public/productos/a.webp', null])
  })

  it('rechaza datos inválidos', () => {
    expect(() => parsearImportacion({})).toThrow(/arreglo/)
    expect(() => parsearImportacion([{ nombre: '', categoria: 'Aseo' }])).toThrow(/nombre/)
    expect(() => parsearImportacion([{ nombre: 'X', categoria: 'Nada' }])).toThrow(/categoría/)
    expect(() => parsearImportacion([{ nombre: 'X', categoria: 'Aseo', precio: -1 }])).toThrow(/precio/)
  })
})
