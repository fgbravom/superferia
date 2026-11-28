import type { ProductoInput } from '../domain/tipos'
import { SEMILLA } from './semilla'

export interface WorkspaceCreado {
  id: string
  /** Mensaje si el workspace quedó creado pero no se pudo cargar la lista de ejemplo. */
  avisoSemilla: string | null
}

/**
 * Crea el workspace y, si se pide, lo llena con la lista de ejemplo ANTES de devolver el id. Quien llama lo
 * activa recién después: así `Despensa` nunca se monta sobre un workspace a medio llenar (ni su carga inicial
 * compite con el `replaceAll`). Si falla el llenado, el workspace igual queda creado (vacío) y se avisa.
 * Si falla la creación, lanza el error (ya traducido por RepoWorkspaces).
 */
export async function crearWorkspaceConLista(
  crear: (nombre: string) => Promise<string>,
  sembrar: (id: string, productos: ProductoInput[]) => Promise<void>,
  nombre: string,
  conSemilla: boolean,
  semilla: ProductoInput[] = SEMILLA,
): Promise<WorkspaceCreado> {
  const id = await crear(nombre)
  if (!conSemilla) return { id, avisoSemilla: null }
  try {
    await sembrar(id, semilla)
    return { id, avisoSemilla: null }
  } catch (e) {
    const motivo = e instanceof Error ? e.message : 'error desconocido'
    return { id, avisoSemilla: `Se creó «${nombre}», pero no se pudo cargar la lista de ejemplo: ${motivo}` }
  }
}
