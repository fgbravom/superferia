import { useEffect, useState } from 'react'

/** Lado mayor de la foto guardada: suficiente para la tarjeta en un monitor retina. */
const LADO_MAXIMO = 900
const CALIDAD = 0.82

/**
 * Reduce la foto antes de guardarla (una foto de celular pesa 3–8 MB; aquí queda en ~60–150 KB).
 * Respeta la orientación EXIF y prueba WebP; si el navegador no sabe codificarlo, usa JPEG.
 */
export async function comprimirImagen(archivo: Blob): Promise<Blob> {
  if (!archivo.type.startsWith('image/')) throw new Error('El archivo no es una imagen.')
  const bitmap = await createImageBitmap(archivo, { imageOrientation: 'from-image' })
  const escala = Math.min(1, LADO_MAXIMO / Math.max(bitmap.width, bitmap.height))
  const ancho = Math.round(bitmap.width * escala)
  const alto = Math.round(bitmap.height * escala)

  const lienzo = document.createElement('canvas')
  lienzo.width = ancho
  lienzo.height = alto
  const ctx = lienzo.getContext('2d')
  if (!ctx) throw new Error('El navegador no pudo procesar la imagen.')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bitmap, 0, 0, ancho, alto)
  bitmap.close()

  const aBlob = (tipo: string) =>
    new Promise<Blob | null>((res) => lienzo.toBlob(res, tipo, CALIDAD))
  const webp = await aBlob('image/webp')
  if (webp && webp.type === 'image/webp') return webp
  const jpeg = await aBlob('image/jpeg')
  if (!jpeg) throw new Error('No se pudo comprimir la imagen.')
  return jpeg
}

// ---- Almacén local (IndexedDB): las fotos no caben en localStorage (~5 MB en total). ----

const PREFIJO_LOCAL = 'idb:'
const BASE = 'despensa-imagenes'
const ALMACEN = 'imagenes'

let conexion: Promise<IDBDatabase> | null = null

function abrir(): Promise<IDBDatabase> {
  conexion ??= new Promise((res, rej) => {
    const pedido = indexedDB.open(BASE, 1)
    pedido.onupgradeneeded = () => pedido.result.createObjectStore(ALMACEN)
    pedido.onsuccess = () => res(pedido.result)
    pedido.onerror = () => {
      conexion = null
      rej(pedido.error ?? new Error('No se pudo abrir el almacén de fotos.'))
    }
  })
  return conexion
}

async function operar<T>(modo: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await abrir()
  return new Promise((res, rej) => {
    const pedido = fn(db.transaction(ALMACEN, modo).objectStore(ALMACEN))
    pedido.onsuccess = () => res(pedido.result)
    pedido.onerror = () => rej(pedido.error ?? new Error('Error del almacén de fotos.'))
  })
}

export function esLocal(ref: string): boolean {
  return ref.startsWith(PREFIJO_LOCAL)
}

export async function guardarLocal(blob: Blob): Promise<string> {
  const clave = crypto.randomUUID()
  await operar('readwrite', (s) => s.put(blob, clave))
  return PREFIJO_LOCAL + clave
}

export async function borrarLocal(ref: string): Promise<void> {
  if (!esLocal(ref)) return
  olvidarUrl(ref)
  await operar('readwrite', (s) => s.delete(ref.slice(PREFIJO_LOCAL.length)))
}

export async function borrarTodasLocal(): Promise<void> {
  if (typeof indexedDB === 'undefined') return
  for (const ref of urls.keys()) if (esLocal(ref)) olvidarUrl(ref)
  await operar('readwrite', (s) => s.clear())
}

// ---- Resolución de referencias a URLs mostrables ----

/** Object URLs de las fotos locales, creados una vez por sesión. */
const urls = new Map<string, Promise<string | null>>()

function olvidarUrl(ref: string) {
  const previa = urls.get(ref)
  urls.delete(ref)
  void previa?.then((u) => u && URL.revokeObjectURL(u))
}

function resolver(ref: string): Promise<string | null> {
  let url = urls.get(ref)
  if (!url) {
    url = operar<Blob | undefined>('readonly', (s) => s.get(ref.slice(PREFIJO_LOCAL.length)))
      .then((blob) => (blob ? URL.createObjectURL(blob) : null))
      .catch(() => null)
    urls.set(ref, url)
  }
  return url
}

/** URL lista para `<img src>`, o null mientras carga o si no hay foto. */
export function useUrlImagen(ref: string | null): string | null {
  const [local, setLocal] = useState<{ ref: string; url: string | null } | null>(null)

  useEffect(() => {
    if (!ref || !esLocal(ref)) return
    let vigente = true
    void resolver(ref).then((url) => vigente && setLocal({ ref, url }))
    return () => {
      vigente = false
    }
  }, [ref])

  if (!ref) return null
  if (!esLocal(ref)) return ref
  return local?.ref === ref ? local.url : null
}
