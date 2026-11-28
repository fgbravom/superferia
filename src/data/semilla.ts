import seed from './seed.json'
import type { ProductoInput } from '../domain/tipos'
import { fotoCatalogo } from './fotosCatalogo'

// seed.json lo genera el script de Notion (sin fotos); aquí se le da el tipo del dominio y la foto del catálogo.
export const SEMILLA: ProductoInput[] = (seed as unknown as Omit<ProductoInput, 'imagen'>[]).map((p) => ({
  ...p,
  imagen: fotoCatalogo(p.nombre),
}))
