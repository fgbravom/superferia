import { useEffect, useRef } from 'react'
import type { EstadoToast } from './useToast'

interface Props {
  toast: EstadoToast | null
  onCerrar: () => void
}

/**
 * Aviso flotante. Va en `popover` para quedar en la capa superior: así se ve incluso con un
 * diálogo modal abierto (por ejemplo, si falla subir una foto desde la hoja de producto).
 */
export function Toast({ toast, onCerrar }: Props) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el || typeof el.showPopover !== 'function') return
    if (toast) {
      // Se vuelve a abrir en cada aviso para quedar encima de un diálogo abierto después.
      if (el.matches(':popover-open')) el.hidePopover()
      el.showPopover()
    } else if (el.matches(':popover-open')) {
      el.hidePopover()
    }
  }, [toast])

  return (
    <div
      ref={ref}
      popover="manual"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-auto bottom-[calc(9.5rem+env(safe-area-inset-bottom))] mx-auto w-full max-w-md px-4 lg:right-6 lg:bottom-6 lg:left-auto lg:mx-0 lg:px-0"
    >
      {toast && (
        <div
          key={toast.id}
          role="status"
          className="pointer-events-auto flex w-full animate-aparece items-center gap-3 rounded-2xl bg-tinta py-2 pr-2 pl-4 text-sm text-fondo shadow-flota"
        >
          <span className="min-w-0 flex-1 py-2">{toast.mensaje}</span>
          {toast.accion && (
            <button
              type="button"
              onClick={() => {
                toast.accion?.onClick()
                onCerrar()
              }}
              className="h-10 shrink-0 rounded-xl px-3 font-semibold text-acento-suave hover:bg-fondo/10 dark:text-sobre-acento"
            >
              {toast.accion.etiqueta}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
