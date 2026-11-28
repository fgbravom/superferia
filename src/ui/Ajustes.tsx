import { useRef, useState, type ReactNode } from 'react'
import { Cloud, Download, HardDrive, LifeBuoy, LogOut, Monitor, Moon, RotateCcw, Sun, Upload, Users } from 'lucide-react'
import type { ModoDatos } from '../data/repositorio'
import { SEMILLA } from '../data/semilla'
import { parsearImportacion } from '../domain/importar'
import type { RolWorkspace } from '../domain/workspaces'
import type { Producto, ProductoInput } from '../domain/tipos'
import { Confirmar, Dialogo } from './Dialogo'
import type { Tema } from './preferencias'

interface Props {
  modo: ModoDatos
  email?: string
  productos: Producto[]
  tema: Tema
  onTema: (t: Tema) => void
  onReemplazar: (productos: ProductoInput[]) => Promise<boolean>
  onSalir?: () => void
  onCerrar: () => void
  avisar: (mensaje: string) => void
  /** Vuelve a abrir la guía de primeros pasos. */
  onGuia: () => void
  /** Workspace activo (solo con cuenta): importar y restaurar afectan solo a este. */
  workspace?: { nombre: string; rol: RolWorkspace; onAdministrar: () => void }
}

type Pendiente = { tipo: 'importar'; productos: ProductoInput[] } | { tipo: 'semilla' }

const TEMAS: { valor: Tema; nombre: string; icono: typeof Sun }[] = [
  { valor: 'sistema', nombre: 'Sistema', icono: Monitor },
  { valor: 'claro', nombre: 'Claro', icono: Sun },
  { valor: 'oscuro', nombre: 'Oscuro', icono: Moon },
]

