import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { CircleAlert, LoaderCircle, PartyPopper, SearchX, ShoppingBasket, House } from 'lucide-react'
import type { Repositorio } from './data/repositorio'
import { useProductos } from './data/useProductos'
import {
  agruparPorCategoria,
  buscar,
  cumpleFiltros,
  estaEnVista,
  filtrarPorEtiqueta,
  filtrarPorVista,
  filtrarProductos,
  totalEstimado,
  vistaDe,
} from './domain/filtros'
import { formatoCLP, textoCompartir, textoProductos } from './domain/formato'
import { CATEGORIAS, ETIQUETAS, type Categoria, type Estado, type Etiqueta, type Producto, type Vista } from './domain/tipos'
import { Ajustes } from './ui/Ajustes'
import { AvisoInvitaciones } from './ui/AvisoInvitaciones'
import type { CambioFoto } from './ui/CampoFoto'
import { Encabezado } from './ui/Encabezado'
import { DialogoNuevoWorkspace } from './ui/FormCrearWorkspace'
import { FiltrosActivos } from './ui/FiltrosActivos'
import { GuiaPrimerosPasos } from './ui/GuiaPrimerosPasos'
import { HojaWorkspace } from './ui/HojaWorkspace'
import { HojaProducto, type DatosProducto } from './ui/HojaProducto'
import { ListaProductos } from './ui/ListaProductos'
import { BarraLateral, NavInferior, VISTAS } from './ui/Navegacion'
import { escribiendo, useDisposicion, useGuiaVista, useTema } from './ui/preferencias'
import { MenuWorkspace, SelectorWorkspace } from './ui/SelectorWorkspace'
import type { ContextoWorkspaces } from './ui/tiposWorkspaces'
import { Toast } from './ui/Toast'
import { useToast } from './ui/useToast'

interface Props {
  repo: Repositorio
  email?: string
  onSalir?: () => void
  /** Selector, aviso de invitaciones y hoja del workspace. Ausente en modo local: sin selector. */
  workspaces?: ContextoWorkspaces
}

type Edicion = { tipo: 'nuevo' } | { tipo: 'editar'; id: string }

function contar<K extends string>(claves: readonly K[], fn: (k: K) => number): Record<K, number> {
  return Object.fromEntries(claves.map((k) => [k, fn(k)])) as Record<K, number>
}

