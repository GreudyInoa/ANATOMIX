import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { TipoPreguntaFuncional } from '../../../lib/api'
import { IconoModalidad } from './IconosModalidad'
import { esModalidadFuncional, MODALIDADES_PREGUNTA } from './motorPreguntas'

function ModalSelectorPreguntaContenido({
  onCancelar,
  onContinuar,
}: {
  onCancelar: () => void
  onContinuar: (tipo: TipoPreguntaFuncional) => void
}) {
  const dialogoRef = useRef<HTMLDialogElement>(null)
  const [seleccion, setSeleccion] = useState<TipoPreguntaFuncional>('ALTERNATIVAS')

  useEffect(() => {
    const dialogo = dialogoRef.current
    if (dialogo && !dialogo.open) dialogo.showModal()
    return () => {
      if (dialogo?.open) dialogo.close()
    }
  }, [])

  return createPortal(<dialog
    ref={dialogoRef}
    className="cursosDialogo motorSelectorModal"
    aria-labelledby="motorSelectorTitulo"
    onCancel={e => { e.preventDefault(); onCancelar() }}
  >
    <div className="motorModalCabeza">
      <div className="motorModalCabezaIzq">
        <span className="motorModalIconoBadge violeta" aria-hidden="true">
          <IconoModalidad modalidad="ALTERNATIVAS" size={19} />
        </span>
        <div>
          <h2 id="motorSelectorTitulo">Agregar pregunta</h2>
          <p>Selecciona el tipo de ejercicio que quieres crear.</p>
        </div>
      </div>
      <button
        type="button"
        className="materialesModalCerrar"
        onClick={onCancelar}
        aria-label="Cerrar selector de pregunta"
      >×</button>
    </div>

    <div className="motorSelectorGrid" role="group" aria-label="Tipos de pregunta disponibles">
      {MODALIDADES_PREGUNTA.map(mod => {
        const id = mod.id
        const tipoFuncional: TipoPreguntaFuncional | null =
          mod.habilitada && esModalidadFuncional(id) ? id : null
        const funcional = tipoFuncional !== null
        const activa = tipoFuncional !== null && seleccion === tipoFuncional
        return <button
          key={mod.id}
          type="button"
          className={`motorSelectorCard${activa ? ' activa' : ''}${!funcional ? ' proximamente' : ''}`}
          disabled={!funcional}
          aria-disabled={!funcional || undefined}
          aria-pressed={funcional ? activa : undefined}
          onClick={() => {
            if (tipoFuncional !== null) {
              setSeleccion(tipoFuncional)
            }
          }}
        >
          {activa && <span className="motorSelectorCheck" aria-hidden="true">✓</span>}
          {!funcional && <span className="motorSelectorProxBadge">Próximamente</span>}
          <span className={`motorSelectorCardIcono ${mod.tono}${!funcional ? ' apagado' : ''}`} aria-hidden="true">
            <IconoModalidad modalidad={mod.id} size={24} />
          </span>
          <strong className="motorSelectorCardTitulo">{mod.nombre}</strong>
          <span className="motorSelectorCardDesc">{mod.descripcion}</span>
        </button>
      })}
    </div>

    <div className="motorModalPie">
      <div className="motorModalPieDerecha">
        <button
          type="button"
          className="docenteBoton secundario motorBtnSecundario"
          onClick={onCancelar}
        >
          Cancelar
        </button>
        <button
          type="button"
          className="docenteBoton cursosFormBotonPrimario motorBtnPrimario"
          onClick={() => onContinuar(seleccion)}
        >
          Continuar →
        </button>
      </div>
    </div>
  </dialog>, document.body)
}

/**
 * Modal selector de modalidad de pregunta (4×2), compartido entre Prácticas y Examen final.
 * Fiel a la referencia visual de ANATOMIX: solo ALTERNATIVAS y VERDADERO_FALSO son seleccionables
 * en el alcance EVA2; las otras seis modalidades se muestran deshabilitadas con «Próximamente».
 */
export function ModalSelectorPregunta({
  abierto,
  onCancelar,
  onContinuar,
}: {
  abierto: boolean
  onCancelar: () => void
  onContinuar: (tipo: TipoPreguntaFuncional) => void
}) {
  if (!abierto) return null
  return <ModalSelectorPreguntaContenido onCancelar={onCancelar} onContinuar={onContinuar} />
}
