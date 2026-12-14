import { useEffect, useRef, useState } from 'react'

export type EstadoPreguntaSelector =
  | 'respondida'
  | 'pendiente'
  | 'comprobada'
  | 'ok'
  | 'parcial'
  | 'err'
  | 'omitida'

const ETIQUETA_ESTADO: Record<EstadoPreguntaSelector | 'actual', string> = {
  actual: 'actual',
  comprobada: 'comprobada',
  respondida: 'respondida',
  pendiente: 'sin responder',
  ok: 'correcta',
  parcial: 'parcialmente correcta',
  err: 'incorrecta',
  omitida: 'omitida',
}

export function SelectorPreguntaCompacto({
  total,
  indiceActual,
  respondidasPorIndice,
  estadosPorIndice,
  modo = 'evaluacion',
  deshabilitado = false,
  onSeleccionar,
}: {
  total: number
  indiceActual: number
  respondidasPorIndice?: boolean[]
  estadosPorIndice?: EstadoPreguntaSelector[]
  modo?: 'evaluacion' | 'practica' | 'resultado'
  deshabilitado?: boolean
  onSeleccionar: (indice: number) => void
}) {
  const [abierto, setAbierto] = useState(false)
  const contRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!abierto) return
    const alClick = (e: MouseEvent) => {
      if (contRef.current && !contRef.current.contains(e.target as Node)) setAbierto(false)
    }
    const alKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAbierto(false)
    }
    document.addEventListener('mousedown', alClick)
    document.addEventListener('keydown', alKey)
    return () => {
      document.removeEventListener('mousedown', alClick)
      document.removeEventListener('keydown', alKey)
    }
  }, [abierto])

  function resolverEstado(i: number): EstadoPreguntaSelector {
    if (estadosPorIndice && estadosPorIndice[i]) return estadosPorIndice[i]
    return respondidasPorIndice?.[i] ? 'respondida' : 'pendiente'
  }

  return (
    <div className="evalSelWrap" ref={contRef}>
      <button
        type="button"
        className="evalSelBtn"
        disabled={deshabilitado}
        aria-expanded={abierto}
        aria-haspopup="dialog"
        onClick={() => setAbierto(actual => !actual)}
      >
        <span>Pregunta {indiceActual + 1} de {total}</span>
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {abierto && (
        <div className="evalSelPopover" role="dialog" aria-label="Ir a una pregunta">
          <div className="evalSelGrid">
            {Array.from({ length: total }, (_, i) => {
              const esActual = i === indiceActual
              const base = resolverEstado(i)
              const clase = esActual ? `actual ${base}` : base
              const desc = esActual ? `actual, ${ETIQUETA_ESTADO[base]}` : ETIQUETA_ESTADO[base]
              return (
                <button
                  key={i}
                  type="button"
                  className={`evalSelNum ${clase}`}
                  aria-current={esActual ? 'step' : undefined}
                  aria-label={`Pregunta ${i + 1} (${desc})`}
                  onClick={() => {
                    setAbierto(false)
                    onSeleccionar(i)
                  }}
                >
                  {i + 1}
                </button>
              )
            })}
          </div>
          <div className="evalSelLeyenda" aria-hidden="true">
            {modo === 'resultado' ? (
              <>
                <span><i className="dot ok" />Correcta</span>
                <span><i className="dot parcial" />Parcial</span>
                <span><i className="dot err" />Incorrecta</span>
                <span><i className="dot omitida" />Omitida</span>
              </>
            ) : modo === 'practica' ? (
              <>
                <span><i className="dot actual" />Actual</span>
                <span><i className="dot comprobada" />Comprobada</span>
                <span><i className="dot respondida" />Respondida</span>
                <span><i className="dot pendiente" />Sin responder</span>
              </>
            ) : (
              <>
                <span><i className="dot actual" />Actual</span>
                <span><i className="dot respondida" />Respondida</span>
                <span><i className="dot pendiente" />Pendiente</span>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
