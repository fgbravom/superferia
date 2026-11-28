import { describe, expect, it } from 'vitest'
import {
  agruparPorCategoria,
  buscar,
  cumpleFiltros,
  filtrarPorCategoria,
  filtrarPorEtiqueta,
  filtrarPorVista,
  filtrarProductos,
  normalizar,
  totalEstimado,
  vistaDe,
} from './filtros'
import { formatoCLP, textoCompartir } from './formato'
import { parsearImportacion } from './importar'
import { categoriaDe, estadoDe } from './migracion'
import type { Producto } from './tipos'

let n = 0
function prod(parcial: Partial<Producto> & Pick<Producto, 'nombre'>): Producto {
  n++
  return {
    id: `id-${n}`,
    categoria: 'Despensa',
    estado: 'falta',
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
  prod({ nombre: 'Arroz', categoria: 'Despensa', precio: 2500, cantidad: '2kg' }),
  prod({ nombre: 'Ají en pasta', categoria: 'Condimentos', estado: 'hay' }),
  prod({ nombre: 'Detergente', categoria: 'Limpieza', estado: 'poco', precio: 6000, etiquetas: ['Quincena'] }),
  prod({ nombre: 'Aceite', categoria: 'Despensa', precio: 4000 }),
  prod({ nombre: 'Ñoquis', categoria: 'Refrigerados', estado: 'hay' }),
]

describe('normalizar', () => {
  it('quita tildes y mayúsculas', () => {
    expect(normalizar('  ÁJÍ Ñandú ')).toBe('aji nandu')
  })
})

describe('filtros', () => {
  it('por comprar incluye lo que falta y lo que queda poco; en casa, lo que hay', () => {
    expect(filtrarPorVista(lista, 'por-comprar').map((p) => p.nombre)).toEqual(['Arroz', 'Detergente', 'Aceite'])
    expect(filtrarPorVista(lista, 'en-casa').map((p) => p.nombre)).toEqual(['Ají en pasta', 'Ñoquis'])
    expect(filtrarPorVista(lista, 'todos')).toHaveLength(5)
  })

  it('cada estado tiene una vista de destino', () => {
    expect(vistaDe('hay')).toBe('en-casa')
    expect(vistaDe('poco')).toBe('por-comprar')
    expect(vistaDe('falta')).toBe('por-comprar')
  })

  it('filtra por categoría y etiqueta; null no filtra', () => {
    expect(filtrarPorCategoria(lista, 'Limpieza').map((p) => p.nombre)).toEqual(['Detergente'])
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

  it('la búsqueda también mira la categoría', () => {
    expect(buscar(lista, 'limpieza').map((p) => p.nombre)).toEqual(['Detergente'])
    expect(buscar(lista, 'refrig').map((p) => p.nombre)).toEqual(['Ñoquis'])
  })

  it('combina todos los filtros', () => {
    const r = filtrarProductos(lista, { vista: 'por-comprar', categoria: 'Despensa', etiqueta: null, busqueda: 'ar' })
    expect(r.map((p) => p.nombre)).toEqual(['Arroz'])
  })

  it('cumpleFiltros sirve para datos aún sin guardar', () => {
    const datos = { nombre: 'Leche', categoria: 'Refrigerados' as const, estado: 'falta' as const, etiquetas: [] }
    expect(cumpleFiltros(datos, { vista: 'por-comprar', categoria: null, etiqueta: null, busqueda: '' })).toBe(true)
    expect(cumpleFiltros(datos, { vista: 'en-casa', categoria: null, etiqueta: null, busqueda: '' })).toBe(false)
    expect(cumpleFiltros(datos, { vista: 'todos', categoria: null, etiqueta: 'Quincena', busqueda: '' })).toBe(false)
    expect(cumpleFiltros(datos, { vista: 'todos', categoria: null, etiqueta: null, busqueda: 'pan' })).toBe(false)
  })
})

describe('agruparPorCategoria', () => {
  it('respeta el orden del recorrido de compra y ordena por nombre en español', () => {
    const grupos = agruparPorCategoria(lista)
    expect(grupos.map((g) => g.categoria)).toEqual(['Despensa', 'Condimentos', 'Refrigerados', 'Limpieza'])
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
  it('agrupa por categoría, muestra cantidad, marca lo que queda poco y pone el total al final', () => {
    const texto = textoCompartir(filtrarPorVista(lista, 'por-comprar'))
    expect(texto).toBe(
      [
        '🛒 *Lista de compras*',
        '',
        '*Despensa*',
        '• Aceite',
        '• Arroz (2kg)',
        '',
        '*Limpieza*',
        '• Detergente (queda poco)',
        '',
        'Total estimado: $12.500',
      ].join('\n'),
    )
  })

  it('omite el total si ningún producto tiene precio', () => {
    expect(textoCompartir([prod({ nombre: 'Sal', categoria: 'Condimentos' })])).not.toContain('Total')
  })
})

describe('migración del modelo v1', () => {
  it('mapea cada categoría vieja y aplica las excepciones por nombre', () => {
    expect(categoriaDe('Arroz', 'Alimentos')).toBe('Despensa')
    expect(categoriaDe('Ketchup', 'Extras')).toBe('Condimentos')
    expect(categoriaDe('Galletas', 'Extras')).toBe('Despensa')
    expect(categoriaDe('Paltas', 'Alimentos')).toBe('Feria')
    expect(categoriaDe('Papel higiénico DyL', 'Higiene')).toBe('Desechables')
    expect(categoriaDe('Bolsas con asa', 'Cocina')).toBe('Desechables')
    expect(categoriaDe('Perfume', 'Personal')).toBe('Cuidado personal')
    expect(categoriaDe('Pollo', 'Refrigerados/Congelados')).toBe('Refrigerados')
  })

  it('las categorías vigentes no se tocan (aunque el nombre esté en las excepciones)', () => {
    expect(categoriaDe('Paltas', 'Despensa')).toBe('Despensa')
    expect(categoriaDe('X', 'Nada')).toBeNull()
  })

  it('deduce el estado de tenemos y de la etiqueta "Queda poco"', () => {
    expect(estadoDe({ tenemos: true })).toBe('hay')
    expect(estadoDe({ tenemos: false })).toBe('falta')
    expect(estadoDe({ tenemos: true, etiquetas: ['Queda poco'] })).toBe('poco')
    expect(estadoDe({ estado: 'poco', tenemos: true })).toBe('poco')
    expect(estadoDe({})).toBe('falta')
  })
})

describe('parsearImportacion', () => {
  it('normaliza y descarta campos desconocidos', () => {
    const r = parsearImportacion([
      { id: 'x', nombre: ' Pan ', categoria: 'Despensa', estado: 'hay', etiquetas: ['Quincena', 'Otra'], precio: 1500.4, cantidad: 3 },
      { nombre: 'Sal', categoria: 'Condimentos' },
    ])
    expect(r[0]).toEqual({ nombre: 'Pan', categoria: 'Despensa', estado: 'hay', etiquetas: ['Quincena'], precio: 1500, cantidad: '3', imagen: null })
    expect(r[1]).toEqual({ nombre: 'Sal', categoria: 'Condimentos', estado: 'falta', etiquetas: [], precio: null, cantidad: null, imagen: null })
  })

  it('descarta workspace_id del JSON exportado', () => {
    const r = parsearImportacion([{ id: 'x', workspace_id: 'ws-1', nombre: 'Pan', categoria: 'Despensa' }])
    expect(r[0]).not.toHaveProperty('workspace_id')
    expect(r[0]).not.toHaveProperty('id')
  })

  it('acepta respaldos del modelo v1', () => {
    const r = parsearImportacion([
      { nombre: 'Mayo', categoria: 'Extras', tenemos: true, etiquetas: ['Muy caro'] },
      { nombre: 'Cloro', categoria: 'Aseo', tenemos: true, etiquetas: ['Queda poco', 'Quincena'] },
    ])
    expect(r.map((p) => [p.categoria, p.estado, p.etiquetas])).toEqual([
      ['Condimentos', 'hay', []],
      ['Limpieza', 'poco', ['Quincena']],
    ])
  })

  it('conserva solo fotos con URL pública', () => {
    const r = parsearImportacion([
      { nombre: 'A', categoria: 'Limpieza', imagen: 'https://x.supabase.co/storage/v1/object/public/productos/a.webp' },
      { nombre: 'B', categoria: 'Limpieza', imagen: 'idb:123' },
    ])
    expect(r.map((p) => p.imagen)).toEqual(['https://x.supabase.co/storage/v1/object/public/productos/a.webp', null])
  })

  it('rechaza datos inválidos', () => {
    expect(() => parsearImportacion({})).toThrow(/arreglo/)
    expect(() => parsearImportacion([{ nombre: '', categoria: 'Limpieza' }])).toThrow(/nombre/)
    expect(() => parsearImportacion([{ nombre: 'X', categoria: 'Nada' }])).toThrow(/categoría/)
    expect(() => parsearImportacion([{ nombre: 'X', categoria: 'Limpieza', precio: -1 }])).toThrow(/precio/)
  })
})
