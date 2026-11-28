// Cliente de Supabase falso para las pruebas: registra cada llamada y responde lo que diga `responder`.
import type { SupabaseClient } from '@supabase/supabase-js'

export interface Llamada {
  /** `rpc:<nombre>`, la tabla (`productos`) o `storage:<bucket>`. */
  destino: string
  /** select / insert / update / delete / rpc / upload / remove / list / getPublicUrl. */
  op: string
  payload?: unknown
  filtros: Array<[string, unknown]>
  /** Si tras insert/update/delete se encadenó `.select()`. */
  devuelve: boolean
}

export interface Respuesta {
  data?: unknown
  error?: { message: string } | null
}

export interface EscuchaFalsa {
  tipo: string
  filtro: Record<string, unknown>
  cb: () => void
}

export function crearClienteFalso(responder: (llamada: Llamada) => Respuesta | undefined = () => undefined) {
  const llamadas: Llamada[] = []
  const escuchas: EscuchaFalsa[] = []
  const canalesCerrados: unknown[] = []

  const resolver = (l: Llamada) => {
    const r = responder(l) ?? {}
    return { data: r.data ?? null, error: r.error ?? null }
  }
  const nueva = (destino: string, op: string, payload?: unknown): Llamada => {
    const l: Llamada = { destino, op, payload, filtros: [], devuelve: false }
    llamadas.push(l)
    return l
  }

  // Constructor de consultas: encadenable y "await-able", como el de PostgREST.
  function consulta(destino: string, op: string, payload?: unknown) {
    const l = nueva(destino, op, payload)
    const q = {
      select: () => {
        if (op !== 'select') l.devuelve = true
        return q
      },
      eq: (col: string, valor: unknown) => (l.filtros.push([`eq:${col}`, valor]), q),
      order: (col: string) => (l.filtros.push([`order:${col}`, true]), q),
      single: () => q,
      maybeSingle: () => q,
      then: (ok: (r: unknown) => unknown, ko?: (e: unknown) => unknown) => Promise.resolve(resolver(l)).then(ok, ko),
    }
    return q
  }

  const cliente = {
    from: (tabla: string) => ({
      select: (cols?: string) => consulta(tabla, 'select', cols),
      insert: (valores: unknown) => consulta(tabla, 'insert', valores),
      update: (valores: unknown) => consulta(tabla, 'update', valores),
      delete: () => consulta(tabla, 'delete'),
    }),
    rpc: (nombre: string, args?: unknown) => {
      const l = nueva(`rpc:${nombre}`, 'rpc', args)
      return Promise.resolve(resolver(l))
    },
    storage: {
      from: (bucket: string) => ({
        upload: (ruta: string, ...resto: unknown[]) =>
          Promise.resolve(resolver(nueva(`storage:${bucket}`, 'upload', [ruta, ...resto]))),
        remove: (rutas: string[]) => Promise.resolve(resolver(nueva(`storage:${bucket}`, 'remove', rutas))),
        list: (carpeta: string, opciones?: unknown) =>
          Promise.resolve(resolver(nueva(`storage:${bucket}`, 'list', [carpeta, opciones]))),
        getPublicUrl: (ruta: string) => {
          nueva(`storage:${bucket}`, 'getPublicUrl', ruta)
          return { data: { publicUrl: `https://x.supabase.co/storage/v1/object/public/${bucket}/${ruta}` } }
        },
      }),
    },
    channel: () => {
      const canal = {
        on: (tipo: string, filtro: Record<string, unknown>, cb: () => void) => (escuchas.push({ tipo, filtro, cb }), canal),
        subscribe: () => canal,
      }
      return canal
    },
    removeChannel: (canal: unknown) => {
      canalesCerrados.push(canal)
      return Promise.resolve('ok')
    },
  }

  return { cliente: cliente as unknown as SupabaseClient, llamadas, escuchas, canalesCerrados }
}
