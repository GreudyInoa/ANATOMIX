import type { TipoPreguntaFuncional } from '../../../lib/api'
import { etiquetaModalidadCorta, formatearPuntos } from './motorPreguntas'

export type OpcionInteractiva = {
  clave: string
  texto: string
  correcta?: boolean | null
}

function formatearNumero(valor: number): string {
  return Number(valor).toLocaleString('es-CL', { maximumFractionDigits: 2 })
}

/**
 * Componente de respuesta reutilizable compartido entre vista previa docente y experiencia estudiantil.
 * Soporta ALTERNATIVAS (selección única o múltiple) y VERDADERO_FALSO.
 * Nunca crea intentos ni calificaciones por sí mismo.
 */
export function RespuestaPreguntaInteractiva({
  idGrupo,
  indice,
  tipo,
  enunciado,
  puntos,
  seleccionMultiple,
  cantidadRespuestasCorrectas,
  opciones,
  seleccionadas,
  onCambiarSeleccion,
  deshabilitado = false,
  resultado,
  explicacion,
}: {
  idGrupo: string
  indice?: number
  tipo: TipoPreguntaFuncional
  enunciado: string
  puntos: number
  seleccionMultiple: boolean
  cantidadRespuestasCorrectas?: number
  opciones: OpcionInteractiva[]
  seleccionadas: string[]
  onCambiarSeleccion: (nuevas: string[]) => void
  deshabilitado?: boolean
  resultado?: { correcta: boolean } | null
  explicacion?: string | null
}) {
  const esMultiple = tipo === 'ALTERNATIVAS' && seleccionMultiple
  const cantidadRequerida = Math.max(
    1,
    cantidadRespuestasCorrectas ?? (opciones.some(opcion => opcion.correcta != null)
      ? opciones.filter(opcion => opcion.correcta).length
      : esMultiple ? opciones.length : 1),
  )
  const aciertos = opciones.filter(opcion => opcion.correcta && seleccionadas.includes(opcion.clave)).length
  const puntajeObtenido = resultado?.correcta
    ? Math.round(puntos * 100) / 100
    : esMultiple && cantidadRequerida > 0
      ? Math.round(((puntos * aciertos) / cantidadRequerida) * 100) / 100
      : 0
  const esParcial = Boolean(resultado && !resultado.correcta && puntajeObtenido > 0)
  const limiteAlcanzado = esMultiple && seleccionadas.length >= cantidadRequerida
  const mostrarContadorMultiple = esMultiple && cantidadRequerida > 1
  const textoInstruccion = mostrarContadorMultiple
    ? `Selecciona ${cantidadRequerida} respuestas`
    : 'Selecciona una respuesta'

  function elegir(clave: string) {
    if (deshabilitado) return
    if (esMultiple) {
      const yaEsta = seleccionadas.includes(clave)
      if (!yaEsta && seleccionadas.length >= cantidadRequerida) return
      onCambiarSeleccion(yaEsta ? seleccionadas.filter(c => c !== clave) : [...seleccionadas, clave])
    } else {
      onCambiarSeleccion([clave])
    }
  }

  return <fieldset className="motorRespCard" disabled={deshabilitado}>
    <legend className="sr-only">{enunciado || 'Pregunta'}</legend>
    <div className="motorRespCabeza">
      <div className="motorRespTituloWrap">
        <span className="motorRespTipoChip">
          {etiquetaModalidadCorta(tipo, seleccionMultiple)}
        </span>
        <span className="motorRespPuntosChip">{formatearPuntos(puntos)}</span>
      </div>
      <p className="motorRespEnunciado">
        {indice != null ? `${indice + 1}. ` : ''}{enunciado.trim() || 'Escribe un enunciado para previsualizar esta pregunta.'}
      </p>
      <div className="motorRespIndicacionFila">
        <span className="motorRespIndicacion">{textoInstruccion}</span>
        {mostrarContadorMultiple && (
          <span className="motorRespContador" aria-live="polite">
            {seleccionadas.length}/{cantidadRequerida} seleccionadas
          </span>
        )}
      </div>
    </div>

    <div className={`motorRespOpciones${tipo === 'VERDADERO_FALSO' ? ' vf' : ''}`}>
      {opciones.map(op => {
        const marcada = seleccionadas.includes(op.clave)
        const mostrarEstado = Boolean(resultado)
        const esCorrecta = Boolean(op.correcta)
        const deshabilitarOpcion = deshabilitado || (limiteAlcanzado && !marcada)
        const claseEstado = mostrarEstado
          ? (esCorrecta ? ' correcta' : marcada ? ' incorrecta' : '')
          : ''
        return <label
          key={op.clave}
          className={`motorRespOpcion${marcada ? ' marcada' : ''}${claseEstado}`}
        >
          <input
            type={esMultiple ? 'checkbox' : 'radio'}
            name={esMultiple ? `${idGrupo}-${op.clave}` : idGrupo}
            checked={marcada}
            disabled={deshabilitarOpcion}
            onChange={() => elegir(op.clave)}
          />
          <span className="motorRespTexto">{op.texto.trim() || 'Opción sin texto'}</span>
          {mostrarEstado && esCorrecta && <span className="motorRespMarca ok" aria-label="Respuesta correcta">✓</span>}
          {mostrarEstado && !esCorrecta && marcada && <span className="motorRespMarca err" aria-label="Respuesta incorrecta">×</span>}
        </label>
      })}
    </div>

    {resultado && (
      <div className={`motorRespFeedback${resultado.correcta ? ' ok' : esParcial ? ' parcial' : ' err'}`} role="status">
        <strong className="motorRespFeedbackEstado">
          {resultado.correcta
            ? 'Respuesta correcta'
            : esParcial
              ? 'Respuesta parcialmente correcta'
              : 'Respuesta incorrecta'}
        </strong>
        <div className="motorRespMetricas">
          {mostrarContadorMultiple && (
            <span>Aciertos: <strong>{aciertos}/{cantidadRequerida}</strong></span>
          )}
          <span>Puntaje: <strong>{formatearNumero(puntajeObtenido)}/{formatearNumero(puntos)} pts</strong></span>
        </div>
        {explicacion?.trim() && <p className="motorRespExplicacion">{explicacion.trim()}</p>}
      </div>
    )}
  </fieldset>
}
