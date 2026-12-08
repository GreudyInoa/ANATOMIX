import { useEffect, useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import type { TipoPreguntaFuncional } from '../../../lib/api'
import { IconoModalidad } from './IconosModalidad'
import {
  crearPreguntaBorradorVacia,
  evaluarVistaPreviaLocal,
  generarClaveLocal,
  metaDeModalidad,
  validarPreguntaBorrador,
  type ErroresPreguntaForm,
  type OpcionBorrador,
  type PreguntaBorrador,
} from './motorPreguntas'
import { RespuestaPreguntaInteractiva } from './RespuestaPreguntaInteractiva'

function ModalEditorPreguntaContenido({
  tipo,
  inicial,
  guardando,
  errorExterno,
  onCancelar,
  onGuardar,
}: {
  tipo: TipoPreguntaFuncional
  inicial: PreguntaBorrador | null
  guardando: boolean
  errorExterno: string
  onCancelar: () => void
  onGuardar: (pregunta: PreguntaBorrador) => void | Promise<void>
}) {
  const dialogoRef = useRef<HTMLDialogElement>(null)
  const [baseInicial] = useState<PreguntaBorrador>(() => {
    const origen = inicial ?? crearPreguntaBorradorVacia(tipo)
    return {
      ...origen,
      opciones: origen.opciones.map(o => ({ ...o, clave: o.clave || generarClaveLocal('op') })),
    }
  })

  const tipoEfectivo: TipoPreguntaFuncional = baseInicial.tipo
  const meta = metaDeModalidad(tipoEfectivo)

  const [enunciado, setEnunciado] = useState(baseInicial.enunciado)
  const [puntosTexto, setPuntosTexto] = useState(String(baseInicial.puntos))
  const [seleccionMultiple, setSeleccionMultiple] = useState(
    baseInicial.tipo === 'ALTERNATIVAS' && baseInicial.seleccionMultiple,
  )
  const [opciones, setOpciones] = useState<OpcionBorrador[]>(baseInicial.opciones)
  const [explicacion, setExplicacion] = useState(baseInicial.explicacion)
  const [errores, setErrores] = useState<ErroresPreguntaForm>({ opcionesPorIndice: {} })
  const [modoPreview, setModoPreview] = useState(false)
  const [previewSeleccion, setPreviewSeleccion] = useState<string[]>([])
  const [previewResultado, setPreviewResultado] = useState<{ correcta: boolean } | null>(null)

  useEffect(() => {
    const dialogo = dialogoRef.current
    if (dialogo && !dialogo.open) dialogo.showModal()
    return () => {
      if (dialogo?.open) dialogo.close()
    }
  }, [])

  function alternarMultiple() {
    if (tipoEfectivo !== 'ALTERNATIVAS' || guardando) return
    const proximo = !seleccionMultiple
    setSeleccionMultiple(proximo)
    if (!proximo) {
      const primeraCorrecta = opciones.findIndex(o => o.correcta)
      const indiceObjetivo = primeraCorrecta >= 0 ? primeraCorrecta : 0
      setOpciones(prev => prev.map((o, idx) => ({ ...o, correcta: idx === indiceObjetivo })))
    }
  }

  function alternarCorrecta(idx: number) {
    if (guardando) return
    if (tipoEfectivo === 'ALTERNATIVAS' && seleccionMultiple) {
      setOpciones(prev => prev.map((o, i) => i === idx ? { ...o, correcta: !o.correcta } : o))
    } else {
      setOpciones(prev => prev.map((o, i) => ({ ...o, correcta: i === idx })))
    }
  }

  function cambiarTextoOpcion(idx: number, texto: string) {
    setOpciones(prev => prev.map((o, i) => i === idx ? { ...o, texto } : o))
  }

  function agregarOpcion() {
    if (guardando || opciones.length >= 6) return
    setOpciones(prev => [...prev, { clave: generarClaveLocal('op'), texto: '', correcta: false }])
  }

  function eliminarOpcion(idx: number) {
    if (guardando || opciones.length <= 2) return
    setOpciones(prev => {
      const restantes = prev.filter((_, i) => i !== idx)
      if (!restantes.some(o => o.correcta) && restantes.length > 0) {
        restantes[0] = { ...restantes[0], correcta: true }
      }
      return restantes
    })
  }

  function abrirPreview() {
    setPreviewSeleccion([])
    setPreviewResultado(null)
    setModoPreview(true)
  }

  function comprobarPreview() {
    if (previewSeleccion.length === 0) return
    const pts = Number.isFinite(Number(puntosTexto)) && Number(puntosTexto) > 0 ? Number(puntosTexto) : 1
    setPreviewResultado(evaluarVistaPreviaLocal(opciones, previewSeleccion, pts, tipoEfectivo === 'ALTERNATIVAS' && seleccionMultiple))
  }

  function enviar(e: FormEvent) {
    e.preventDefault()
    e.stopPropagation()
    if (guardando) return
    const chequeo = validarPreguntaBorrador(
      tipoEfectivo,
      enunciado,
      puntosTexto,
      explicacion,
      seleccionMultiple,
      opciones,
    )
    setErrores(chequeo.errores)
    if (!chequeo.valido) {
      return
    }
    const borrador: PreguntaBorrador = {
      id: inicial?.id,
      clave: inicial?.clave ?? generarClaveLocal('preg'),
      tipo: tipoEfectivo,
      enunciado: enunciado.trim(),
      explicacion: explicacion.trim(),
      puntos: chequeo.puntosNum,
      seleccionMultiple: tipoEfectivo === 'ALTERNATIVAS' && seleccionMultiple,
      opciones: tipoEfectivo === 'VERDADERO_FALSO'
        ? [
            { ...opciones[0], texto: 'Verdadero', correcta: Boolean(opciones[0]?.correcta) },
            { ...opciones[1], texto: 'Falso', correcta: !opciones[0]?.correcta },
          ]
        : opciones.map(o => ({ ...o, texto: o.texto.trim() })),
    }
    void onGuardar(borrador)
  }

  const puntosPreview = Number.isFinite(Number(puntosTexto)) && Number(puntosTexto) > 0 ? Number(puntosTexto) : 1

  return createPortal(<dialog
    ref={dialogoRef}
    className="cursosDialogo motorEditorModal"
    aria-labelledby="motorEditorTitulo"
    onCancel={e => { e.preventDefault(); if (!guardando) onCancelar() }}
  >
    <div className="motorModalCabeza">
      <div className="motorModalCabezaIzq">
        <span className={`motorModalIconoBadge ${meta.tono}`} aria-hidden="true">
          <IconoModalidad modalidad={tipoEfectivo} size={19} />
        </span>
        <div>
          <h2 id="motorEditorTitulo">{meta.tituloModal}</h2>
          <p>{modoPreview ? 'Vista previa interactiva como estudiante (no guarda intentos ni calificaciones).' : meta.subtituloModal}</p>
        </div>
      </div>
      <button
        type="button"
        className="materialesModalCerrar"
        onClick={onCancelar}
        disabled={guardando}
        aria-label="Cerrar editor de pregunta"
      >×</button>
    </div>

    {modoPreview ? (
      <div className="motorPreviewContenedor">
        <div className="motorEditorScroll">
          <RespuestaPreguntaInteractiva
            idGrupo="motor-preview-pregunta"
            tipo={tipoEfectivo}
            enunciado={enunciado}
            puntos={puntosPreview}
            seleccionMultiple={seleccionMultiple}
            opciones={opciones}
            seleccionadas={previewSeleccion}
            onCambiarSeleccion={nuevas => {
              setPreviewSeleccion(nuevas)
              if (previewResultado) setPreviewResultado(null)
            }}
            resultado={previewResultado}
            explicacion={explicacion}
          />

          <div className="motorPreviewAcciones">
            <button
              type="button"
              className="docenteBoton secundario motorBtnSecundario"
              onClick={() => { setPreviewSeleccion([]); setPreviewResultado(null) }}
            >
              Reiniciar prueba
            </button>
            <button
              type="button"
              className="docenteBoton cursosFormBotonPrimario motorBtnPrimario"
              disabled={previewSeleccion.length === 0 || Boolean(previewResultado)}
              onClick={comprobarPreview}
            >
              {previewResultado ? 'Respuesta comprobada' : 'Comprobar respuesta'}
            </button>
          </div>
        </div>

        <div className="motorModalPie">
          <button
            type="button"
            className="docenteBoton secundario motorBtnSecundario"
            onClick={() => setModoPreview(false)}
          >
            ← Volver a editar
          </button>
          <div className="motorModalPieDerecha">
            <button
              type="button"
              className="docenteBoton secundario motorBtnSecundario"
              onClick={onCancelar}
              disabled={guardando}
            >
              Cancelar
            </button>
          </div>
        </div>
      </div>
    ) : (
      <form className="motorEditorForm" onSubmit={enviar} noValidate>
        <div className="motorEditorScroll">
          <div className="motorEditorFilaTop">
            <div className="cursosFormCampo">
              <label htmlFor="motor-preg-enunciado">
                Pregunta <span className="cursosObligatorio" aria-hidden="true">*</span>
              </label>
              <textarea
                id="motor-preg-enunciado"
                rows={2}
                maxLength={1000}
                placeholder={tipoEfectivo === 'VERDADERO_FALSO'
                  ? 'Ej. La retina transforma la luz en señales nerviosas para el cerebro.'
                  : 'Ej. ¿Qué estructuras participan principalmente en el enfoque de la luz en el ojo?'}
                value={enunciado}
                disabled={guardando}
                aria-required="true"
                aria-invalid={Boolean(errores.enunciado)}
                onChange={e => setEnunciado(e.target.value)}
              />
              {errores.enunciado && <small className="cursosFormError" role="alert">{errores.enunciado}</small>}
            </div>

            <div className="cursosFormCampo motorCampoPuntos">
              <label htmlFor="motor-preg-puntos">
                Puntos <span className="cursosObligatorio" aria-hidden="true">*</span>
              </label>
              <input
                id="motor-preg-puntos"
                type="number"
                min={0.01}
                step={0.5}
                value={puntosTexto}
                disabled={guardando}
                aria-required="true"
                aria-invalid={Boolean(errores.puntos)}
                onChange={e => setPuntosTexto(e.target.value)}
              />
              {errores.puntos && <small className="cursosFormError" role="alert">{errores.puntos}</small>}
            </div>
          </div>

          {tipoEfectivo === 'ALTERNATIVAS' ? (
            <div className="motorOpcionesSeccion">
              <div className="motorSwitchFila">
                <span id="motor-multiple-label">Permitir varias respuestas correctas</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={seleccionMultiple}
                  aria-labelledby="motor-multiple-label"
                  className={`motorSwitch${seleccionMultiple ? ' activo' : ''}`}
                  disabled={guardando}
                  onClick={alternarMultiple}
                >
                  <span className="motorSwitchThumb" aria-hidden="true" />
                </button>
              </div>

              <div className="motorOpcionesLista">
                {opciones.map((op, idx) => (
                  <div key={op.clave} className="motorOpcionItem">
                    <div className={`motorOpcionRow${op.correcta ? ' correcta' : ''}`}>
                      <label className="motorOpcionCheckLabel">
                        <input
                          type={seleccionMultiple ? 'checkbox' : 'radio'}
                          name={seleccionMultiple ? `motor-op-${op.clave}` : 'motor-op-unica'}
                          checked={op.correcta}
                          disabled={guardando}
                          aria-label={`Marcar alternativa ${idx + 1} como correcta`}
                          onChange={() => alternarCorrecta(idx)}
                        />
                        <span className={`motorOpcionCheckVisual${seleccionMultiple ? ' cuadrado' : ''}${op.correcta ? ' activo' : ''}`} aria-hidden="true">
                          {op.correcta ? '✓' : ''}
                        </span>
                      </label>
                      <input
                        type="text"
                        className="motorOpcionInput"
                        maxLength={500}
                        placeholder={`Alternativa ${idx + 1}`}
                        value={op.texto}
                        disabled={guardando}
                        aria-label={`Texto de la alternativa ${idx + 1}`}
                        aria-invalid={Boolean(errores.opcionesPorIndice[idx])}
                        onChange={e => cambiarTextoOpcion(idx, e.target.value)}
                      />
                      <button
                        type="button"
                        className="motorOpcionEliminar"
                        disabled={guardando || opciones.length <= 2}
                        aria-label={`Eliminar alternativa ${idx + 1}`}
                        title={opciones.length <= 2 ? 'Se requieren al menos 2 alternativas' : 'Eliminar alternativa'}
                        onClick={() => eliminarOpcion(idx)}
                      >
                        <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M3 6h18" />
                          <path d="M8 6V4h8v2" />
                          <path d="M6.5 6 7.5 20h9l1-14" />
                        </svg>
                      </button>
                    </div>
                    {errores.opcionesPorIndice[idx] && (
                      <small className="cursosFormError" role="alert">{errores.opcionesPorIndice[idx]}</small>
                    )}
                  </div>
                ))}
              </div>

              {opciones.length < 6 && (
                <button
                  type="button"
                  className="motorAgregarOpcionBtn"
                  disabled={guardando}
                  onClick={agregarOpcion}
                >
                  + Agregar alternativa
                </button>
              )}
              {errores.opciones && <small className="cursosFormError" role="alert">{errores.opciones}</small>}
            </div>
          ) : (
            <fieldset className="motorVfSeccion">
              <legend className="sr-only">Respuesta correcta de Verdadero o Falso</legend>
              {opciones.map((op, idx) => (
                <label
                  key={op.clave}
                  className={`motorVfCard${op.correcta ? ' activa' : ''}`}
                >
                  <input
                    type="radio"
                    name="motor-vf-correcta"
                    checked={op.correcta}
                    disabled={guardando}
                    onChange={() => alternarCorrecta(idx)}
                  />
                  <span className={`motorVfRadio${op.correcta ? ' activo' : ''}`} aria-hidden="true" />
                  <span>{op.texto}</span>
                </label>
              ))}
              {errores.opciones && <small className="cursosFormError" role="alert">{errores.opciones}</small>}
            </fieldset>
          )}

          <div className="cursosFormCampo motorFeedbackCampo">
            <label htmlFor="motor-preg-explicacion">
              Retroalimentación <span className="materialesOpcional">(opcional)</span>
            </label>
            <textarea
              id="motor-preg-explicacion"
              rows={2}
              maxLength={2000}
              placeholder={tipoEfectivo === 'VERDADERO_FALSO'
                ? 'Ej. La afirmación es correcta. La retina convierte la luz en impulsos nerviosos.'
                : 'Ej. El cristalino es la estructura que ajusta el enfoque de la luz hacia la retina.'}
              value={explicacion}
              disabled={guardando}
              aria-invalid={Boolean(errores.explicacion)}
              onChange={e => setExplicacion(e.target.value)}
            />
            {errores.explicacion && <small className="cursosFormError" role="alert">{errores.explicacion}</small>}
          </div>

          {errorExterno && <p className="docenteAlerta cursosFormAlerta" role="alert">{errorExterno}</p>}
        </div>

        <div className="motorModalPie">
          <button
            type="button"
            className="docenteBoton secundario motorBtnPreview"
            disabled={guardando}
            onClick={abrirPreview}
          >
            <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12Z" />
              <circle cx="12" cy="12" r="2.8" />
            </svg>
            <span>Vista previa</span>
          </button>

          <div className="motorModalPieDerecha">
            <button
              type="button"
              className="docenteBoton secundario motorBtnSecundario"
              onClick={onCancelar}
              disabled={guardando}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="docenteBoton cursosFormBotonPrimario motorBtnPrimario"
              disabled={guardando}
            >
              {guardando ? 'Guardando…' : 'Guardar pregunta'}
            </button>
          </div>
        </div>
      </form>
    )}
  </dialog>, document.body)
}

/**
 * Formulario modal compartido para crear o editar una pregunta de ALTERNATIVAS o VERDADERO_FALSO.
 * Reutilizado por Prácticas y Examen final. Incluye configuración específica, divulgación compacta
 * para retroalimentación opcional y vista previa interactiva que usa el mismo componente de respuesta
 * estudiantil sin generar intentos ni calificaciones.
 */
export function ModalEditorPregunta({
  abierto,
  tipo,
  inicial,
  guardando = false,
  errorExterno = '',
  onCancelar,
  onGuardar,
}: {
  abierto: boolean
  tipo: TipoPreguntaFuncional
  inicial: PreguntaBorrador | null
  guardando?: boolean
  errorExterno?: string
  onCancelar: () => void
  onGuardar: (pregunta: PreguntaBorrador) => void | Promise<void>
}) {
  if (!abierto) return null
  const claveMontaje = `${inicial?.tipo ?? tipo}-${inicial?.id ?? inicial?.clave ?? 'nueva'}`
  return <ModalEditorPreguntaContenido
    key={claveMontaje}
    tipo={tipo}
    inicial={inicial}
    guardando={guardando}
    errorExterno={errorExterno}
    onCancelar={onCancelar}
    onGuardar={onGuardar}
  />
}
