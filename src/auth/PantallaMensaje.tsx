import type { ReactNode } from 'react'
import { Marca } from '../ui/Navegacion'

interface Props {
  titulo: string
  detalle?: string
  children?: ReactNode
}

export function PantallaMensaje({ titulo, detalle, children }: Props) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-3 px-6 text-center">
      <Marca grande />
      <h1 className="mt-3 text-xl font-semibold tracking-tight">{titulo}</h1>
      {detalle && <p className="text-tinta-2">{detalle}</p>}
      {children}
    </main>
  )
}
