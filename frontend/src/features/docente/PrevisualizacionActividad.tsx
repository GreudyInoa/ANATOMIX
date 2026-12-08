import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Actividad, TipoPreguntaFuncional } from '../../lib/api'
import { RespuestaPreguntaInteractiva } from './preguntas/RespuestaPreguntaInteractiva'
import { evaluarVistaPreviaLocal, formatearPuntos, type ResultadoVistaPreviaLocal } from './preguntas/motorPreguntas'

export function PrevisualizacionActividad({ actividad, onCerrar }: { actividad: Actividad; onCerrar: () => void }) {
  const dialogoRef = useRef<HTMLDialogElement>(null)
  const [indice, setIndice] = useState(0)
  const [selecciones, setSelecciones] = useState<Record<string, string[]>>({})
  const [resultados, setResultados] = useState<Record<string, ResultadoVistaPreviaLocal>>({})

  useEffect(() => {
    const dialogo = dialogoRef.current
    if (dialogo && !dialogo.open) dialogo.showModal()
    return () => {
      if (dialogo?.open) dialogo.close()
    }
  }, [])

  const preguntas = actividad.preguntas
  const total = preguntas.length
  const actual = preguntas[Math.min(indice, Math.max(total - 1, 0))]
  const puntajeMaximo = useMemo(() => preguntas.reduce((acc, p) => acc + Number(p.puntos), 0), [preguntas])
  const puntajeObtenido = useMemo(
    () => Object.values(resultados).reduce((acc, r) => acc + r.puntosObtenidos, 0),
    [resultados],
  )

  const opciones = actual
    ? actual.opciones.map(o => ({ clave: o.id, texto: o.texto, correcta: Boolean(o.correcta) }))
    : []
  const elegidas = actual ? selecciones[actual.id] ?? [] : []
  const resultado = actual ? resultados[actual.id] ?? null : null
  const tipoPregunta: TipoPreguntaFuncional = actual?.tipo === 'VERDADERO_FALSO' ? 'VERDADERO_FALSO' : 'ALTERNATIVAS'

  function cambiarSeleccion(nuevas: string[]) {
    if (!actual) return
    setSelecciones(prev => ({ ...prev, [actual.id]: nuevas }))
    setResultados(prev => {
      if (!prev[actual.id]) return prev
      const copia = { ...prev }
      delete copia[actual.id]
      return copia
    })
  }

  function comprobar() {
    if (!actual || elegidas.length === 0) return
    setResultados(prev => ({
      ...prev,
      [actual.id]: evaluarVistaPreviaLocal(opciones, elegidas, Number(actual.puntos), Boolean(actual.seleccionMultiple)),
    }))
  }

  function reiniciar() {
    setIndice(0)
    setSelecciones({})
    setResultados({})
  }

  const descripcion = actividad.descripcion?.trim()

  return createPortal(<dialog
    ref={dialogoRef}
    className="cursosDialogo materialesModal practicasModalPreview editorCurso079 bibPrevModal"
    aria-labelledby="modalPreviewActividadTitulo"
    onCancel={e => { e.preventDefault(); onCerrar() }}
  >
    <div className="materialesModalCabeza">
      <div className="bibPrevTitulo">
        <h2 id="modalPreviewActividadTitulo">{actividad.titulo}</h2>
        <span className="bibPrevChip">Vista previa</span>
      </div>
      <button type="button" className="materialesModalCerrar" onClick={onCerrar} aria-label="Cerrar previsualización">×</button>
    </div>

    {total === 0 ? (
      <div className="bibPrevVacio" role="status">
        <p>Esta actividad aún no tiene preguntas configuradas.</p>
      </div>
    ) : <>
      <div className="bibPrevProgreso">
        <div className="bibPrevProgresoTextos">
          <strong>Pregunta {indice + 1} de {total}</strong>
          <span>Puntaje: {formatearPuntos(Math.round(puntajeObtenido * 100) / 100)} de {formatearPuntos(puntajeMaximo)}</span>
        </div>
        <div className="bibPrevBarra" aria-hidden="true">
          <span style={{ width: `${((indice + 1) / total) * 100}%` }} />
        </div>
      </div>

      {descripcion && <details className="bibPrevInstrucciones">
        <summary>Instrucciones</summary>
        <p>{descripcion}</p>
      </details>}

      <div className="bibPrevCuerpo">
        <RespuestaPreguntaInteractiva
          key={actual.id}
          idGrupo={`bib-act-prev-${actual.id}`}
          indice={indice}
          tipo={tipoPregunta}
          enunciado={actual.enunciado}
          puntos={Number(actual.puntos)}
          seleccionMultiple={Boolean(actual.seleccionMultiple)}
          opciones={opciones}
          seleccionadas={elegidas}
          onCambiarSeleccion={cambiarSeleccion}
          resultado={resultado}
          explicacion={actual.explicacion}
        />
        <div className="bibPrevComprobar">
          <button
            type="button"
            className="docenteBoton cursosFormBotonPrimario"
            disabled={elegidas.length === 0 || Boolean(resultado)}
            onClick={comprobar}
          >
            {resultado ? 'Respuesta comprobada' : 'Comprobar respuesta'}
          </button>
        </div>
      </div>
    </>}

    <div className="bibPrevPie">
      <button type="button" className="docenteBoton secundario" onClick={reiniciar} disabled={total === 0}>
        Reiniciar prueba
      </button>
      <div className="bibPrevNavegacion">
        <button
          type="button"
          className="docenteBoton secundario"
          disabled={indice === 0}
          onClick={() => setIndice(i => Math.max(0, i - 1))}
        >
          Anterior
        </button>
        <button
          type="button"
          className="docenteBoton secundario"
          disabled={indice >= total - 1}
          onClick={() => setIndice(i => Math.min(total - 1, i + 1))}
        >
          Siguiente
        </button>
      </div>
    </div>
  </dialog>, document.body)
}