export function Despensa({ repo, email, onSalir, workspaces: ws }: Props) {
  const { toast, mostrar, cerrar } = useToast()
  const { productos, cargando, errorCarga, crear, actualizar, eliminar, reemplazar, recargar } = useProductos(repo, mostrar)
  const { tema, setTema } = useTema()
  const { disposicion, setDisposicion } = useDisposicion()
  const { guiaVista, marcarGuiaVista } = useGuiaVista()
  // La guía se abre sola la primera vez (cuando la lista ya cargó) y luego desde Ajustes.
  const [guiaPedida, setGuiaPedida] = useState(false)
  const guiaAbierta = guiaPedida || (!guiaVista && !cargando && !errorCarga)

  const [vista, setVista] = useState<Vista>('por-comprar')
  const [categoria, setCategoria] = useState<Categoria | null>(null)
  const [etiqueta, setEtiqueta] = useState<Etiqueta | null>(null)
  const [busqueda, setBusqueda] = useState('')
  const [edicion, setEdicion] = useState<Edicion | null>(null)
  const [ajustesAbiertos, setAjustesAbiertos] = useState(false)
  const [panelWorkspace, setPanelWorkspace] = useState<'menu' | 'nuevo' | 'hoja' | null>(null)
  const refBusqueda = useRef<HTMLInputElement>(null)

  const hayFiltros = categoria !== null || etiqueta !== null || busqueda.trim() !== ''

  const contadorVista = useMemo(() => contar(['por-comprar', 'en-casa', 'todos'] as const, (v) => filtrarPorVista(productos, v).length), [productos])
  const enVista = useMemo(() => filtrarPorVista(productos, vista), [productos, vista])
  // Conteos de la barra lateral: respetan vista, búsqueda y el otro filtro, pero no el propio.
  const contadorCategoria = useMemo(() => {
    const base = buscar(filtrarPorEtiqueta(enVista, etiqueta), busqueda)
    return contar(CATEGORIAS, (c) => base.filter((p) => p.categoria === c).length)
  }, [enVista, etiqueta, busqueda])
  const contadorEtiqueta = useMemo(() => {
    const base = buscar(categoria ? enVista.filter((p) => p.categoria === categoria) : enVista, busqueda)
    return contar(ETIQUETAS, (e) => base.filter((p) => p.etiquetas.includes(e)).length)
  }, [enVista, categoria, busqueda])

  const filtros = useMemo(() => ({ vista, categoria, etiqueta, busqueda }), [vista, categoria, etiqueta, busqueda])
  const visibles = useMemo(() => filtrarProductos(productos, filtros), [productos, filtros])
  const grupos = useMemo(() => agruparPorCategoria(visibles), [visibles])
  const total = useMemo(() => totalEstimado(visibles), [visibles])
  // Compartir manda siempre la lista completa por comprar: los filtros son para mirar, no para recortar la compra.
  const porComprar = useMemo(() => filtrarPorVista(productos, 'por-comprar'), [productos])
  const totalPorComprar = useMemo(() => totalEstimado(porComprar), [porComprar])

  const nombreVista = VISTAS.find((v) => v.vista === vista)!.nombre
  const pocos = visibles.filter((p) => p.estado === 'poco').length
  const resumen = [
    textoProductos(visibles.length),
    vista === 'por-comprar' && pocos > 0 ? `${pocos} ${pocos === 1 ? 'queda' : 'quedan'} poco` : null,
    vista === 'por-comprar' ? `${formatoCLP(total)} estimado` : null,
  ]
    .filter(Boolean)
    .join(' · ')

  const limpiarFiltros = useCallback(() => {
    setCategoria(null)
    setEtiqueta(null)
    setBusqueda('')
  }, [])

  const cambiarVista = useCallback((v: Vista) => {
    setVista(v)
    window.scrollTo({ top: 0 })
  }, [])

  const alternar = useCallback(
    (p: Producto) => {
      const anterior = p.estado
      const nuevo: Estado = anterior === 'hay' ? 'falta' : 'hay'
      void actualizar(p.id, { estado: nuevo })
      // Si el producto sale de la vista actual, se ofrece deshacer (vuelve al estado exacto, incluido "queda poco").
      if (!estaEnVista(nuevo, vista)) {
        mostrar(nuevo === 'hay' ? `${p.nombre}: ya hay en casa` : `${p.nombre}: vuelve a por comprar`, {
          etiqueta: 'Deshacer',
          onClick: () => void actualizar(p.id, { estado: anterior }),
        })
      }
    },
    [actualizar, mostrar, vista],
  )

  /** Tras guardar, si el producto no calza con la vista o los filtros, se avisa en vez de dejar que desaparezca. */
  const avisarSiQuedaOculto = (datos: DatosProducto) => {
    if (cumpleFiltros(datos, filtros)) return
    const otraVista = !estaEnVista(datos.estado, vista)
    const destino = VISTAS.find((v) => v.vista === vistaDe(datos.estado))!.nombre
    mostrar(otraVista ? `${datos.nombre} quedó en «${destino}»` : `${datos.nombre} no calza con los filtros`, {
      etiqueta: 'Ver',
      onClick: () => {
        limpiarFiltros()
        if (otraVista) cambiarVista(vistaDe(datos.estado))
      },
    })
  }

  const editar = useCallback((p: Producto) => setEdicion({ tipo: 'editar', id: p.id }), [])
  const nuevo = useCallback(() => setEdicion({ tipo: 'nuevo' }), [])
  const cerrarEdicion = useCallback(() => setEdicion(null), [])
  const cerrarAjustes = useCallback(() => setAjustesAbiertos(false), [])
  const cerrarPanelWorkspace = useCallback(() => setPanelWorkspace(null), [])
  const cerrarGuia = useCallback(() => {
    setGuiaPedida(false)
    marcarGuiaVista()
  }, [marcarGuiaVista])

  const productoEnEdicion = edicion?.tipo === 'editar' ? (productos.find((p) => p.id === edicion.id) ?? null) : null

  const borrarFoto = (ref: string | null | undefined) => {
    if (ref) void repo.borrarImagen(ref).catch(() => undefined) // limpieza: si falla, queda huérfana
  }

  const guardar = async (datos: DatosProducto, foto: CambioFoto) => {
    const anterior = productoEnEdicion?.imagen ?? null
    let imagen = anterior
    let subida: string | null = null
    if (foto.tipo === 'nueva') {
      try {
        subida = await repo.guardarImagen(foto.blob)
      } catch (e) {
        mostrar(`No se pudo guardar la foto: ${e instanceof Error ? e.message : 'error desconocido'}`)
        return
      }
      imagen = subida
    } else if (foto.tipo === 'quitar') {
      imagen = null
    }

    const input = { ...datos, imagen }
    const ok = productoEnEdicion ? await actualizar(productoEnEdicion.id, input) : await crear(input)
    if (!ok) {
      borrarFoto(subida)
      return
    }
    if (anterior !== imagen) borrarFoto(anterior)
    setEdicion(null)
    avisarSiQuedaOculto(datos)
  }

  const borrar = async () => {
    if (!productoEnEdicion) return
    const { id, imagen } = productoEnEdicion
    setEdicion(null)
    if (await eliminar(id)) borrarFoto(imagen)
  }

  const compartir = async () => {
    const texto = textoCompartir(porComprar)
    if (typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ title: 'Lista de compras', text: texto })
      } catch (e) {
        if ((e as DOMException).name !== 'AbortError') mostrar('No se pudo compartir la lista')
      }
      return
    }
    try {
      await navigator.clipboard.writeText(texto)
      mostrar(`Lista copiada (${textoProductos(porComprar.length)}): pégala en WhatsApp`)
    } catch {
      mostrar('No se pudo copiar la lista')
    }
  }

  // Atajos de teclado (PC): / buscar, N nuevo, 1-2-3 vistas. Nunca mientras se escribe o hay un diálogo.
  const atajos = useRef({ nuevo, cambiarVista })
  atajos.current = { nuevo, cambiarVista }
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.repeat) return
      if (document.querySelector('dialog[open]')) return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        refBusqueda.current?.focus()
        return
      }
      if (e.ctrlKey || e.metaKey || escribiendo()) return
      if (e.key === '/') {
        e.preventDefault()
        refBusqueda.current?.focus()
      } else if (e.key.toLowerCase() === 'n') {
        e.preventDefault()
        atajos.current.nuevo()
      } else if (['1', '2', '3'].includes(e.key)) {
        atajos.current.cambiarVista(VISTAS[Number(e.key) - 1].vista)
      }
    }
    window.addEventListener('keydown', alTeclear)
    return () => window.removeEventListener('keydown', alTeclear)
  }, [])

  const selector = (variante: 'bloque' | 'etiqueta') =>
    ws && (
      <SelectorWorkspace
        nombre={ws.activo.nombre}
        pendientes={ws.invitaciones.length}
        variante={variante}
        onAbrir={() => setPanelWorkspace('menu')}
        // Barra lateral (escritorio): lista desplegable bajo el botón. Sobre el título (móvil): hoja inferior.
        desplegable={
          variante === 'bloque'
            ? {
                workspaces: ws.workspaces,
                activoId: ws.activo.id,
                onActivar: ws.onActivar,
                onAdministrar: () => setPanelWorkspace('hoja'),
                onNuevo: () => setPanelWorkspace('nuevo'),
              }
            : undefined
        }
      />
    )

  let contenido: ReactNode
  if (cargando) {
    contenido = <Vacio icono={<LoaderCircle className="animate-spin" />} titulo="Cargando la despensa…" />
  } else if (errorCarga) {
    contenido = (
      <Vacio icono={<CircleAlert />} titulo="No se pudo cargar la lista" detalle={errorCarga}>
        <button type="button" className="btn-primario" onClick={() => void recargar()}>
          Reintentar
        </button>
      </Vacio>
    )
  } else if (grupos.length === 0) {
    contenido = hayFiltros ? (
      <Vacio icono={<SearchX />} titulo="Nada con esos filtros" detalle="Prueba con otra palabra o quita los filtros.">
        <button type="button" className="btn-secundario" onClick={limpiarFiltros}>
          Limpiar filtros
        </button>
      </Vacio>
    ) : vista === 'por-comprar' ? (
      <Vacio icono={<PartyPopper />} titulo="¡Nada por comprar!" detalle="La despensa está al día." />
    ) : vista === 'en-casa' ? (
      <Vacio icono={<House />} titulo="Aún no hay nada en casa" detalle="Marca los productos que ya tienes y aparecerán aquí." />
    ) : (
      <Vacio icono={<ShoppingBasket />} titulo="La despensa está vacía" detalle="Agrega tu primer producto.">
        <button type="button" className="btn-primario" onClick={nuevo}>
          Agregar producto
        </button>
      </Vacio>
    )
  } else {
    contenido = (
      <ListaProductos
        grupos={grupos}
        disposicion={disposicion}
        mostrarSubtotal={vista === 'por-comprar'}
        onAlternar={alternar}
        onEditar={editar}
      />
    )
  }

  return (
    <div className="min-h-dvh pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] lg:grid lg:grid-cols-[17.5rem_minmax(0,1fr)]">
      <BarraLateral
        vista={vista}
        categoria={categoria}
        etiqueta={etiqueta}
        contadorVista={contadorVista}
        contadorCategoria={contadorCategoria}
        contadorEtiqueta={contadorEtiqueta}
        modo={repo.modo}
        email={email}
        onVista={cambiarVista}
        onCategoria={setCategoria}
        onEtiqueta={setEtiqueta}
        onAjustes={() => setAjustesAbiertos(true)}
        selector={selector('bloque')}
      />

      <div className="min-w-0">
        <Encabezado
          titulo={nombreVista}
          resumen={resumen}
          busqueda={busqueda}
          categoria={categoria}
          etiqueta={etiqueta}
          contadorCategoria={contadorCategoria}
          contadorEtiqueta={contadorEtiqueta}
          disposicion={disposicion}
          puedeCompartir={vista === 'por-comprar' && porComprar.length > 0}
          refBusqueda={refBusqueda}
          onBusqueda={setBusqueda}
          onCategoria={setCategoria}
          onEtiqueta={setEtiqueta}
          onDisposicion={setDisposicion}
          onCompartir={() => void compartir()}
          onAgregar={nuevo}
          onAjustes={() => setAjustesAbiertos(true)}
        />

        <main className="mx-auto max-w-[110rem] px-4 pt-4 pb-[calc(10.5rem+env(safe-area-inset-bottom))] md:px-6 lg:px-10 lg:pt-6 lg:pb-16">
          <div className="mb-4 lg:hidden">
            {/* El workspace va con el título y no en lo pegajoso: se cambia poco y así el encabezado queda bajo. */}
            {ws && <div className="mb-1 flex">{selector('etiqueta')}</div>}
            <h1 className="text-[1.75rem] leading-tight font-semibold tracking-tight">{nombreVista}</h1>
            <p className="mt-0.5 text-sm text-tinta-3 tabular-nums">{cargando ? ' ' : resumen}</p>
          </div>
          {ws && <AvisoInvitaciones invitaciones={ws.invitaciones} onAceptar={ws.onAceptar} onRechazar={ws.onRechazar} />}
          {!cargando && (
            <FiltrosActivos
              categoria={categoria}
              etiqueta={etiqueta}
              busqueda={busqueda}
              onCategoria={setCategoria}
              onEtiqueta={setEtiqueta}
              onBusqueda={setBusqueda}
              onLimpiar={limpiarFiltros}
            />
          )}
          {contenido}
        </main>
      </div>

      <NavInferior
        vista={vista}
        contadorVista={contadorVista}
        total={totalPorComprar}
        cantidad={porComprar.length}
        mostrarResumen={vista === 'por-comprar' && !cargando && porComprar.length > 0}
        onVista={cambiarVista}
        onCompartir={() => void compartir()}
        onAgregar={nuevo}
      />

      <Toast toast={toast} onCerrar={cerrar} />

      {edicion && (
        <HojaProducto
          // La clave reinicia el formulario al cambiar de producto.
          key={edicion.tipo === 'editar' ? edicion.id : 'nuevo'}
          producto={productoEnEdicion}
          // Un producto nuevo hereda los filtros activos, para que aparezca donde se está mirando.
          inicial={{ categoria: categoria ?? 'Despensa', estado: vista === 'en-casa' ? 'hay' : 'falta', etiquetas: etiqueta ? [etiqueta] : [] }}
          onGuardar={guardar}
          onEliminar={() => void borrar()}
          onCerrar={cerrarEdicion}
          avisar={mostrar}
        />
      )}

      {ajustesAbiertos && (
        <Ajustes
          modo={repo.modo}
          email={email}
          productos={productos}
          tema={tema}
          onTema={setTema}
          onReemplazar={reemplazar}
          onSalir={onSalir}
          onCerrar={cerrarAjustes}
          avisar={mostrar}
          onGuia={() => {
            setAjustesAbiertos(false)
            setGuiaPedida(true)
          }}
          workspace={
            ws && {
              nombre: ws.activo.nombre,
              rol: ws.activo.rol,
              onAdministrar: () => {
                setAjustesAbiertos(false)
                setPanelWorkspace('hoja')
              },
            }
          }
        />
      )}

      {guiaAbierta && <GuiaPrimerosPasos conWorkspace={ws !== undefined} onCerrar={cerrarGuia} />}

      {ws && panelWorkspace === 'menu' && (
        <MenuWorkspace
          workspaces={ws.workspaces}
          activoId={ws.activo.id}
          pendientes={ws.invitaciones.length}
          onActivar={(id) => {
            setPanelWorkspace(null)
            ws.onActivar(id)
          }}
          onAdministrar={() => setPanelWorkspace('hoja')}
          onNuevo={() => setPanelWorkspace('nuevo')}
          onCerrar={cerrarPanelWorkspace}
        />
      )}

      {ws && panelWorkspace === 'nuevo' && <DialogoNuevoWorkspace onCrear={ws.onCrear} onCerrar={cerrarPanelWorkspace} />}

      {ws && panelWorkspace === 'hoja' && (
        <HojaWorkspace
          workspace={ws.activo}
          userId={ws.userId}
          repo={ws.repo}
          onRenombrar={ws.onRenombrar}
          onEliminar={ws.onEliminar}
          onSalir={ws.onSalir}
          onCerrar={cerrarPanelWorkspace}
          avisar={mostrar}
        />
      )}
    </div>
  )
}

function Vacio({ icono, titulo, detalle, children }: { icono: ReactNode; titulo: string; detalle?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-8 pt-16 text-center lg:pt-24">
      <div className="grid size-16 place-items-center rounded-3xl bg-acento-suave text-acento-tinta [&_svg]:size-7" aria-hidden="true">
        {icono}
      </div>
      <h2 className="mt-5 text-lg font-semibold tracking-tight">{titulo}</h2>
      {detalle && <p className="mt-1 max-w-xs text-tinta-2">{detalle}</p>}
      {children && <div className="mt-5">{children}</div>}
    </div>
  )
}
