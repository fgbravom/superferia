import { META_CATEGORIA, tono } from '../domain/categorias'
import { totalEstimado } from '../domain/filtros'
import { formatoCLP } from '../domain/formato'
import type { Disposicion, GrupoCategoria, Producto } from '../domain/tipos'
import { FilaProducto, TarjetaProducto } from './FilaProducto'

interface Props {
  grupos: GrupoCategoria[]
  disposicion: Disposicion
  mostrarSubtotal: boolean
  onAlternar: (producto: Producto) => void
  onEditar: (producto: Producto) => void
}

export function ListaProductos({ grupos, disposicion, mostrarSubtotal, onAlternar, onEditar }: Props) {
  const Item = disposicion === 'lista' ? FilaProducto : TarjetaProducto
  return (
    <div className="flex flex-col gap-5">
      {grupos.map(({ categoria, productos }) => {
        const meta = META_CATEGORIA[categoria]
        const Icono = meta.icono
        const subtotal = totalEstimado(productos)
        const id = `grupo-${categoria.replace(/\W/g, '')}`
        return (
          <section key={categoria} aria-labelledby={id}>
            <h2
              id={id}
              className="sticky top-[var(--alto-encabezado,0px)] z-10 -mx-4 flex items-center gap-2.5 bg-fondo/85 px-4 py-2 backdrop-blur-md md:-mx-6 md:px-6 lg:-mx-10 lg:px-10"
            >
              <span className="tinte grid size-7 place-items-center rounded-lg" style={tono(meta.h)}>
                <Icono size={15} strokeWidth={2} aria-hidden="true" />
              </span>
              <span className="text-[0.9375rem] font-semibold tracking-tight">{categoria}</span>
              <span className="text-sm text-tinta-3 tabular-nums">{productos.length}</span>
              {mostrarSubtotal && subtotal > 0 && (
                <span className="ml-auto text-sm text-tinta-3 tabular-nums">{formatoCLP(subtotal)}</span>
              )}
            </h2>
            <ul
              className={
                disposicion === 'lista'
                  ? 'mt-1 grid gap-1 xl:grid-cols-2 min-[1800px]:grid-cols-3'
                  : 'mt-2 grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] lg:gap-4'
              }
            >
              {productos.map((p) => (
                <Item key={p.id} producto={p} onAlternar={onAlternar} onEditar={onEditar} />
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
