import type { TipoPreguntaFuncional } from '../../../lib/api'
import { etiquetaModalidadCorta, formatearPuntos } from './motorPreguntas'

export type OpcionInteractiva = {
  clave: string
  texto: string
  correcta?: boolean | null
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
  opciones: OpcionInteractiva[]
  seleccionadas: string[]
  onCambiarSeleccion: (nuevas: string[]) => void
  deshabilitado?: boolean
  resultado?: { correcta: boolean } | null
  explicacion?: string | null
}) {
  const esMultiple = tipo === 'ALTERNATIVAS' && seleccionMultiple

  function elegir(clave: string) {
    if (deshabilitado) return
    if (esMultiple) {
      const yaEsta = seleccionadas.includes(clave)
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
      {esMultiple && <small className="motorRespIndicacion">Selecciona todas las respuestas correctas.</small>}
    </div>

    <div className={`motorRespOpciones${tipo === 'VERDADERO_FALSO' ? ' vf' : ''}`}>
      {opciones.map(op => {
        const marcada = seleccionadas.includes(op.clave)
        const mostrarEstado = Boolean(resultado)
        const esCorrecta = Boolean(op.correcta)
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
            disabled={deshabilitado}
            onChange={() => elegir(op.clave)}
          />
          <span className="motorRespTexto">{op.texto.trim() || 'Opción sin texto'}</span>
          {mostrarEstado && esCorrecta && <span className="motorRespMarca ok" aria-label="Respuesta correcta">✓</span>}
          {mostrarEstado && !esCorrecta && marcada && <span className="motorRespMarca err" aria-label="Respuesta incorrecta">×</span>}
        </label>
      })}
    </div>

    {resultado && (
      <div className={`motorRespFeedback${resultado.correcta ? ' ok' : ' err'}`} role="status">
        <strong>{resultado.correcta ? 'Respuesta correcta.' : 'Respuesta incorrecta.'}</strong>
        {explicacion?.trim() && <p>{explicacion.trim()}</p>}
      </div>
    )}
  </fieldset>
}
