import { useState, type FormEvent } from 'react'
import { Check, LoaderCircle, Trash2 } from 'lucide-react'
import { META_CATEGORIA, META_ETIQUETA, tono } from '../domain/categorias'
import { CATEGORIAS, ETIQUETAS, type Categoria, type Etiqueta, type Producto, type ProductoInput } from '../domain/tipos'
import { CampoFoto, type CambioFoto } from './CampoFoto'
import { Confirmar, Dialogo } from './Dialogo'

export type DatosProducto = Omit<ProductoInput, 'imagen'>

interface Props {
  /** null = producto nuevo. */
  producto: Producto | null
  /** Valores de partida para un producto nuevo. */
  inicial: Pick<ProductoInput, 'categoria' | 'tenemos'>
  onGuardar: (datos: DatosProducto, foto: CambioFoto) => Promise<void>
  onEliminar: () => void
  onCerrar: () => void
  avisar: (mensaje: string) => void
}

const miles = new Intl.NumberFormat('es-CL')

export function HojaProducto({ producto, inicial, onGuardar, onEliminar, onCerrar, avisar }: Props) {
  const [nombre, setNombre] = useState(producto?.nombre ?? '')
  const [categoria, setCategoria] = useState<Categoria>(producto?.categoria ?? inicial.categoria)
  const [tenemos, setTenemos] = useState(producto?.tenemos ?? inicial.tenemos)
  const [etiquetas, setEtiquetas] = useState<Etiqueta[]>(producto?.etiquetas ?? [])
  const [precio, setPrecio] = useState(producto?.precio != null ? String(producto.precio) : '')
  const [cantidad, setCantidad] = useState(producto?.cantidad ?? '')
  const [foto, setFoto] = useState<CambioFoto>({ tipo: 'igual' })
  const [guardando, setGuardando] = useState(false)
  const [confirmandoBorrado, setConfirmandoBorrado] = useState(false)

  const valido = nombre.trim().length > 0

  const alEnviar = async (e: FormEvent) => {
    e.preventDefault()
    if (!valido || guardando) return
    setGuardando(true)
    try {
      await onGuardar(
        {
          nombre: nombre.trim(),
          categoria,
          tenemos,
          etiquetas: ETIQUETAS.filter((x) => etiquetas.includes(x)),
          precio: precio === '' ? null : Number(precio),
          cantidad: cantidad.trim() || null,
        },
        foto,
      )
    } finally {
      setGuardando(false)
    }
  }

  const alternarEtiqueta = (e: Etiqueta) =>
    setEtiquetas((actuales) => (actuales.includes(e) ? actuales.filter((x) => x !== e) : [...actuales, e]))

  const pie = (
    <div className="flex gap-3">
      {producto && (
        <button
          type="button"
          className="btn-icono h-12 w-12 rounded-xl border border-linea text-peligro hover:bg-peligro-suave hover:text-peligro"
          onClick={() => setConfirmandoBorrado(true)}
          aria-label="Eliminar producto"
          title="Eliminar producto"
        >
          <Trash2 size={20} />
        </button>
      )}
      <button type="submit" form="form-producto" className="btn-primario h-12 flex-1 rounded-xl" disabled={!valido || guardando}>
        {guardando ? <LoaderCircle size={19} className="animate-spin" /> : <Check size={19} strokeWidth={2.5} />}
        {guardando ? 'Guardando…' : producto ? 'Guardar cambios' : 'Agregar a la despensa'}
      </button>
    </div>
  )

  return (
    <Dialogo titulo={producto ? 'Editar producto' : 'Nuevo producto'} onCerrar={onCerrar} pie={pie}>
      <form id="form-producto" onSubmit={(e) => void alEnviar(e)} className="flex flex-col gap-6">
        <CampoFoto actual={producto?.imagen ?? null} categoria={categoria} cambio={foto} onCambio={setFoto} onError={avisar} />

        <label className="flex flex-col gap-2">
          <span className="etiqueta-campo">Nombre</span>
          <input
            className="campo text-[1.0625rem] font-medium"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            autoFocus={!producto}
            autoCapitalize="sentences"
            autoComplete="off"
            placeholder="Ej: Leche descremada"
            required
          />
        </label>

        <fieldset className="flex flex-col gap-2">
          <legend className="etiqueta-campo mb-2">Categoría</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {CATEGORIAS.map((c) => {
              const meta = META_CATEGORIA[c]
              const Icono = meta.icono
              return (
                <label
                  key={c}
                  className="flex h-12 cursor-pointer items-center gap-2.5 rounded-xl border border-linea bg-superficie px-2.5 text-sm font-medium text-tinta-2 transition select-none hover:border-linea-fuerte has-checked:border-transparent has-checked:bg-tinta has-checked:text-fondo has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-acento"
                >
                  <input
                    type="radio"
                    name="categoria"
                    value={c}
                    checked={categoria === c}
                    onChange={() => setCategoria(c)}
                    className="sr-only"
                  />
                  <span className="tinte grid size-7 shrink-0 place-items-center rounded-lg" style={tono(meta.h)}>
                    <Icono size={15} aria-hidden="true" />
                  </span>
                  <span className="min-w-0 leading-tight">{c === 'Refrigerados/Congelados' ? 'Refrigerados' : c}</span>
                </label>
              )
            })}
          </div>
        </fieldset>

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-2">
            <span className="etiqueta-campo">Cantidad</span>
            <input
              className="campo"
              value={cantidad}
              onChange={(e) => setCantidad(e.target.value)}
              placeholder="2, 3 kg…"
              autoComplete="off"
            />
          </label>
          <label className="flex flex-col gap-2">
            <span className="etiqueta-campo">Precio estimado</span>
            <span className="relative">
              <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-tinta-3">$</span>
              <input
                className="campo pl-7 tabular-nums"
                value={precio === '' ? '' : miles.format(Number(precio))}
                onChange={(e) => setPrecio(e.target.value.replace(/\D/g, '').replace(/^0+(?=\d)/, ''))}
                inputMode="numeric"
                placeholder="Total"
                autoComplete="off"
              />
            </span>
          </label>
        </div>

        <fieldset>
          <legend className="etiqueta-campo mb-2">Etiquetas</legend>
          <div className="flex flex-wrap gap-2">
            {ETIQUETAS.map((e) => {
              const meta = META_ETIQUETA[e]
              const Icono = meta.icono
              return (
                <button
                  key={e}
                  type="button"
                  aria-pressed={etiquetas.includes(e)}
                  onClick={() => alternarEtiqueta(e)}
                  className="chip h-10 px-3.5"
                >
                  <Icono size={15} aria-hidden="true" className={etiquetas.includes(e) ? '' : 'tinte-texto'} style={tono(meta.h)} />
                  {e}
                </button>
              )
            })}
          </div>
        </fieldset>

        <button
          type="button"
          role="switch"
          aria-checked={tenemos}
          onClick={() => setTenemos((t) => !t)}
          className="flex min-h-16 items-center justify-between gap-4 rounded-2xl bg-superficie-2 px-4 py-3 text-left transition hover:bg-superficie-3"
        >
          <span>
            <span className="block font-medium">Lo tenemos en casa</span>
            <span className="block text-[0.8125rem] text-tinta-3">
              {tenemos ? 'Aparece en «En casa».' : 'Aparece en «Por comprar».'}
            </span>
          </span>
          <span className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${tenemos ? 'bg-acento' : 'bg-linea-fuerte'}`}>
            <span
              className={`absolute top-0.5 size-6 rounded-full bg-white shadow-sm transition-[left] ${tenemos ? 'left-[1.375rem]' : 'left-0.5'}`}
            />
          </span>
        </button>
      </form>

      {confirmandoBorrado && producto && (
        <Confirmar
          titulo="¿Eliminar producto?"
          mensaje={`«${producto.nombre}» se eliminará de la despensa, con su foto.`}
          confirmarTexto="Eliminar"
          peligro
          onConfirmar={onEliminar}
          onCancelar={() => setConfirmandoBorrado(false)}
        />
      )}
    </Dialogo>
  )
}
