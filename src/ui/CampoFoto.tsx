import { useEffect, useRef, useState } from 'react'
import { Camera, ImagePlus, LoaderCircle, RefreshCw, Trash2 } from 'lucide-react'
import { comprimirImagen, useUrlImagen } from '../data/imagenes'
import { META_CATEGORIA, tono } from '../domain/categorias'
import type { Categoria } from '../domain/tipos'

export type CambioFoto = { tipo: 'igual' } | { tipo: 'nueva'; blob: Blob } | { tipo: 'quitar' }

interface Props {
  /** Foto guardada del producto (null si no tiene o es nuevo). */
  actual: string | null
  categoria: Categoria
  cambio: CambioFoto
  onCambio: (c: CambioFoto) => void
  onError: (mensaje: string) => void
}

/**
 * Foto del producto. En el celular: cámara trasera o galería. En el PC: elegir archivo,
 * arrastrar y soltar, o pegar con Ctrl+V. La imagen se comprime antes de guardarse.
 */
export function CampoFoto({ actual, categoria, cambio, onCambio, onError }: Props) {
  const camara = useRef<HTMLInputElement>(null)
  const galeria = useRef<HTMLInputElement>(null)
  const [procesando, setProcesando] = useState(false)
  const [arrastrando, setArrastrando] = useState(false)

  const urlGuardada = useUrlImagen(cambio.tipo === 'igual' ? actual : null)
  const [urlNueva, setUrlNueva] = useState<string | null>(null)
  useEffect(() => {
    if (cambio.tipo !== 'nueva') return setUrlNueva(null)
    const u = URL.createObjectURL(cambio.blob)
    setUrlNueva(u)
    return () => URL.revokeObjectURL(u)
  }, [cambio])
  const vista = cambio.tipo === 'nueva' ? urlNueva : cambio.tipo === 'igual' ? urlGuardada : null
  const tieneFoto = cambio.tipo === 'nueva' || (cambio.tipo === 'igual' && actual !== null)

  const procesar = async (archivo: File | undefined | null) => {
    if (!archivo) return
    if (!archivo.type.startsWith('image/')) return onError('Ese archivo no es una imagen.')
    setProcesando(true)
    try {
      onCambio({ tipo: 'nueva', blob: await comprimirImagen(archivo) })
    } catch (e) {
      onError(e instanceof Error ? e.message : 'No se pudo leer la imagen.')
    } finally {
      setProcesando(false)
    }
  }
  const procesarRef = useRef(procesar)
  procesarRef.current = procesar

  // Pegar una imagen copiada (captura, foto desde el navegador) mientras la hoja está abierta.
  useEffect(() => {
    const alPegar = (e: ClipboardEvent) => {
      const archivo = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'))
      if (!archivo) return
      e.preventDefault()
      void procesarRef.current(archivo)
    }
    document.addEventListener('paste', alPegar)
    return () => document.removeEventListener('paste', alPegar)
  }, [])

  const meta = META_CATEGORIA[categoria]
  const Icono = meta.icono
  const entradas = (
    <>
      <input
        ref={camara}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          void procesar(e.target.files?.[0])
          e.target.value = ''
        }}
      />
      <input
        ref={galeria}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void procesar(e.target.files?.[0])
          e.target.value = ''
        }}
      />
    </>
  )

  const soltar = {
    onDragOver: (e: React.DragEvent) => {
      if (![...e.dataTransfer.items].some((i) => i.kind === 'file')) return
      e.preventDefault()
      setArrastrando(true)
    },
    onDragLeave: () => setArrastrando(false),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault()
      setArrastrando(false)
      void procesar(e.dataTransfer.files[0])
    },
  }

  if (tieneFoto) {
    return (
      <div
        {...soltar}
        className={`group relative aspect-[4/3] overflow-hidden rounded-2xl sm:aspect-[16/10] ${arrastrando ? 'ring-4 ring-acento/40' : ''}`}
      >
        {entradas}
        <span className="tinte absolute inset-0 grid place-items-center" style={tono(meta.h)}>
          <Icono size={36} strokeWidth={1.5} aria-hidden="true" />
        </span>
        {vista && <img src={vista} alt="Foto del producto" className="absolute inset-0 size-full object-cover" />}
        {procesando && <Procesando />}
        <div className="absolute inset-x-0 bottom-0 flex justify-end gap-2 bg-gradient-to-t from-black/55 to-transparent p-3 pt-10">
          <button
            type="button"
            className="btn h-10 rounded-xl bg-white/90 px-3 text-sm text-neutral-900 backdrop-blur hover:bg-white"
            onClick={() => galeria.current?.click()}
          >
            <RefreshCw size={16} /> Cambiar
          </button>
          <button
            type="button"
            className="btn h-10 rounded-xl bg-white/90 px-3 text-sm text-red-700 backdrop-blur hover:bg-white"
            onClick={() => onCambio({ tipo: 'quitar' })}
          >
            <Trash2 size={16} /> Quitar
          </button>
        </div>
      </div>
    )
  }

  return (
    <div
      {...soltar}
      className={`relative flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed px-4 py-5 text-center transition ${
        arrastrando ? 'border-acento bg-acento-suave' : 'border-linea-fuerte bg-superficie-2/60'
      }`}
    >
      {entradas}
      <span className="tinte grid size-12 place-items-center rounded-2xl" style={tono(meta.h)}>
        <ImagePlus size={22} aria-hidden="true" />
      </span>
      <div>
        <p className="text-[0.9375rem] font-medium">Agrega una foto</p>
        <p className="mt-0.5 text-[0.8125rem] text-tinta-3">
          <span className="pointer-coarse:hidden">Arrástrala aquí, pégala con Ctrl+V o elige un archivo.</span>
          <span className="pointer-fine:hidden">Así la reconoces de un vistazo en el súper.</span>
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" className="btn-secundario h-10 rounded-xl px-3.5 text-sm pointer-fine:hidden" onClick={() => camara.current?.click()}>
          <Camera size={17} /> Tomar foto
        </button>
        <button type="button" className="btn-secundario h-10 rounded-xl px-3.5 text-sm" onClick={() => galeria.current?.click()}>
          <ImagePlus size={17} /> <span className="pointer-fine:hidden">Galería</span>
          <span className="pointer-coarse:hidden">Elegir archivo</span>
        </button>
      </div>
      {procesando && <Procesando />}
    </div>
  )
}

function Procesando() {
  return (
    <span className="absolute inset-0 grid place-items-center rounded-2xl bg-superficie/70 backdrop-blur-sm" role="status">
      <span className="flex items-center gap-2 text-sm font-medium">
        <LoaderCircle size={18} className="animate-spin" aria-hidden="true" /> Procesando foto…
      </span>
    </span>
  )
}
