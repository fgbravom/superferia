import type { SupabaseClient } from '@supabase/supabase-js'
import type { Producto, ProductoInput, ProductoPatch } from '../domain/tipos'
import type { Repositorio } from './repositorio'

const TABLA = 'productos'
const BUCKET = 'productos'
const MARCA_PUBLICA = `/storage/v1/object/public/${BUCKET}/`
const LOTE = 200

// Los errores de PostgREST no son instancias de Error: se envuelven para mostrar el mensaje.
function fallar(error: { message: string }): never {
  throw new Error(error.message)
}

let contadorCanales = 0

export class RepoSupabase implements Repositorio {
  readonly modo = 'supabase' as const

  constructor(private readonly cliente: SupabaseClient) {}

  async list(): Promise<Producto[]> {
    const { data, error } = await this.cliente.from(TABLA).select('*').order('nombre')
    if (error) fallar(error)
    return data as Producto[]
  }

  async create(input: ProductoInput): Promise<Producto> {
    const { data, error } = await this.cliente.from(TABLA).insert(input).select().single()
    if (error) fallar(error)
    return data as Producto
  }

  async update(id: string, patch: ProductoPatch): Promise<Producto> {
    const { data, error } = await this.cliente.from(TABLA).update(patch).eq('id', id).select().single()
    if (error) fallar(error)
    return data as Producto
  }

  async remove(id: string): Promise<void> {
    const { error } = await this.cliente.from(TABLA).delete().eq('id', id)
    if (error) fallar(error)
  }

  subscribe(onChange: () => void): () => void {
    const canal = this.cliente
      .channel(`productos-cambios-${++contadorCanales}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: TABLA }, () => onChange())
      .subscribe()
    return () => {
      void this.cliente.removeChannel(canal)
    }
  }

  // No es atómico (borra y luego inserta por lotes); si falla a medias, se puede volver a importar.
  async replaceAll(productos: ProductoInput[]): Promise<void> {
    const { error: errorBorrar } = await this.cliente.from(TABLA).delete().not('id', 'is', null)
    if (errorBorrar) fallar(errorBorrar)
    for (let i = 0; i < productos.length; i += LOTE) {
      const { error } = await this.cliente.from(TABLA).insert(productos.slice(i, i + LOTE))
      if (error) fallar(error)
    }
  }

  async guardarImagen(blob: Blob): Promise<string> {
    const extension = blob.type === 'image/webp' ? 'webp' : 'jpg'
    const ruta = `${crypto.randomUUID()}.${extension}`
    const { error } = await this.cliente.storage
      .from(BUCKET)
      .upload(ruta, blob, { contentType: blob.type, cacheControl: '31536000', upsert: false })
    if (error) fallar(error)
    return this.cliente.storage.from(BUCKET).getPublicUrl(ruta).data.publicUrl
  }

  async borrarImagen(ref: string): Promise<void> {
    const i = ref.indexOf(MARCA_PUBLICA)
    if (i === -1) return // URL externa (importada): no es nuestra
    const { error } = await this.cliente.storage.from(BUCKET).remove([ref.slice(i + MARCA_PUBLICA.length)])
    if (error) fallar(error)
  }
}