export function Ajustes({ modo, email, productos, tema, onTema, onReemplazar, onSalir, onCerrar, avisar, onGuia, workspace }: Props) {
  const archivo = useRef<HTMLInputElement>(null)
  const [pendiente, setPendiente] = useState<Pendiente | null>(null)
  const conFoto = productos.filter((p) => p.imagen !== null).length
  const delWorkspace = workspace ? ` de «${workspace.nombre}»` : ''
  // Importar reemplaza toda la lista del workspace: solo su dueño. En modo local no hay workspace y siempre se puede.
  const puedeImportar = !workspace || workspace.rol === 'dueno'
  const solo = workspace ? ' Tus otros workspaces no cambian.' : ''

  const exportar = () => {
    const blob = new Blob([JSON.stringify(productos, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `superferia-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    avisar('Copia exportada')
  }

  const alElegirArchivo = async (archivoElegido: File | undefined) => {
    if (archivoElegido === undefined) return
    try {
      const datos: unknown = JSON.parse(await archivoElegido.text())
      setPendiente({ tipo: 'importar', productos: parsearImportacion(datos) })
    } catch (e) {
      avisar(e instanceof SyntaxError ? 'El archivo no es un JSON válido.' : (e as Error).message)
    }
  }

  const confirmar = async () => {
    if (!pendiente) return
    const nuevos = pendiente.tipo === 'importar' ? pendiente.productos : SEMILLA
    setPendiente(null)
    if (await onReemplazar(nuevos)) {
      avisar(pendiente.tipo === 'importar' ? `Importados ${nuevos.length} productos` : 'Semilla restaurada')
      onCerrar()
    }
  }

  return (
    <Dialogo titulo="Ajustes" onCerrar={onCerrar}>
      <div className="flex flex-col gap-7">
        <Seccion titulo="Apariencia">
          <div role="radiogroup" aria-label="Tema" className="grid grid-cols-3 gap-1 rounded-2xl bg-superficie-2 p-1">
            {TEMAS.map(({ valor, nombre, icono: Icono }) => (
              <button
                key={valor}
                type="button"
                role="radio"
                aria-checked={tema === valor}
                onClick={() => onTema(valor)}
                className="flex h-11 items-center justify-center gap-2 rounded-xl text-sm font-medium text-tinta-2 transition hover:text-tinta aria-checked:bg-superficie aria-checked:text-tinta aria-checked:shadow-sm"
              >
                <Icono size={16} aria-hidden="true" /> {nombre}
              </button>
            ))}
          </div>
        </Seccion>

        {workspace && (
          <Seccion titulo="Workspace">
            <div className="overflow-hidden rounded-2xl border border-linea">
              <Fila icono={<Users size={18} />} onClick={workspace.onAdministrar} detalle="Miembros, invitaciones y nombre">
                Administrar «{workspace.nombre}»
              </Fila>
            </div>
          </Seccion>
        )}

        <Seccion titulo="Datos">
          <div className="flex items-start gap-3 rounded-2xl bg-superficie-2 p-4">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-superficie text-tinta-2">
              {modo === 'local' ? <HardDrive size={19} /> : <Cloud size={19} />}
            </span>
            <div className="text-sm">
              <p className="font-semibold">{modo === 'local' ? 'Guardado en este dispositivo' : 'Sincronizado con Supabase'}</p>
              <p className="mt-1 leading-relaxed text-tinta-2">
                {modo === 'local'
                  ? 'Los productos y sus fotos viven solo en este navegador. Exporta una copia de vez en cuando.'
                  : `Los cambios llegan al instante a todos los dispositivos${workspace ? ` que usan «${workspace.nombre}»` : ' de la casa'}${email ? ` · ${email}` : ''}.`}
              </p>
            </div>
          </div>

          <div className="mt-3 flex flex-col overflow-hidden rounded-2xl border border-linea">
            <Fila icono={<Download size={18} />} onClick={exportar} detalle={`${productos.length} productos${delWorkspace} en JSON`}>
              Exportar copia
            </Fila>
            {puedeImportar && (
              <Fila icono={<Upload size={18} />} onClick={() => archivo.current?.click()} detalle={workspace ? `Reemplaza solo la lista de «${workspace.nombre}»` : 'Reemplaza la lista actual'}>
                Importar copia
              </Fila>
            )}
            {modo === 'local' && (
              <Fila icono={<RotateCcw size={18} />} onClick={() => setPendiente({ tipo: 'semilla' })} detalle="Los 119 productos de Notion">
                Restaurar la lista original
              </Fila>
            )}
          </div>
          {modo === 'local' && conFoto > 0 && (
            <p className="mt-2 px-1 text-[0.8125rem] leading-relaxed text-tinta-3">
              La copia no incluye las {conFoto} fotos guardadas en este navegador.
            </p>
          )}
          <input
            ref={archivo}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              void alElegirArchivo(e.target.files?.[0])
              e.target.value = '' // permite volver a elegir el mismo archivo
            }}
          />
        </Seccion>

        <Seccion titulo="Ayuda">
          <div className="overflow-hidden rounded-2xl border border-linea">
            <Fila icono={<LifeBuoy size={18} />} onClick={onGuia} detalle="Cómo marcar, filtrar y compartir la lista">
              Ver primeros pasos
            </Fila>
          </div>
        </Seccion>

        {modo === 'supabase' && onSalir && (
          <Seccion titulo="Cuenta">
            <div className="overflow-hidden rounded-2xl border border-linea">
              <Fila icono={<LogOut size={18} />} onClick={onSalir} detalle={email}>
                Cerrar sesión
              </Fila>
            </div>
          </Seccion>
        )}

        <Seccion titulo="Atajos de teclado" className="pointer-coarse:hidden">
          <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2.5 text-sm text-tinta-2">
            <dt><span className="kbd">/</span></dt>
            <dd>Buscar</dd>
            <dt><span className="kbd">N</span></dt>
            <dd>Agregar producto</dd>
            <dt><span className="kbd">1</span> <span className="kbd">2</span> <span className="kbd">3</span></dt>
            <dd>Por comprar · En casa · Todos</dd>
            <dt><span className="kbd">Ctrl</span> <span className="kbd">V</span></dt>
            <dd>Pegar una foto en la hoja del producto</dd>
            <dt><span className="kbd">Esc</span></dt>
            <dd>Cerrar o borrar la búsqueda</dd>
          </dl>
        </Seccion>
      </div>

      {pendiente && (
        <Confirmar
          titulo={pendiente.tipo === 'importar' ? '¿Importar y reemplazar todo?' : '¿Restaurar la lista original?'}
          mensaje={
            pendiente.tipo === 'importar'
              ? `Se reemplazarán los ${productos.length} productos actuales${delWorkspace} por los ${pendiente.productos.length} del archivo.${solo}`
              : `Se reemplazarán los ${productos.length} productos actuales${delWorkspace} por los ${SEMILLA.length} originales de Notion.${solo}`
          }
          confirmarTexto={pendiente.tipo === 'importar' ? 'Importar' : 'Restaurar'}
          peligro
          onConfirmar={() => void confirmar()}
          onCancelar={() => setPendiente(null)}
        />
      )}
    </Dialogo>
  )
}

function Seccion({ titulo, children, className = '' }: { titulo: string; children: ReactNode; className?: string }) {
  return (
    <section className={className}>
      <h3 className="mb-2.5 px-1 text-xs font-semibold tracking-wide text-tinta-3 uppercase">{titulo}</h3>
      {children}
    </section>
  )
}

function Fila({
  icono,
  detalle,
  onClick,
  children,
}: {
  icono: ReactNode
  detalle?: string
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-14 items-center gap-3 border-b border-linea bg-superficie px-4 py-2.5 text-left transition last:border-b-0 hover:bg-superficie-2"
    >
      <span className="text-tinta-2">{icono}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[0.9375rem] font-medium">{children}</span>
        {detalle && <span className="block truncate text-[0.8125rem] text-tinta-3">{detalle}</span>}
      </span>
    </button>
  )
}
