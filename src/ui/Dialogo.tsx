import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

interface Props {
  titulo: string
  onCerrar: () => void
  children: ReactNode
  /** Barra fija al pie (acciones del formulario). */
  pie?: ReactNode
  /**
   * panel: hoja inferior en el celular y panel lateral derecho en pantallas medianas o más.
   * alerta: tarjeta centrada para confirmaciones.
   */
  variante?: 'panel' | 'alerta'
  descripcion?: string
}

/**
 * Diálogo modal sobre `<dialog>` nativo: el navegador atrapa el foco, lo devuelve al cerrar,
 * maneja Escape (solo el diálogo de más arriba) y deja el resto de la página inerte.
 */
export function Dialogo({ titulo, onCerrar, children, pie, variante = 'panel', descripcion }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const cerrarRef = useRef(onCerrar)
  cerrarRef.current = onCerrar

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (!d.open) d.showModal()
    // showModal enfocaría el primer botón (la X). Se prefiere el campo marcado con data-autofocus
    // o, si no hay, el propio diálogo (sin anillo de foco sobre la X).
    const destino = d.querySelector<HTMLElement>('[data-autofocus]')
    if (destino) destino.focus()
    else d.focus()
    return () => d.close()
  }, [])

  if (variante === 'alerta') {
    return (
      <dialog
        ref={ref}
        role="alertdialog"
        aria-label={titulo}
        tabIndex={-1}
        onCancel={(e) => {
          e.preventDefault()
          cerrarRef.current()
        }}
        onClick={(e) => e.target === e.currentTarget && cerrarRef.current()}
        className="m-auto w-[calc(100%-2.5rem)] outline-none max-w-sm animate-pop rounded-3xl bg-superficie text-tinta shadow-flota"
      >
        <div className="p-6">
          <h2 className="text-lg font-semibold tracking-tight">{titulo}</h2>
          {descripcion && <p className="mt-2 text-[0.9375rem] leading-relaxed text-tinta-2">{descripcion}</p>}
          <div className="mt-6">{children}</div>
        </div>
      </dialog>
    )
  }

  return (
    <dialog
      ref={ref}
      aria-label={titulo}
      tabIndex={-1}
      onCancel={(e) => {
        e.preventDefault()
        cerrarRef.current()
      }}
      onClick={(e) => e.target === e.currentTarget && cerrarRef.current()}
      className="mt-auto mb-0 w-full animate-sube outline-none bg-superficie text-tinta shadow-flota max-md:max-h-[94dvh] max-md:rounded-t-[1.75rem] md:mr-0 md:ml-auto md:h-dvh md:w-[30rem] md:animate-entra-derecha md:rounded-l-[1.75rem]"
    >
      <div className="flex max-h-[inherit] flex-col md:h-full">
        <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-linea-fuerte md:hidden" aria-hidden="true" />
        <header className="flex shrink-0 items-center justify-between gap-3 px-5 pt-3 pb-2 md:px-7 md:pt-6">
          <h2 className="text-xl font-semibold tracking-tight">{titulo}</h2>
          <button type="button" onClick={() => cerrarRef.current()} aria-label="Cerrar" className="btn-icono -mr-2 rounded-full">
            <X size={20} />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-2 pb-6 md:px-7">{children}</div>
        {pie && (
          <footer className="shrink-0 border-t border-linea bg-superficie px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:px-7 md:pb-6">
            {pie}
          </footer>
        )}
      </div>
    </dialog>
  )
}

export function Confirmar({
  titulo,
  mensaje,
  confirmarTexto,
  peligro,
  onConfirmar,
  onCancelar,
}: {
  titulo: string
  mensaje: string
  confirmarTexto: string
  peligro?: boolean
  onConfirmar: () => void
  onCancelar: () => void
}) {
  return (
    <Dialogo variante="alerta" titulo={titulo} descripcion={mensaje} onCerrar={onCancelar}>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" className="btn-secundario" onClick={onCancelar} data-autofocus>
          Cancelar
        </button>
        <button type="button" className={peligro ? 'btn-peligro' : 'btn-primario'} onClick={onConfirmar}>
          {confirmarTexto}
        </button>
      </div>
    </Dialogo>
  )
}
