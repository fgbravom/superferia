import { useState, type ReactNode } from 'react'
import { ArrowLeft, Camera, HardDrive, Plus, Search, Share2, UserPlus, Users } from 'lucide-react'
import { Dialogo } from './Dialogo'
import { VISTAS } from './Navegacion'
import { ChipPoco, MarcaTenemos } from './piezas'

interface Props {
  /** Con cuenta: el último paso habla de compartir el workspace. Sin cuenta: de guardar una copia. */
  conWorkspace: boolean
  onCerrar: () => void
}

interface Paso {
  titulo: string
  texto: ReactNode
  dibujo: ReactNode
}

function pasos(conWorkspace: boolean): Paso[] {
  return [
    {
      titulo: 'Marca lo que hay en casa',
      texto: (
        <>
          Toca el círculo a la derecha de cada producto. Con visto, <b>hay en casa</b>; vacío, <b>falta</b> y pasa a la
          lista de compras.
        </>
      ),
      dibujo: (
        <div className="flex w-full max-w-60 flex-col gap-1.5">
          <FilaEjemplo nombre="Leche" activo={false} />
          <FilaEjemplo nombre="Arroz" activo />
        </div>
      ),
    },
    {
      titulo: 'Tres vistas',
      texto: (
        <>
          <b>Por comprar</b> junta lo que falta y lo que queda poco, ordenado por pasillo. <b>En casa</b> muestra lo que
          hay y <b>Todos</b>, la despensa entera.
        </>
      ),
      dibujo: (
        <div className="flex flex-col gap-1.5">
          {VISTAS.map(({ vista, nombre, icono: Icono }) => (
            <span key={vista} className="flex h-9 items-center gap-2.5 rounded-xl bg-superficie px-3 text-sm font-medium shadow-sm">
              <Icono size={16} aria-hidden="true" className="text-acento-tinta" /> {nombre}
            </span>
          ))}
        </div>
      ),
    },
    {
      titulo: 'Agrega y edita productos',
      texto: (
        <>
          Con <b>Agregar</b> sumas un producto nuevo. Toca el nombre de uno para cambiar cantidad, precio o foto, o para
          marcar que <b>queda poco</b>.
        </>
      ),
      dibujo: (
        <div className="flex items-center gap-3">
          <Burbuja><Plus size={22} strokeWidth={2.5} /></Burbuja>
          <Burbuja><Camera size={22} /></Burbuja>
          <ChipPoco />
        </div>
      ),
    },
    {
      titulo: 'Busca y filtra',
      texto: (
        <>
          El buscador no distingue tildes y también mira la categoría. Filtra por pasillo o por <b>Quincena</b>; los
          filtros se mantienen al cambiar de vista.
        </>
      ),
      dibujo: (
        <span className="flex h-11 w-full max-w-60 items-center gap-2.5 rounded-2xl bg-superficie px-3.5 text-sm text-tinta-3 shadow-sm">
          <Search size={17} aria-hidden="true" /> platano
        </span>
      ),
    },
    {
      titulo: 'Comparte la lista',
      texto: (
        <>
          Desde <b>Por comprar</b>, el botón <b>Compartir</b> envía la lista completa con el total estimado, lista para
          pegar en WhatsApp.
        </>
      ),
      dibujo: <Burbuja><Share2 size={22} /></Burbuja>,
    },
    conWorkspace
      ? {
          titulo: 'Compártela con tu casa',
          texto: (
            <>
              Cada workspace es una lista propia. Desde el nombre del workspace puedes invitar por correo a quienes viven
              contigo: los cambios les llegan al instante.
            </>
          ),
          dibujo: (
            <div className="flex items-center gap-3">
              <Burbuja><Users size={22} /></Burbuja>
              <Burbuja><UserPlus size={22} /></Burbuja>
            </div>
          ),
        }
      : {
          titulo: 'Guarda una copia',
          texto: (
            <>
              La lista vive solo en este navegador. De vez en cuando exporta una copia desde <b>Ajustes</b>.
            </>
          ),
          dibujo: <Burbuja><HardDrive size={22} /></Burbuja>,
        },
  ]
}

/** Recorrido de primeros pasos: aparece la primera vez y se puede volver a ver desde Ajustes. */
export function GuiaPrimerosPasos({ conWorkspace, onCerrar }: Props) {
  const lista = pasos(conWorkspace)
  const [i, setI] = useState(0)
  const paso = lista[i]
  const ultimo = i === lista.length - 1

  return (
    <Dialogo variante="alerta" titulo="Primeros pasos" onCerrar={onCerrar}>
      <div
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight' && !ultimo) setI(i + 1)
          else if (e.key === 'ArrowLeft' && i > 0) setI(i - 1)
        }}
      >
        <div className="-mt-2 mb-5 grid h-36 place-items-center rounded-2xl bg-superficie-2 px-4" aria-hidden="true">
          <div key={i} className="flex w-full animate-aparece justify-center">
            {paso.dibujo}
          </div>
        </div>

        <p className="text-xs font-semibold tracking-wide text-tinta-3 uppercase" aria-live="polite">
          Paso {i + 1} de {lista.length}
        </p>
        <h3 className="mt-1 text-lg font-semibold tracking-tight">{paso.titulo}</h3>
        <p className="mt-1.5 min-h-[4.5rem] text-[0.9375rem] leading-relaxed text-tinta-2 [&_b]:font-semibold [&_b]:text-tinta">
          {paso.texto}
        </p>

        <div className="mt-4 flex justify-center gap-1.5" aria-hidden="true">
          {lista.map((_, n) => (
            <span key={n} className={`h-1.5 rounded-full transition-all ${n === i ? 'w-5 bg-acento' : 'w-1.5 bg-linea-fuerte'}`} />
          ))}
        </div>

        <div className="mt-5 flex items-center gap-2">
          {i === 0 ? (
            <button type="button" className="btn-fantasma" onClick={onCerrar}>
              Saltar
            </button>
          ) : (
            <button type="button" className="btn-icono" onClick={() => setI(i - 1)} aria-label="Paso anterior">
              <ArrowLeft size={19} />
            </button>
          )}
          <button
            type="button"
            className="btn-primario flex-1"
            onClick={() => (ultimo ? onCerrar() : setI(i + 1))}
            data-autofocus
          >
            {ultimo ? 'Empezar' : 'Siguiente'}
          </button>
        </div>
      </div>
    </Dialogo>
  )
}

function FilaEjemplo({ nombre, activo }: { nombre: string; activo: boolean }) {
  return (
    <span className="flex h-11 items-center justify-between rounded-xl bg-superficie pr-2 pl-3.5 shadow-sm">
      <span className={`text-sm font-medium ${activo ? 'text-tinta-3' : ''}`}>{nombre}</span>
      <MarcaTenemos activo={activo} />
    </span>
  )
}

function Burbuja({ children }: { children: ReactNode }) {
  return <span className="grid size-12 place-items-center rounded-2xl bg-acento-suave text-acento-tinta">{children}</span>
}
