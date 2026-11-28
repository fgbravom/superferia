import type { SupabaseClient } from '@supabase/supabase-js'
import type { Producto, ProductoInput, ProductoPatch } from '../domain/tipos'
import type { Repositorio } from './repositorio'

const TABLA = 'productos'
const BUCKET = 'productos'
const MARCA_PUBLICA = `/storage/v1/object/public/${BUCKET}/`
const LOTE = 200
// Los eventos de realtime llegan en ráfagas (un replaceAll de 119 filas son 119 eventos): se agrupan en un solo aviso.
const ESPERA_AVISO_MS = 300

// Los errores de PostgREST no son instancias de Error: se envuelven para mostrar el mensaje.
function fallar(error: { message: string }): never {
  throw new Error(error.message)
}

let contadorCanales = 0

/** Productos de UN workspace: RLS deja ver todos los míos, así que cada consulta filtra por `workspace_id`. */
export class RepoSupabase implements Repositorio {
  readonly modo = 'supabase' as const

  constructor(
    private readonly cliente: SupabaseClient,
    private readonly workspaceId: string,
  ) {}

  async list(): Promise<Producto[]> {
    const { data, error } = await this.cliente
      .from(TABLA)
      .select('*')
      .eq('workspace_id', this.workspaceId)
      .order('nombre')
    if (error) fallar(error)
    return data as Producto[]
  }

  async create(input: ProductoInput): Promise<Producto> {
    const { data, error } = await this.cliente
      .from(TABLA)
      .insert({ ...input, workspace_id: this.workspaceId })
      .select()
      .single()
    if (error) fallar(error)
    return data as Producto
  }

  async update(id: string, patch: ProductoPatch): Promise<Producto> {
    const { data, error } = await this.cliente
      .from(TABLA)
      .update(patch)
      .eq('id', id)
      .eq('workspace_id', this.workspaceId)
      .select()
      .single()
    if (error) fallar(error)
    return data as Producto
  }

  async remove(id: string): Promise<void> {
    const { error } = await this.cliente.from(TABLA).delete().eq('id', id).eq('workspace_id', this.workspaceId)
    if (error) fallar(error)
  }

  subscribe(onChange: () => void): () => void {
    const filter = `workspace_id=eq.${this.workspaceId}`
    const cambio = { schema: 'public', table: TABLA }
    let temporizador: ReturnType<typeof setTimeout> | undefined
    const avisar = () => {
      clearTimeout(temporizador)
      temporizador = setTimeout(onChange, ESPERA_AVISO_MS)
    }
    const canal = this.cliente
      .channel(`productos-cambios-${++contadorCanales}`)
      .on('postgres_changes', { event: 'INSERT', ...cambio, filter }, avisar)
      .on('postgres_changes', { event: 'UPDATE', ...cambio, filter }, avisar)
      // Supabase no filtra los DELETE (llegan solo con la PK, de cualquier workspace): solo disparan una recarga.
      .on('postgres_changes', { event: 'DELETE', ...cambio }, avisar)
      .subscribe()
    return () => {
      clearTimeout(temporizador)
      void this.cliente.removeChannel(canal)
    }
  }

  // No es atómico (borra y luego inserta por lotes); si falla a medias, se puede volver a importar.
  // Solo toca este workspace: sin el filtro vaciaría también los demás que el usuario puede ver.
  async replaceAll(productos: ProductoInput[]): Promise<void> {
    const { error: errorBorrar } = await this.cliente.from(TABLA).delete().eq('workspace_id', this.workspaceId)
    if (errorBorrar) fallar(errorBorrar)
    const filas = productos.map((p) => ({ ...p, workspace_id: this.workspaceId }))
    for (let i = 0; i < filas.length; i += LOTE) {
      const { error } = await this.cliente.from(TABLA).insert(filas.slice(i, i + LOTE))
      if (error) fallar(error)
    }
  }

  async guardarImagen(blob: Blob): Promise<string> {
    const extension = blob.type === 'image/webp' ? 'webp' : 'jpg'
    // La carpeta es el workspace: las políticas de Storage dan acceso según ella.
    const ruta = `${this.workspaceId}/${crypto.randomUUID()}.${extension}`
    const { error } = await this.cliente.storage
      .from(BUCKET)
      .upload(ruta, blob, { contentType: blob.type, cacheControl: '31536000', upsert: false })
    if (error) fallar(error)
    return this.cliente.storage.from(BUCKET).getPublicUrl(ruta).data.publicUrl
  }

  async borrarImagen(ref: string): Promise<void> {
    const i = ref.indexOf(MARCA_PUBLICA)
    if (i === -1) return // URL externa (importada): no es nuestra
    const ruta = ref.slice(i + MARCA_PUBLICA.length)
    // Solo fotos de este workspace: un JSON importado puede traer fotos de otro workspace (o heredadas en la raíz),
    // y borrar el producto aquí no debe borrarlas allá.
    if (!ruta.startsWith(`${this.workspaceId}/`)) return
    const { error } = await this.cliente.storage.from(BUCKET).remove([ruta])
    if (error) fallar(error)
  }
}
