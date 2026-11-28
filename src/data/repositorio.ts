import type { Producto, ProductoInput, ProductoPatch } from '../domain/tipos'

export type ModoDatos = 'local' | 'supabase'

export interface Repositorio {
  readonly modo: ModoDatos
  list(): Promise<Producto[]>
  create(input: ProductoInput): Promise<Producto>
  update(id: string, patch: ProductoPatch): Promise<Producto>
  remove(id: string): Promise<void>
  /** Avisa de cambios hechos fuera de esta instancia (otra pestaña u otro dispositivo). Devuelve la función para cancelar. */
  subscribe(onChange: () => void): () => void
  /** Reemplaza todo el contenido (importar, restaurar semilla). Los ids se regeneran. */
  replaceAll(productos: ProductoInput[]): Promise<void>
  /** Guarda una foto ya comprimida y devuelve la referencia para el campo `imagen`. */
  guardarImagen(blob: Blob): Promise<string>
  /** Borra una foto que ya no usa ningún producto. Ignora referencias ajenas a este repositorio. */
  borrarImagen(ref: string): Promise<void>
}
