import type { Producto, ProductoInput, ProductoPatch } from '../domain/tipos'
import { borrarLocal, borrarTodasLocal, guardarLocal } from './imagenes'
import type { Repositorio } from './repositorio'
import { SEMILLA } from './semilla'

export const CLAVE_LOCAL = 'despensa:v1'

function nuevoProducto(input: ProductoInput): Producto {
  const ahora = new Date().toISOString()
  return { ...input, id: crypto.randomUUID(), created_at: ahora, updated_at: ahora }
}

export class RepoLocal implements Repositorio {
  readonly modo = 'local' as const

  constructor(
    private readonly storage: Storage = globalThis.localStorage,
    private readonly semilla: ProductoInput[] = SEMILLA,
  ) {}

  private leer(): Producto[] {
    const crudo = this.storage.getItem(CLAVE_LOCAL)
    if (crudo === null) {
      // Primer uso: se siembra con los productos de Notion.
      const sembrados = this.semilla.map(nuevoProducto)
      this.escribir(sembrados)
      return sembrados
    }
    try {
      const datos: unknown = JSON.parse(crudo)
      // Los datos guardados antes de las fotos no traen `imagen`.
      return Array.isArray(datos) ? (datos as Producto[]).map((p) => ({ ...p, imagen: p.imagen ?? null })) : []
    } catch {
      return []
    }
  }

  private escribir(productos: Producto[]): void {
    this.storage.setItem(CLAVE_LOCAL, JSON.stringify(productos))
  }

  async list(): Promise<Producto[]> {
    return this.leer()
  }

  async create(input: ProductoInput): Promise<Producto> {
    const producto = nuevoProducto(input)
    this.escribir([...this.leer(), producto])
    return producto
  }

  async update(id: string, patch: ProductoPatch): Promise<Producto> {
    const productos = this.leer()
    const i = productos.findIndex((p) => p.id === id)
    if (i === -1) throw new Error('El producto ya no existe.')
    const actualizado: Producto = { ...productos[i], ...patch, updated_at: new Date().toISOString() }
    productos[i] = actualizado
    this.escribir(productos)
    return actualizado
  }

  async remove(id: string): Promise<void> {
    this.escribir(this.leer().filter((p) => p.id !== id))
  }

  subscribe(onChange: () => void): () => void {
    const alRecibir = (e: StorageEvent) => {
      if (e.key === CLAVE_LOCAL || e.key === null) onChange()
    }
    window.addEventListener('storage', alRecibir)
    return () => window.removeEventListener('storage', alRecibir)
  }

  async replaceAll(productos: ProductoInput[]): Promise<void> {
    this.escribir(productos.map(nuevoProducto))
    // Lo importado solo trae fotos con URL pública: las locales anteriores quedan huérfanas.
    await borrarTodasLocal().catch(() => undefined)
  }

  guardarImagen(blob: Blob): Promise<string> {
    return guardarLocal(blob)
  }

  borrarImagen(ref: string): Promise<void> {
    return borrarLocal(ref)
  }
}
