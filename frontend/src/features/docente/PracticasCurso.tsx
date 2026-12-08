import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import {
  api,
  ApiError,
  type ActividadDisponible,
  type Pagina,
  type PracticaCurso,
  type PracticaCursoIn,
  type SeleccionAnatomica,
  type TipoPractica,
  type TipoPreguntaFuncional,
} from '../../lib/api'
import { textoError } from '../../lib/errores'
import { useNotificaciones } from '../../components/Notificaciones'
import ojoImg from '../../assets/catalogo/ojo.webp'
import corazonImg from '../../assets/catalogo/corazon.webp'
import oidoImg from '../../assets/catalogo/oido.webp'
import pulmonesImg from '../../assets/catalogo/pulmones.webp'
import craneoImg from '../../assets/catalogo/craneo.webp'
import type { ItemCatalogo } from './AnatomiaCurso'
import { IconoModalidad } from './preguntas/IconosModalidad'
import { ModalEditorPregunta } from './preguntas/ModalEditorPregunta'
import { ModalSelectorPregunta } from './preguntas/ModalSelectorPregunta'
import { RespuestaPreguntaInteractiva } from './preguntas/RespuestaPreguntaInteractiva'
import {
  borradorAPreguntaMotorIn,
  borradorDesdePracticaPregunta,
  derivarTipoPracticaDesdePreguntas,
  etiquetaModalidadCorta,
  evaluarVistaPreviaLocal,
  formatearPuntos,
  type PreguntaBorrador,
} from './preguntas/motorPreguntas'

export type ResumenPracticas = {
  total: number | null
  cargando: boolean
}

type ModalEstado =
  | { tipo: 'cerrado' }
  | { tipo: 'editor'; practica: PracticaCurso | null }
  | { tipo: 'existente' }
  | { tipo: 'preview'; practica: PracticaCurso }

type ConfirmacionEstado =
  | { tipo: 'ninguna' }
  | { tipo: 'retirar'; practica: PracticaCurso }
  | { tipo: 'copiar'; practica: PracticaCurso }
  | { tipo: 'biblioteca'; practica: PracticaCurso }

type SubModalPregunta =
  | { tipo: 'cerrado' }
  | { tipo: 'selector' }
  | { tipo: 'editor'; modalidad: TipoPreguntaFuncional; indice: number | null; inicial: PreguntaBorrador | null }

const ETIQUETA_TIPO: Record<TipoPractica, string> = {
  QUIZ: 'Quiz',
  VERDADERO_FALSO: 'Verdadero / Falso',
  MIXTA: 'Mixta',
}

function resolverMiniatura(
  modeloId: string | null,
  modeloSlug: string | null,
  porModeloId: Map<string, ItemCatalogo>,
): string {
  if (modeloId) {
    const item = porModeloId.get(modeloId)
    if (item?.imagen) return item.imagen
  }
  const slug = (modeloSlug ?? '').toLowerCase()
  if (slug.includes('coraz')) return corazonImg
  if (slug.includes('oido')) return oidoImg
  if (slug.includes('pulm')) return pulmonesImg
  if (slug.includes('cran')) return craneoImg
  return ojoImg
}

function BadgeTipoPractica({ tipo }: { tipo: TipoPractica }) {
  if (tipo === 'VERDADERO_FALSO') {
    return <span className="practicaTipoBadge vf">
      <IconoModalidad modalidad="VERDADERO_FALSO" size={13} />
      <span>{ETIQUETA_TIPO[tipo]}</span>
    </span>
  }
  if (tipo === 'MIXTA') {
    return <span className="practicaTipoBadge mixta">
      <IconoModalidad modalidad="ALTERNATIVAS" size={13} />
      <span>{ETIQUETA_TIPO[tipo]}</span>
    </span>
  }
  return <span className="practicaTipoBadge quiz">
    <IconoModalidad modalidad="ALTERNATIVAS" size={13} />
    <span>{ETIQUETA_TIPO[tipo]}</span>
  </span>
}

function ModalEditorPractica({
  cursoId,
  practica,
  selecciones,
  porModeloId,
  reglaPorModelo,
  onGuardado,
  onCerrar,
  onSucio,
}: {
  cursoId: string
  practica: PracticaCurso | null
  selecciones: SeleccionAnatomica[]
  porModeloId: Map<string, ItemCatalogo>
  reglaPorModelo: boolean
  onGuardado: (mensaje: string) => void
  onCerrar: () => void
  onSucio: (sucio: boolean) => void
}) {
  const esEdicion = Boolean(practica)
  const dialogoRef = useRef<HTMLDialogElement>(null)
  const enviandoRef = useRef(false)
  const [enviando, setEnviando] = useState(false)
  const [sucio, setSucio] = useState(false)
  const [errorGeneral, setErrorGeneral] = useState('')
  const [erroresCampo, setErroresCampo] = useState<Record<string, string>>({})

  const modeloInicial = practica?.modeloId ?? (reglaPorModelo && selecciones.length === 1 ? selecciones[0].modeloId : '')

  const [titulo, setTitulo] = useState(practica?.titulo ?? '')
  const [descripcion, setDescripcion] = useState(practica?.descripcion ?? '')
  const [modeloId, setModeloId] = useState(modeloInicial)
  const [preguntasObjetivoTexto, setPreguntasObjetivoTexto] = useState(String(practica?.preguntasObjetivo ?? 20))
  const objetivoParsed = Number(preguntasObjetivoTexto)
  const objetivoValido = /^\d+$/.test(preguntasObjetivoTexto.trim()) && objetivoParsed >= 1 && objetivoParsed <= 20
  const preguntasObjetivo = objetivoValido ? objetivoParsed : 20
  const [preguntas, setPreguntas] = useState<PreguntaBorrador[]>(() => {
    if (practica && practica.preguntas.length > 0) {
      return practica.preguntas.map(p => borradorDesdePracticaPregunta(p, practica.tipoPractica))
    }
    return []
  })
  const [subModal, setSubModal] = useState<SubModalPregunta>({ tipo: 'cerrado' })
  const [errorSubModal, setErrorSubModal] = useState('')
  const [arrastrandoClave, setArrastrandoClave] = useState<string | null>(null)
  const [sobreClave, setSobreClave] = useState<string | null>(null)

  const tipoDerivado = useMemo(() => derivarTipoPracticaDesdePreguntas(preguntas), [preguntas])
  const puntajeTotal = useMemo(
    () => preguntas.reduce((acc, p) => acc + (Number.isFinite(p.puntos) ? p.puntos : 0), 0),
    [preguntas],
  )


  useEffect(() => {
    const dialogo = dialogoRef.current
    if (dialogo && !dialogo.open) dialogo.showModal()
    return () => {
      if (dialogo?.open) dialogo.close()
    }
  }, [])

  useEffect(() => {
    onSucio(sucio || enviando)
  }, [sucio, enviando, onSucio])

  useEffect(() => () => onSucio(false), [onSucio])

  function marcarSucio() {
    if (!sucio) setSucio(true)
  }

  function cambiarModelo(nuevoModeloId: string) {
    marcarSucio()
    setModeloId(nuevoModeloId)
  }

  function guardarPreguntaDesdeModal(borrador: PreguntaBorrador) {
    const idxEdit = subModal.tipo === 'editor' ? subModal.indice : null
    const enunciadoNorm = borrador.enunciado.trim().toLowerCase()
    const duplicada = preguntas.some((p, i) => i !== idxEdit && p.enunciado.trim().toLowerCase() === enunciadoNorm)
    if (duplicada) {
      setErrorSubModal('Ya existe otra pregunta con este enunciado en la práctica.')
      return
    }
    marcarSucio()
    setErrorSubModal('')
    setErroresCampo(prev => {
      if (!prev.preguntas) return prev
      const copia = { ...prev }
      delete copia.preguntas
      return copia
    })
    if (idxEdit !== null) {
      setPreguntas(prev => prev.map((p, i) => i === idxEdit ? borrador : p))
    } else {
      setPreguntas(prev => [...prev, borrador])
    }
    setSubModal({ tipo: 'cerrado' })
  }

  function quitarPregunta(idx: number) {
    marcarSucio()
    setPreguntas(prev => prev.filter((_, i) => i !== idx))
  }

  function moverPregunta(idx: number, delta: -1 | 1) {
    const destino = idx + delta
    if (destino < 0 || destino >= preguntas.length) return
    marcarSucio()
    setPreguntas(prev => {
      const copia = [...prev]
      const [item] = copia.splice(idx, 1)
      copia.splice(destino, 0, item)
      return copia
    })
  }

  function onDragStartPregunta(e: DragEvent<HTMLLIElement>, clave: string) {
    if (preguntas.length <= 1 || enviando) return
    setArrastrandoClave(clave)
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', clave)
  }

  function onDropPregunta(e: DragEvent<HTMLLIElement>, destinoClave: string) {
    e.preventDefault()
    setSobreClave(null)
    const origenClave = arrastrandoClave || e.dataTransfer.getData('text/plain')
    setArrastrandoClave(null)
    if (!origenClave || origenClave === destinoClave) return
    setPreguntas(prev => {
      const origenIdx = prev.findIndex(p => p.clave === origenClave)
      const destinoIdx = prev.findIndex(p => p.clave === destinoClave)
      if (origenIdx < 0 || destinoIdx < 0) return prev
      const copia = [...prev]
      const [movida] = copia.splice(origenIdx, 1)
      copia.splice(destinoIdx, 0, movida)
      return copia
    })
    marcarSucio()
  }

  function validarFormulario(): PracticaCursoIn | null {
    const errs: Record<string, string> = {}

    if (!titulo.trim()) errs.titulo = 'Ingresa el nombre de la práctica.'
    else if (titulo.trim().length > 200) errs.titulo = 'El nombre no puede superar 200 caracteres.'

    if (!descripcion.trim()) errs.descripcion = 'Ingresa la descripción o instrucciones.'
    else if (descripcion.trim().length > 2000) errs.descripcion = 'La descripción no puede superar 2000 caracteres.'
    if (reglaPorModelo && !objetivoValido) {
      errs.preguntasObjetivo = 'Configura una cantidad entera entre 1 y 20 preguntas.'
    }

    if (reglaPorModelo && !modeloId) errs.modeloId = 'Selecciona un modelo anatómico del curso.'
    if (preguntas.length === 0 && !reglaPorModelo) {
      errs.preguntas = 'Agrega al menos una pregunta usando el botón «Agregar pregunta».'
    } else if (reglaPorModelo && objetivoValido && preguntas.length > preguntasObjetivo) {
      errs.preguntas = `Tienes ${preguntas.length} preguntas y el objetivo configurado es ${preguntasObjetivo}. Retira las sobrantes o ajusta la cantidad objetivo antes de guardar.`
    } else if (!reglaPorModelo && preguntas.length > 20) {
      errs.preguntas = 'La práctica admite hasta 20 preguntas.'
    }

    setErroresCampo(errs)
    if (Object.keys(errs).length > 0) {
      setErrorGeneral('Revisa los campos marcados antes de guardar la práctica.')
      return null
    }

    return {
      titulo: titulo.trim(),
      descripcion: descripcion.trim(),
      tipoPractica: tipoDerivado,
      modeloId: modeloId || null,
      estructuraIds: modeloId && practica?.modeloId === modeloId ? practica.estructuras.map(estructura => estructura.id) : [],
      orden: practica ? practica.orden : null,
      version: practica?.version ?? 0,
      preguntas: preguntas.map(borradorAPreguntaMotorIn),
      preguntasObjetivo: reglaPorModelo ? preguntasObjetivo : undefined,
    }
  }

  async function enviar(e: FormEvent) {
    e.preventDefault()
    e.stopPropagation()
    if (enviandoRef.current) return
    setErrorGeneral('')
    const cuerpo = validarFormulario()
    if (!cuerpo) return

    enviandoRef.current = true
    setEnviando(true)
    try {
      const ruta = practica
        ? `/api/docente/cursos/${cursoId}/practicas/${practica.id}`
        : `/api/docente/cursos/${cursoId}/practicas`
      await api<PracticaCurso>(ruta, {
        method: practica ? 'PUT' : 'POST',
        body: JSON.stringify(cuerpo),
      })
      setSucio(false)
      onSucio(false)
      onGuardado(practica ? 'Práctica actualizada.' : 'Práctica creada y asociada al curso.')
    } catch (fallo) {
      if (fallo instanceof ApiError) {
        const nuevosErrs: Record<string, string> = {}
        fallo.problema.fieldErrors?.forEach(campo => {
          if (campo.field === 'titulo' || campo.field === 'descripcion') {
            nuevosErrs[campo.field] = campo.message
          }
        })
        if (fallo.status === 409 && /título/i.test(fallo.message)) {
          nuevosErrs.titulo = fallo.message
        }
        if (Object.keys(nuevosErrs).length > 0) {
          setErroresCampo(prev => ({ ...prev, ...nuevosErrs }))
        }
        setErrorGeneral(fallo.message)
      } else {
        setErrorGeneral(textoError(fallo))
      }
    } finally {
      enviandoRef.current = false
      setEnviando(false)
    }
  }

  return createPortal(<>
    <dialog
      ref={dialogoRef}
      className="cursosDialogo materialesModal practicasModalEditor editorCurso079"
      aria-labelledby="modalEditorPracticaTitulo"
      onCancel={e => {
        e.preventDefault()
        if (subModal.tipo === 'cerrado' && !enviandoRef.current) onCerrar()
      }}
    >
      <div className="materialesModalCabeza">
        <div>
          <h2 id="modalEditorPracticaTitulo">{esEdicion ? 'Editar práctica del curso' : 'Crear práctica'}</h2>
          <p>Configura datos generales, anatomía del curso y preguntas con el motor interactivo.</p>
        </div>
        <button type="button" className="materialesModalCerrar" onClick={onCerrar} disabled={enviando} aria-label="Cerrar ventana">×</button>
      </div>

      <form className="practicasEditorForm" onSubmit={enviar} noValidate>
        <div className="practicasEditorScroll">
          <div className="practicasFormGridSimple">
            <div className="cursosFormCampo">
              <label htmlFor="practica-titulo">Nombre de la práctica <span className="cursosObligatorio" aria-hidden="true">*</span></label>
              <input
                id="practica-titulo"
                type="text"
                maxLength={200}
                placeholder="Ej. Partes del ojo humano"
                value={titulo}
                disabled={enviando}
                aria-required="true"
                aria-invalid={Boolean(erroresCampo.titulo)}
                onChange={e => { marcarSucio(); setTitulo(e.target.value) }}
              />
              {erroresCampo.titulo && <small className="cursosFormError" role="alert">{erroresCampo.titulo}</small>}
            </div>

            <div className="practicasTipoResumenBox" aria-label="Tipo derivado de la práctica">
              <span className="practicasTipoResumenLabel">Modalidad</span>
              <BadgeTipoPractica tipo={tipoDerivado} />
            </div>
          </div>

          <div className="cursosFormCampo">
            <label htmlFor="practica-descripcion">Descripción e instrucciones <span className="cursosObligatorio" aria-hidden="true">*</span></label>
            <textarea
              id="practica-descripcion"
              rows={2}
              maxLength={2000}
              placeholder="Explica brevemente qué practicará el estudiante y cómo responder."
              value={descripcion}
              disabled={enviando}
              aria-required="true"
              aria-invalid={Boolean(erroresCampo.descripcion)}
              onChange={e => { marcarSucio(); setDescripcion(e.target.value) }}
            />
            {erroresCampo.descripcion && <small className="cursosFormError" role="alert">{erroresCampo.descripcion}</small>}
          </div>

          {(selecciones.length > 0 || reglaPorModelo) && (
            <div className="practicasConfigFila">
              {selecciones.length > 0 && (
                <div className="cursosFormCampo practicasModeloCampo">
                  <label htmlFor="practica-modelo">
                    Modelo anatómico del curso {!reglaPorModelo && <span className="materialesOpcional">(opcional)</span>}
                  </label>
                  <select
                    id="practica-modelo"
                    className="materialesSelect axSelectControl"
                    value={modeloId}
                    disabled={enviando}
                    onChange={e => cambiarModelo(e.target.value)}
                  >
                    <option value="">{reglaPorModelo ? 'Selecciona un modelo' : 'General del curso (sin asociar)'}</option>
                    {modeloId && !selecciones.some(sel => sel.modeloId === modeloId) && <option value={modeloId}>Modelo asociado previamente</option>}
                    {selecciones.map(sel => {
                      const item = porModeloId.get(sel.modeloId)
                      return <option key={sel.modeloId} value={sel.modeloId}>
                        {item ? item.nombre : 'Modelo seleccionado'}
                      </option>
                    })}
                  </select>
                  {erroresCampo.modeloId && <small className="cursosFormError" role="alert">{erroresCampo.modeloId}</small>}
                </div>
              )}

              {reglaPorModelo && (
                <div className="cursosFormCampo practicasObjetivoCampo">
                  <label htmlFor="practica-objetivo">
                    Cantidad de preguntas <span className="cursosObligatorio" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="practica-objetivo"
                    type="number"
                    min={1}
                    max={20}
                    value={preguntasObjetivoTexto}
                    disabled={enviando}
                    aria-invalid={Boolean(erroresCampo.preguntasObjetivo)}
                    onChange={e => { marcarSucio(); setPreguntasObjetivoTexto(e.target.value) }}
                  />
                  {erroresCampo.preguntasObjetivo && <small className="cursosFormError" role="alert">{erroresCampo.preguntasObjetivo}</small>}
                </div>
              )}
            </div>
          )}

          {reglaPorModelo && objetivoValido && preguntas.length > preguntasObjetivo && (
            <small className="cursosFormError" role="status">
              Tienes {preguntas.length} preguntas redactadas y configuraste {preguntasObjetivo}. No se eliminarán automáticamente; retira {preguntas.length - preguntasObjetivo} o aumenta el límite antes de guardar.
            </small>
          )}

          <section className="practicasPreguntasSeccion" aria-label="Preguntas de la práctica">
            <div className="practicasPreguntasCabeza">
              <div className="practicasPreguntasTituloWrap">
                <h3>Preguntas ({preguntas.length}/{reglaPorModelo ? preguntasObjetivo : 20})</h3>
                {preguntas.length > 0 && (
                  <span className="examenPuntajePill">{formatearPuntos(puntajeTotal)}</span>
                )}
                {reglaPorModelo && preguntas.length < preguntasObjetivo && (
                  <span className="practicasPendientesTag">
                    Faltan {preguntasObjetivo - preguntas.length}
                  </span>
                )}
              </div>
              <button
                type="button"
                className="docenteBoton cursosFormBotonPrimario practicasAgregarPreguntaBtn"
                disabled={enviando || preguntas.length >= (reglaPorModelo ? preguntasObjetivo : 20)}
                onClick={() => { setErrorSubModal(''); setSubModal({ tipo: 'selector' }) }}
              >
                + Agregar pregunta
              </button>
            </div>

          {erroresCampo.preguntas && <small className="cursosFormError" role="alert">{erroresCampo.preguntas}</small>}

          {preguntas.length === 0 ? (
            <div className="materialesVacio practicasPreguntasVacio" role="status">
              <p>Aún no hay preguntas en esta práctica. Usa «+ Agregar pregunta» para elegir el tipo de ejercicio.</p>
            </div>
          ) : (
            <ol className="practicasPreguntasLista">
              {preguntas.map((p, idx) => {
                const tono = p.tipo === 'VERDADERO_FALSO' ? 'cian' : 'violeta'
                return <li
                  key={p.clave}
                  className={`examenPreguntaFila practicaPreguntaCompacta${arrastrandoClave === p.clave ? ' arrastrando' : ''}${sobreClave === p.clave ? ' sobreDrop' : ''}`}
                  draggable={preguntas.length > 1 && !enviando}
                  onDragStart={e => onDragStartPregunta(e, p.clave)}
                  onDragOver={e => { if (preguntas.length > 1 && !enviando) { e.preventDefault(); setSobreClave(p.clave) } }}
                  onDragLeave={() => { if (sobreClave === p.clave) setSobreClave(null) }}
                  onDrop={e => onDropPregunta(e, p.clave)}
                  onDragEnd={() => { setArrastrandoClave(null); setSobreClave(null) }}
                >
                  {preguntas.length > 1 && (
                    <span className="examenDragHandle" aria-hidden="true" title="Arrastra para reordenar">⋮⋮</span>
                  )}
                  <span className={`examenPreguntaIcono ${tono}`} aria-hidden="true">
                    <IconoModalidad modalidad={p.tipo} size={16} />
                  </span>
                  <div className="examenPreguntaInfo">
                    <p className="examenPreguntaEnunciado" title={p.enunciado}>
                      <span className="examenPreguntaIndice">{idx + 1}.</span> {p.enunciado}
                    </p>
                    <div className="examenPreguntaMeta">
                      <span className={`examenTipoTag ${tono}`}>
                        {etiquetaModalidadCorta(p.tipo, p.seleccionMultiple)}
                      </span>
                      <span className="examenPreguntaPts">{formatearPuntos(p.puntos)}</span>
                    </div>
                  </div>
                  <div className="practicaPreguntaMiniAcciones">
                    {preguntas.length > 1 && <>
                      <button
                        type="button"
                        className="practicaMiniBtn"
                        disabled={enviando || idx === 0}
                        onClick={() => moverPregunta(idx, -1)}
                        aria-label={`Subir pregunta ${idx + 1}`}
                        title="Subir orden"
                      >↑</button>
                      <button
                        type="button"
                        className="practicaMiniBtn"
                        disabled={enviando || idx === preguntas.length - 1}
                        onClick={() => moverPregunta(idx, 1)}
                        aria-label={`Bajar pregunta ${idx + 1}`}
                        title="Bajar orden"
                      >↓</button>
                    </>}
                    <button
                      type="button"
                      className="practicaMiniBtn"
                      disabled={enviando}
                      onClick={() => {
                        setErrorSubModal('')
                        setSubModal({ tipo: 'editor', modalidad: p.tipo, indice: idx, inicial: p })
                      }}
                      aria-label={`Editar pregunta ${idx + 1}`}
                      title="Editar pregunta"
                    >✎</button>
                    <button
                      type="button"
                      className="practicaMiniBtn peligro"
                      disabled={enviando}
                      onClick={() => quitarPregunta(idx)}
                      aria-label={`Quitar pregunta ${idx + 1}`}
                      title="Quitar pregunta"
                    >×</button>
                  </div>
                </li>
              })}
            </ol>
          )}
        </section>

          {errorGeneral && <p className="docenteAlerta cursosFormAlerta" role="alert">{errorGeneral}</p>}
        </div>

        <div className="cursosAcciones cursosDialogoAcciones materialesModalAcciones practicasEditorPie">
          <button type="button" className="docenteBoton secundario" onClick={onCerrar} disabled={enviando}>Cancelar</button>
          <button type="submit" className="docenteBoton cursosFormBotonPrimario" disabled={enviando}>
            {enviando ? 'Guardando…' : (esEdicion ? 'Guardar cambios' : 'Crear práctica')}
          </button>
        </div>
      </form>
    </dialog>

    <ModalSelectorPregunta
      abierto={subModal.tipo === 'selector'}
      onCancelar={() => setSubModal({ tipo: 'cerrado' })}
      onContinuar={modalidad => {
        setErrorSubModal('')
        setSubModal({ tipo: 'editor', modalidad, indice: null, inicial: null })
      }}
    />

    <ModalEditorPregunta
      abierto={subModal.tipo === 'editor'}
      tipo={subModal.tipo === 'editor' ? subModal.modalidad : 'ALTERNATIVAS'}
      inicial={subModal.tipo === 'editor' ? subModal.inicial : null}
      errorExterno={errorSubModal}
      onCancelar={() => { setErrorSubModal(''); setSubModal({ tipo: 'cerrado' }) }}
      onGuardar={guardarPreguntaDesdeModal}
    />
  </>, document.body)
}

function ModalAnadirExistente({
  cursoId,
  reglaEducativaNueva = false,
  selecciones,
  porModeloId,
  onAsociadas,
  onCerrar,
  onSucio,
}: {
  cursoId: string
  reglaEducativaNueva?: boolean
  selecciones: SeleccionAnatomica[]
  porModeloId: Map<string, ItemCatalogo>
  onAsociadas: (mensaje: string) => void
  onCerrar: () => void
  onSucio: (sucio: boolean) => void
}) {
  const dialogoRef = useRef<HTMLDialogElement>(null)
  const enviandoRef = useRef(false)
  const [q, setQ] = useState('')
  const [tipo, setTipo] = useState('')
  const [modeloFiltro, setModeloFiltro] = useState('')
  const [numero, setNumero] = useState(0)
  const [pagina, setPagina] = useState<Pagina<ActividadDisponible> | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [seleccionadas, setSeleccionadas] = useState<string[]>([])
  const [modoIncorporacion, setModoIncorporacion] = useState<'VINCULAR' | 'COPIA'>('VINCULAR')
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    const dialogo = dialogoRef.current
    if (dialogo && !dialogo.open) dialogo.showModal()
    return () => {
      if (dialogo?.open) dialogo.close()
    }
  }, [])

  useEffect(() => {
    onSucio(seleccionadas.length > 0 || enviando)
  }, [seleccionadas.length, enviando, onSucio])

  useEffect(() => () => onSucio(false), [onSucio])

  useEffect(() => {
    let vigente = true
    const texto = q.trim()
    const params = new URLSearchParams({ page: String(numero), size: '8', sort: 'actualizadoEn,desc' })
    if (texto) params.set('q', texto)
    if (tipo) params.set('tipo', tipo)
    if (modeloFiltro) params.set('modeloId', modeloFiltro)

    const temporizador = setTimeout(() => {
      setCargando(true)
      api<Pagina<ActividadDisponible>>(`/api/docente/cursos/${cursoId}/practicas/disponibles?${params}`)
        .then(datos => {
          if (!vigente) return
          setError('')
          setPagina(datos)
        })
        .catch(fallo => {
          if (vigente) setError(textoError(fallo))
        })
        .finally(() => {
          if (vigente) setCargando(false)
        })
    }, texto ? 250 : 0)

    return () => {
      vigente = false
      clearTimeout(temporizador)
    }
  }, [cursoId, q, tipo, modeloFiltro, numero])

  function alternar(id: string) {
    setSeleccionadas(prev => prev.includes(id) ? prev.filter(x => x !== id)
      : reglaEducativaNueva ? [id] : [...prev, id])
  }

  async function confirmar() {
    if (seleccionadas.length === 0 || enviandoRef.current) return
    enviandoRef.current = true
    setEnviando(true)
    setError('')
    try {
      const cuerpo = modoIncorporacion === 'COPIA'
        ? { actividadIds: seleccionadas, modoIncorporacion: 'COPIA', guardarEnBiblioteca: false }
        : { actividadIds: seleccionadas }
      await api<PracticaCurso[]>(`/api/docente/cursos/${cursoId}/practicas/asociar`, {
        method: 'POST',
        body: JSON.stringify(cuerpo),
      })
      const n = seleccionadas.length
      onSucio(false)
      if (modoIncorporacion === 'COPIA') {
        onAsociadas(n === 1 ? 'Copia editable creada para este curso.' : `${n} copias editables creadas para este curso.`)
      } else {
        onAsociadas(n === 1 ? 'Actividad vinculada al curso.' : `${n} actividades vinculadas al curso.`)
      }
    } catch (fallo) {
      setError(textoError(fallo))
    } finally {
      enviandoRef.current = false
      setEnviando(false)
    }
  }

  const hayFiltros = Boolean(q.trim() || tipo || modeloFiltro)

  return createPortal(<dialog
    ref={dialogoRef}
    className="cursosDialogo materialesModal practicasModalExistente editorCurso079"
    aria-labelledby="modalExistenteTitulo"
    onCancel={e => { e.preventDefault(); if (!enviandoRef.current) onCerrar() }}
  >
    <div className="materialesModalCabeza">
      <div>
        <h2 id="modalExistenteTitulo">Desde mi biblioteca</h2>
        <p>Elige una actividad y decide si vincularla o crear una copia editable para este curso.</p>
      </div>
      <button type="button" className="materialesModalCerrar" onClick={onCerrar} disabled={enviando} aria-label="Cerrar ventana">×</button>
    </div>

    <div className="practicasSelectorFiltros">
      <label className="practicasBuscadorLabel practicasSelectorBuscador">
        <span className="sr-only">Buscar actividades propias</span>
        <svg className="practicasBuscadorIcono" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          type="search"
          value={q}
          placeholder="Buscar por nombre..."
          aria-label="Buscar actividades propias"
          onChange={e => { setQ(e.target.value); setNumero(0) }}
        />
      </label>

      <select
        className="materialesSelect axSelectControl practicasSelectorFiltro"
        aria-label="Filtrar por tipo de práctica"
        value={tipo}
        onChange={e => { setTipo(e.target.value); setNumero(0) }}
      >
        <option value="">Todos los tipos</option>
        <option value="QUIZ">Quiz</option>
        <option value="VERDADERO_FALSO">Verdadero / Falso</option>
        <option value="MIXTA">Mixta</option>
      </select>

      {selecciones.length > 0 && <select
        className="materialesSelect axSelectControl practicasSelectorFiltro"
        aria-label="Filtrar por modelo anatómico"
        value={modeloFiltro}
        onChange={e => { setModeloFiltro(e.target.value); setNumero(0) }}
      >
        <option value="">Todos los modelos</option>
        {selecciones.map(sel => {
          const item = porModeloId.get(sel.modeloId)
          return <option key={sel.modeloId} value={sel.modeloId}>
            {item ? item.nombre : 'Modelo del curso'}
          </option>
        })}
      </select>}
    </div>

    {error && <p className="docenteAlerta cursosFormAlerta" role="alert">{error}</p>}

    {cargando && !pagina && <p className="docenteCarga" role="status">Buscando tus actividades disponibles…</p>}

    {pagina && pagina.items.length === 0 && <div className="materialesVacio" role="status">
      <p>
        {hayFiltros
          ? 'Ninguna actividad propia disponible coincide con los filtros.'
          : 'No tienes otras actividades propias disponibles para añadir a este curso.'}
      </p>
      {hayFiltros && <button
        type="button"
        className="cursosEnlaceBoton"
        onClick={() => { setQ(''); setTipo(''); setModeloFiltro(''); setNumero(0) }}
      >
        Limpiar filtros
      </button>}
    </div>}

    {pagina && pagina.items.length > 0 && <ul className="practicasDisponiblesLista">
      {pagina.items.map(act => {
        const marcada = seleccionadas.includes(act.id)
        const thumb = resolverMiniatura(act.modeloId, act.modeloSlug, porModeloId)
        return <li key={act.id} className={`practicaDisponibleItem${marcada ? ' seleccionada' : ''}${!act.compatibleConCurso ? ' incompatible' : ''}`}>
          <label className="practicaDisponibleLabel">
            <input
              type={reglaEducativaNueva ? 'radio' : 'checkbox'}
              name={reglaEducativaNueva ? 'actividad-biblioteca-curso' : undefined}
              checked={marcada}
              disabled={!act.compatibleConCurso || enviando}
              onChange={() => alternar(act.id)}
            />
            <span className="practicaDisponibleThumb" aria-hidden="true">
              <img src={thumb} alt="" draggable="false" />
            </span>
            <span className="practicaDisponibleInfo">
              <span className="practicaDisponibleTop">
                <strong>{act.titulo}</strong>
                <BadgeTipoPractica tipo={act.tipoPractica} />
              </span>
              <small>
                {act.cantidadPreguntas} {act.cantidadPreguntas === 1 ? 'pregunta' : 'preguntas'}
                {act.modeloNombre ? ` · ${act.modeloNombre}` : ' · General'}
                {act.cantidadCursosVinculados > 0 ? ` · En ${act.cantidadCursosVinculados} ${act.cantidadCursosVinculados === 1 ? 'curso' : 'cursos'}` : ''}
              </small>
              {!act.compatibleConCurso && (
                <small className="practicaIncompatibleNota">{act.motivoIncompatibilidad || 'No compatible con este curso.'}</small>
              )}
            </span>
          </label>
        </li>
      })}
    </ul>}

    {pagina && pagina.totalPages > 1 && <nav className="materialesPaginas" aria-label="Paginación de actividades disponibles">
      <button type="button" className="materialesPaginaBtn" disabled={pagina.page === 0} onClick={() => setNumero(pagina.page - 1)}>Anterior</button>
      <span>Página {pagina.page + 1} de {pagina.totalPages}</span>
      <button type="button" className="materialesPaginaBtn" disabled={pagina.page + 1 >= pagina.totalPages} onClick={() => setNumero(pagina.page + 1)}>Siguiente</button>
    </nav>}

    {pagina && pagina.items.length > 0 && <fieldset className="practicasModoIncorporacion" disabled={enviando}>
      <legend>¿Cómo deseas incorporar la actividad?</legend>
      <div className="practicasModoOpciones">
        <label className={`practicasModoOpcion${modoIncorporacion === 'VINCULAR' ? ' activa' : ''}`}>
          <input
            type="radio"
            name="modo-incorporacion-biblioteca"
            value="VINCULAR"
            checked={modoIncorporacion === 'VINCULAR'}
            onChange={() => setModoIncorporacion('VINCULAR')}
          />
          <span>
            <strong>Vincular actividad original</strong>
            <small>Reutiliza la actividad sin modificarla desde este curso.</small>
          </span>
        </label>
        <label className={`practicasModoOpcion${modoIncorporacion === 'COPIA' ? ' activa' : ''}`}>
          <input
            type="radio"
            name="modo-incorporacion-biblioteca"
            value="COPIA"
            checked={modoIncorporacion === 'COPIA'}
            onChange={() => setModoIncorporacion('COPIA')}
          />
          <span>
            <strong>Crear copia editable</strong>
            <small>Personaliza las preguntas sin cambiar la actividad original.</small>
          </span>
        </label>
      </div>
    </fieldset>}

    <div className="practicasExistentePie">
      {!reglaEducativaNueva && <span className="practicasSeleccionConteo" aria-live="polite">
        {seleccionadas.length} {seleccionadas.length === 1 ? 'seleccionada' : 'seleccionadas'}
      </span>}
      <div className="cursosAcciones cursosDialogoAcciones materialesModalAcciones">
        <button type="button" className="docenteBoton secundario" onClick={onCerrar} disabled={enviando}>Cancelar</button>
        <button
          type="button"
          className="docenteBoton cursosFormBotonPrimario"
          disabled={seleccionadas.length === 0 || enviando}
          aria-busy={enviando || undefined}
          onClick={confirmar}
        >
          {enviando
            ? (modoIncorporacion === 'COPIA' ? 'Creando copia…' : 'Añadiendo…')
            : modoIncorporacion === 'COPIA'
              ? 'Crear copia editable'
              : reglaEducativaNueva ? 'Añadir práctica' : `Añadir (${seleccionadas.length})`}
        </button>
      </div>
    </div>
  </dialog>, document.body)
}

function ModalPrevisualizarPractica({
  practica,
  onCerrar,
}: {
  practica: PracticaCurso
  onCerrar: () => void
}) {
  const dialogoRef = useRef<HTMLDialogElement>(null)
  const [selecciones, setSelecciones] = useState<Record<string, string[]>>({})
  const [resultados, setResultados] = useState<Record<string, { correcta: boolean }>>({})

  useEffect(() => {
    const dialogo = dialogoRef.current
    if (dialogo && !dialogo.open) dialogo.showModal()
    return () => {
      if (dialogo?.open) dialogo.close()
    }
  }, [])

  function comprobarPregunta(
    preguntaId: string,
    opciones: { clave: string; correcta: boolean }[],
    puntos: number,
    seleccionMultiple: boolean,
  ) {
    const elegidas = selecciones[preguntaId] ?? []
    if (elegidas.length === 0) return
    setResultados(prev => ({
      ...prev,
      [preguntaId]: evaluarVistaPreviaLocal(opciones, elegidas, puntos, seleccionMultiple),
    }))
  }

  return createPortal(<dialog
    ref={dialogoRef}
    className="cursosDialogo materialesModal practicasModalPreview editorCurso079"
    aria-labelledby="modalPreviewPracticaTitulo"
    onCancel={e => { e.preventDefault(); onCerrar() }}
  >
    <div className="materialesModalCabeza">
      <div>
        <div className="practicaPreviewBadges">
          <BadgeTipoPractica tipo={practica.tipoPractica} />
          {practica.compartida && <span className="practicaEstadoTag">Compartida</span>}
        </div>
        <h2 id="modalPreviewPracticaTitulo">{practica.titulo}</h2>
        <p>{practica.descripcion}</p>
      </div>
      <button type="button" className="materialesModalCerrar" onClick={onCerrar} aria-label="Cerrar previsualización">×</button>
    </div>

    {(practica.modeloNombre || practica.estructuras.length > 0) && <div className="practicaPreviewAnatomia">
      {practica.modeloNombre && <span><strong>Modelo:</strong> {practica.modeloNombre}</span>}
      {practica.estructuras.length > 0 && (
        <span><strong>Estructuras:</strong> {practica.estructuras.map(e => e.nombre).join(', ')}</span>
      )}
    </div>}

    <p className="practicaPreviewNota">Vista previa interactiva como estudiante. No genera intentos ni calificaciones.</p>

    <ol className="practicaPreviewLista">
      {practica.preguntas.map((p, idx) => {
        const tipoPregunta: TipoPreguntaFuncional = p.tipo === 'VERDADERO_FALSO' ? 'VERDADERO_FALSO' : 'ALTERNATIVAS'
        const opciones = p.opciones.map(o => ({ clave: o.id, texto: o.texto, correcta: o.correcta }))
        const elegidas = selecciones[p.id] ?? []
        const resultado = resultados[p.id] ?? null
        return <li key={p.id} className="practicaPreviewPreguntaInteractiva">
          <RespuestaPreguntaInteractiva
            idGrupo={`practica-prev-${p.id}`}
            indice={idx}
            tipo={tipoPregunta}
            enunciado={p.enunciado}
            puntos={Number(p.puntos)}
            seleccionMultiple={Boolean(p.seleccionMultiple)}
            opciones={opciones}
            seleccionadas={elegidas}
            onCambiarSeleccion={nuevas => {
              setSelecciones(prev => ({ ...prev, [p.id]: nuevas }))
              setResultados(prev => {
                if (!prev[p.id]) return prev
                const copia = { ...prev }
                delete copia[p.id]
                return copia
              })
            }}
            resultado={resultado}
            explicacion={p.explicacion}
          />
          <div className="practicaPreviewAccionFila">
            <button
              type="button"
              className="docenteBoton secundario practicaPreviewCheckBtn"
              disabled={elegidas.length === 0 || Boolean(resultado)}
              onClick={() => comprobarPregunta(p.id, opciones, Number(p.puntos), Boolean(p.seleccionMultiple))}
            >
              {resultado ? 'Respuesta comprobada' : 'Comprobar respuesta'}
            </button>
          </div>
        </li>
      })}
    </ol>

    <div className="cursosAcciones cursosDialogoAcciones materialesModalAcciones">
      <button
        type="button"
        className="docenteBoton secundario"
        onClick={() => { setSelecciones({}); setResultados({}) }}
      >
        Reiniciar prueba
      </button>
      <button type="button" className="docenteBoton secundario" onClick={onCerrar}>Cerrar</button>
    </div>
  </dialog>, document.body)
}

function ModalConfirmarAccion({
  estado,
  ocupado,
  errorModal,
  mostrarCampoNombreRetiro,
  onConfirmar,
  onCancelar,
}: {
  estado: ConfirmacionEstado
  ocupado: boolean
  errorModal: string
  mostrarCampoNombreRetiro: boolean
  onConfirmar: (guardarEnBiblioteca?: boolean, titulo?: string) => void
  onCancelar: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const nombrePractica = estado.tipo !== 'ninguna' ? estado.practica.titulo : ''
  const [nombreBiblioteca, setNombreBiblioteca] = useState(nombrePractica)
  const [errorLocal, setErrorLocal] = useState('')
  const abierto = estado.tipo !== 'ninguna'

  useEffect(() => {
    const dialogo = ref.current
    if (!dialogo) return
    if (abierto && !dialogo.open) dialogo.showModal()
    if (!abierto && dialogo.open) dialogo.close()
  }, [abierto])

  const esRetirar = estado.tipo === 'retirar'
  const esCopiar = estado.tipo === 'copiar'
  const esBiblioteca = estado.tipo === 'biblioteca'
  const esCopiaExclusiva = esRetirar && estado.practica.disponibleBiblioteca === false
  const mostrarInputNombre = esBiblioteca || (esCopiaExclusiva && mostrarCampoNombreRetiro)
  const errorVisible = errorLocal || errorModal

  const titulo = esCopiar
    ? 'Personalizar para este curso'
    : esBiblioteca
      ? 'Guardar en Mi biblioteca'
      : 'Retirar práctica'

  function enviarConNombre(guardarEnBib: boolean) {
    const limpio = nombreBiblioteca.trim()
    if (mostrarInputNombre && !limpio) {
      setErrorLocal('Ingresa un nombre para guardar la actividad.')
      return
    }
    setErrorLocal('')
    onConfirmar(guardarEnBib, mostrarInputNombre ? limpio : undefined)
  }

  return createPortal(<dialog
    ref={ref}
    className="cursosDialogo editorCurso079 axDocModal"
    aria-labelledby="confirmarPracticaTitulo"
    onCancel={e => { e.preventDefault(); if (!ocupado) onCancelar() }}
  >
    <div className="axDocModalTop">
      <span className={`axDocModalIcono ${esCopiar || esBiblioteca ? 'violeta' : 'ambar'}`} aria-hidden="true">
        {esCopiar ? (
          <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <rect x="9" y="9" width="11" height="11" rx="2.5" />
            <path d="M5 15H4.5A2.5 2.5 0 0 1 2 12.5v-8A2.5 2.5 0 0 1 4.5 2h8A2.5 2.5 0 0 1 15 4.5V5" />
          </svg>
        ) : esBiblioteca ? (
          <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
            <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
            <path d="M12 9v4" />
            <path d="M12 17h.01" />
          </svg>
        )}
      </span>
      <button type="button" className="axDocModalCerrar" onClick={onCancelar} disabled={ocupado} aria-label="Cerrar ventana">×</button>
    </div>

    <h2 id="confirmarPracticaTitulo" className="axDocModalTitulo">{titulo}</h2>

    {!esBiblioteca && nombrePractica && (
      <div className="axDocModalRecurso">
        <span className="axDocModalRecursoEtiqueta">
          {esCopiaExclusiva ? 'Copia exclusiva' : 'Actividad seleccionada'}
        </span>
        <strong className="axDocModalRecursoNombre">{nombrePractica}</strong>
      </div>
    )}

    {esCopiar && <>
      <p className="axDocModalMensaje">
        Crea una copia que podrás modificar sin afectar a la actividad original.
      </p>
      <p className="axDocModalNota">
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 16v-4M12 8h.01" />
        </svg>
        <span>Podrás guardarla en Mi biblioteca más adelante.</span>
      </p>
    </>}

    {esBiblioteca && (
      <form
        className="axDocModalForm"
        onSubmit={e => { e.preventDefault(); e.stopPropagation(); enviarConNombre(true) }}
        noValidate
      >
        <div className="cursosFormCampo">
          <label htmlFor="guardar-biblioteca-nombre">Nombre de la actividad</label>
          <input
            id="guardar-biblioteca-nombre"
            type="text"
            maxLength={200}
            value={nombreBiblioteca}
            disabled={ocupado}
            aria-invalid={Boolean(errorVisible)}
            onChange={e => { setNombreBiblioteca(e.target.value); setErrorLocal('') }}
          />
          {errorVisible && (
            <small className="cursosFormError" role="alert">{errorVisible}</small>
          )}
        </div>
        <p className="axDocModalNota">
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 16v-4M12 8h.01" />
          </svg>
          <span>Podrás reutilizar esta actividad en otros cursos.</span>
        </p>
        <hr className="axDocModalDivisor" />
        <div className="axDocModalAcciones">
          <button type="button" className="docenteBoton secundario" onClick={onCancelar} disabled={ocupado}>
            Cancelar
          </button>
          <button
            type="submit"
            className="docenteBoton cursosFormBotonPrimario"
            disabled={ocupado}
            aria-busy={ocupado || undefined}
          >
            {ocupado ? 'Guardando…' : 'Guardar actividad'}
          </button>
        </div>
      </form>
    )}

    {esCopiaExclusiva && <>
      <p className="axDocModalMensaje">
        Esta práctica pertenece únicamente a este curso.
      </p>
      <p className="axDocModalNota ambar">
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
          <path d="M12 9v4M12 17h.01" />
        </svg>
        <span>Si la eliminas, perderás esta copia y sus modificaciones.</span>
      </p>
      <p className="axDocModalNota">
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 16v-4M12 8h.01" />
        </svg>
        <span>Puedes guardarla en Mi biblioteca antes de retirarla.</span>
      </p>
      {mostrarCampoNombreRetiro && (
        <div className="cursosFormCampo axDocModalCampoInline">
          <label htmlFor="retirar-guardar-nombre">Nombre de la actividad</label>
          <input
            id="retirar-guardar-nombre"
            type="text"
            maxLength={200}
            value={nombreBiblioteca}
            disabled={ocupado}
            aria-invalid={Boolean(errorVisible)}
            onChange={e => { setNombreBiblioteca(e.target.value); setErrorLocal('') }}
          />
          {errorVisible && (
            <small className="cursosFormError" role="alert">{errorVisible}</small>
          )}
        </div>
      )}
    </>}

    {esRetirar && !esCopiaExclusiva && (
      <p className="axDocModalMensaje">
        La actividad dejará de estar vinculada a este curso, pero seguirá disponible en Mi biblioteca.
      </p>
    )}

    {!esBiblioteca && !mostrarCampoNombreRetiro && errorVisible && (
      <p className="docenteAlerta cursosFormAlerta axDocModalError" role="alert">{errorVisible}</p>
    )}

    {!esBiblioteca && <>
      <hr className="axDocModalDivisor" />
      <div className={`axDocModalAcciones${esCopiaExclusiva ? ' tres' : ''}`}>
        <button type="button" className="docenteBoton secundario" onClick={onCancelar} disabled={ocupado}>
          Cancelar
        </button>
        {esCopiaExclusiva ? <>
          <button
            type="button"
            className="docenteBoton cursosPeligro"
            onClick={() => onConfirmar(false)}
            disabled={ocupado}
            aria-busy={ocupado || undefined}
          >
            {ocupado ? 'Procesando…' : 'Eliminar copia'}
          </button>
          <button
            type="button"
            className="docenteBoton cursosFormBotonPrimario"
            onClick={() => enviarConNombre(true)}
            disabled={ocupado}
            aria-busy={ocupado || undefined}
          >
            {ocupado ? 'Procesando…' : 'Guardar y retirar'}
          </button>
        </> : (
          <button
            type="button"
            className="docenteBoton cursosFormBotonPrimario"
            onClick={() => onConfirmar(false)}
            disabled={ocupado}
            aria-busy={ocupado || undefined}
          >
            {ocupado ? 'Procesando…' : esCopiar ? 'Crear copia' : 'Retirar práctica'}
          </button>
        )}
      </div>
    </>}
  </dialog>, document.body)
}

export function PasoPracticas({
  cursoId,
  cursoPublicado = false,
  cursoProtegido = false,
  motivoProteccion = 'No puedes modificar las prácticas de un curso con estudiantes inscritos.',
  reglaEducativaNueva = false,
  reglaPorModelo = false,
  selecciones,
  itemsCatalogo,
  onCambioResumen,
  onCambioSucio,
}: {
  cursoId: string
  cursoPublicado?: boolean
  cursoProtegido?: boolean
  motivoProteccion?: string
  reglaEducativaNueva?: boolean
  reglaPorModelo?: boolean
  selecciones: SeleccionAnatomica[]
  itemsCatalogo: ItemCatalogo[]
  onCambioResumen: (resumen: ResumenPracticas) => void
  onCambioSucio: (sucio: boolean) => void
}) {
  const { notificar } = useNotificaciones()
  const [q, setQ] = useState('')
  const [numero, setNumero] = useState(0)
  const [pagina, setPagina] = useState<Pagina<PracticaCurso> | null>(null)
  const [totalCurso, setTotalCurso] = useState<number | null>(null)
  const [cargando, setCargando] = useState(true)
  const [cargandoDetalle, setCargandoDetalle] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [recarga, setRecarga] = useState(0)
  const [menuId, setMenuId] = useState<string | null>(null)
  const [modal, setModal] = useState<ModalEstado>({ tipo: 'cerrado' })
  const [confirmacion, setConfirmacion] = useState<ConfirmacionEstado>({ tipo: 'ninguna' })
  const [errorConfirmacion, setErrorConfirmacion] = useState('')
  const [pedirNombreEnRetiro, setPedirNombreEnRetiro] = useState(false)
  const [procesandoAccion, setProcesandoAccion] = useState(false)
  const [arrastrandoPracticaId, setArrastrandoPracticaId] = useState<string | null>(null)
  const [sobrePracticaId, setSobrePracticaId] = useState<string | null>(null)
  const menuContenedorRef = useRef<HTMLDivElement | null>(null)

  const porModeloId = useMemo(() => {
    const mapa = new Map<string, ItemCatalogo>()
    for (const item of itemsCatalogo) {
      if (item.modeloId) mapa.set(item.modeloId, item)
    }
    return mapa
  }, [itemsCatalogo])
  const modelosOcupados = new Set((pagina?.items ?? []).map(practica => practica.modeloId).filter(Boolean))
  const seleccionesElegibles = reglaPorModelo
    ? selecciones.filter(seleccion => !modelosOcupados.has(seleccion.modeloId))
    : selecciones

  useEffect(() => {
    if (!menuId) return
    const cerrarClick = (e: MouseEvent) => {
      if (menuContenedorRef.current && !menuContenedorRef.current.contains(e.target as Node)) {
        setMenuId(null)
      }
    }
    const cerrarEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuId(null)
    }
    document.addEventListener('mousedown', cerrarClick)
    document.addEventListener('keydown', cerrarEsc)
    return () => {
      document.removeEventListener('mousedown', cerrarClick)
      document.removeEventListener('keydown', cerrarEsc)
    }
  }, [menuId])

  useEffect(() => {
    let vigente = true
    const texto = q.trim()
    const params = new URLSearchParams({ page: String(numero), size: '20', sort: 'orden,asc' })
    if (texto) params.set('q', texto)

    const temporizador = setTimeout(() => {
      setCargando(true)
      api<Pagina<PracticaCurso>>(`/api/docente/cursos/${cursoId}/practicas?${params}`)
        .then(datos => {
          if (!vigente) return
          setError('')
          if (datos.totalPages > 0 && datos.page >= datos.totalPages) {
            setNumero(datos.totalPages - 1)
            return
          }
          setPagina(datos)
          if (!texto) {
            setTotalCurso(datos.totalElements)
            onCambioResumen({ total: datos.totalElements, cargando: false })
          }
        })
        .catch(fallo => {
          if (!vigente) return
          setError(textoError(fallo))
          if (!texto) {
            onCambioResumen({ total: null, cargando: false })
          }
        })
        .finally(() => {
          if (vigente) setCargando(false)
        })
    }, texto ? 250 : 0)

    return () => {
      vigente = false
      clearTimeout(temporizador)
    }
  }, [cursoId, q, numero, recarga, onCambioResumen])

  const refrescar = useCallback(() => {
    setRecarga(n => n + 1)
    if (q.trim()) {
      api<Pagina<PracticaCurso>>(`/api/docente/cursos/${cursoId}/practicas?page=0&size=1&sort=orden,asc`)
        .then(datos => {
          setTotalCurso(datos.totalElements)
          onCambioResumen({ total: datos.totalElements, cargando: false })
        })
        .catch(() => undefined)
    }
  }, [cursoId, q, onCambioResumen])

  async function abrirDetalle(actividadId: string, destino: 'editor' | 'preview') {
    setMenuId(null)
    setError('')
    setCargandoDetalle(actividadId)
    try {
      const detalle = await api<PracticaCurso>(`/api/docente/cursos/${cursoId}/practicas/${actividadId}`)
      setModal(destino === 'editor' ? { tipo: 'editor', practica: detalle } : { tipo: 'preview', practica: detalle })
    } catch (fallo) {
      setError(textoError(fallo))
    } finally {
      setCargandoDetalle(null)
    }
  }

  async function persistirReordenPracticas(reordenadas: PracticaCurso[]) {
    setMenuId(null)
    setError('')
    try {
      await api<PracticaCurso[]>(`/api/docente/cursos/${cursoId}/practicas/orden`, {
        method: 'PUT',
        body: JSON.stringify({ ids: reordenadas.map(item => item.id) }),
      })
      notificar({ tipo: 'exito', mensaje: 'Orden de prácticas actualizado.' })
      refrescar()
    } catch (fallo) {
      setError(textoError(fallo))
    }
  }

  async function moverOrdenEnCurso(idx: number, delta: -1 | 1) {
    const destino = idx + delta
    if (destino < 0 || destino >= items.length) return
    const reordenadas = [...items]
    const [movida] = reordenadas.splice(idx, 1)
    reordenadas.splice(destino, 0, movida)
    await persistirReordenPracticas(reordenadas)
  }

  function onDragStartPractica(e: DragEvent<HTMLLIElement>, id: string) {
    if (!puedeReordenarPracticas) return
    setArrastrandoPracticaId(id)
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', id)
  }

  function onDropPractica(e: DragEvent<HTMLLIElement>, destinoId: string) {
    e.preventDefault()
    setSobrePracticaId(null)
    if (!puedeReordenarPracticas) {
      setArrastrandoPracticaId(null)
      return
    }
    const origenId = arrastrandoPracticaId || e.dataTransfer.getData('text/plain')
    setArrastrandoPracticaId(null)
    if (!origenId || origenId === destinoId) return
    const origenIdx = items.findIndex(i => i.id === origenId)
    const destinoIdx = items.findIndex(i => i.id === destinoId)
    if (origenIdx < 0 || destinoIdx < 0) return
    const reordenadas = [...items]
    const [movida] = reordenadas.splice(origenIdx, 1)
    reordenadas.splice(destinoIdx, 0, movida)
    void persistirReordenPracticas(reordenadas)
  }

  function abrirGuardarEnBiblioteca(practica: PracticaCurso) {
    setMenuId(null)
    setError('')
    setErrorConfirmacion('')
    setPedirNombreEnRetiro(false)
    setConfirmacion({ tipo: 'biblioteca', practica })
  }

  async function ejecutarConfirmacion(guardarEnBiblioteca = false, tituloNuevo?: string) {
    if (confirmacion.tipo === 'ninguna' || procesandoAccion) return
    const objetivo = confirmacion
    setProcesandoAccion(true)
    setError('')
    setErrorConfirmacion('')
    try {
      if (objetivo.tipo === 'biblioteca') {
        await api<PracticaCurso>(`/api/docente/cursos/${cursoId}/practicas/${objetivo.practica.id}/biblioteca`, {
          method: 'PATCH',
          body: JSON.stringify({ titulo: tituloNuevo ?? objetivo.practica.titulo }),
        })
        setConfirmacion({ tipo: 'ninguna' })
        notificar({ tipo: 'exito', mensaje: 'Actividad guardada en Mi biblioteca.' })
        refrescar()
      } else if (objetivo.tipo === 'copiar') {
        await api<PracticaCurso>(`/api/docente/cursos/${cursoId}/practicas/${objetivo.practica.id}/copiar`, {
          method: 'POST',
          body: JSON.stringify({ guardarEnBiblioteca: false }),
        })
        setConfirmacion({ tipo: 'ninguna' })
        notificar({ tipo: 'exito', mensaje: 'Copia editable creada para este curso.' })
        refrescar()
      } else {
        const esCopiaExclusiva = objetivo.practica.disponibleBiblioteca === false
        const params = new URLSearchParams()
        if (guardarEnBiblioteca) params.set('guardarEnBiblioteca', 'true')
        if (guardarEnBiblioteca && tituloNuevo) params.set('titulo', tituloNuevo)
        const sufijo = params.toString() ? `?${params.toString()}` : ''
        await api(`/api/docente/cursos/${cursoId}/practicas/${objetivo.practica.id}${sufijo}`, { method: 'DELETE' })
        setConfirmacion({ tipo: 'ninguna' })
        setPedirNombreEnRetiro(false)
        notificar({
          tipo: 'exito',
          mensaje: guardarEnBiblioteca
            ? 'Actividad guardada en Mi biblioteca y retirada del curso.'
            : esCopiaExclusiva
              ? 'Copia eliminada del curso.'
              : 'Práctica retirada del curso.',
        })
        refrescar()
      }
    } catch (fallo) {
      if (objetivo.tipo === 'retirar' && guardarEnBiblioteca && fallo instanceof ApiError && fallo.status === 409) {
        setPedirNombreEnRetiro(true)
      }
      setErrorConfirmacion(textoError(fallo))
    } finally {
      setProcesandoAccion(false)
    }
  }

  function cerrarModal() {
    onCambioSucio(false)
    setModal({ tipo: 'cerrado' })
  }

  const hayBusqueda = Boolean(q.trim())
  const cantidadReal = totalCurso ?? pagina?.totalElements ?? 0
  const items = pagina?.items ?? []
  const puedeReordenarPracticas = !reglaEducativaNueva && !hayBusqueda && items.length > 1

  return <div className="cursosFormEtapa practicasPaso" role="region" aria-label="Paso 4: Prácticas del curso">
    <div className="practicasCabeza">
      <div className="practicasCabezaTitulo">
        <span className="practicasCabezaIcono" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 6h11M9 12h11M9 18h11" />
            <circle cx="4.5" cy="6" r="1.2" fill="currentColor" stroke="none" />
            <circle cx="4.5" cy="12" r="1.2" fill="currentColor" stroke="none" />
            <circle cx="4.5" cy="18" r="1.2" fill="currentColor" stroke="none" />
          </svg>
        </span>
        <div className="practicasCabezaTexto">
          <h2>{reglaPorModelo ? 'Prácticas del curso' : reglaEducativaNueva ? 'Práctica del curso' : `Prácticas del curso (${cantidadReal})`}</h2>
        </div>
      </div>

      <div className="practicasControles">
        {!reglaEducativaNueva && (Boolean(totalCurso && totalCurso > 0) || Boolean(q.trim())) && <label className="practicasBuscadorLabel">
          <span className="sr-only">Buscar prácticas del curso</span>
          <svg className="practicasBuscadorIcono" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            type="search"
            value={q}
            onChange={e => { setQ(e.target.value); setNumero(0) }}
            placeholder="Buscar prácticas..."
            aria-label="Buscar prácticas del curso"
          />
        </label>}

        {(!reglaEducativaNueva || (reglaPorModelo ? seleccionesElegibles.length > 0 : totalCurso === 0)) && <button
          type="button"
          className={`docenteBoton cursosFormBotonPrimario practicasBtnCrear${cursoProtegido ? ' accionBloqueadaInfo' : ''}`}
          aria-disabled={cursoProtegido ? 'true' : undefined}
          onClick={() => {
            if (cursoProtegido) {
              notificar({ tipo: 'advertencia', mensaje: motivoProteccion })
              return
            }
            setError(''); setMenuId(null); setModal({ tipo: 'editor', practica: null })
          }}
        >
          <svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d="M10 4.5v11M4.5 10h11" />
          </svg>
          <span>Crear práctica</span>
        </button>}

        {(!reglaEducativaNueva || (reglaPorModelo ? seleccionesElegibles.length > 0 : totalCurso === 0)) && <button
          type="button"
          className={`docenteBoton secundario cursosFormBotonSecundario practicasBtnExistente${cursoProtegido ? ' accionBloqueadaInfo' : ''}`}
          aria-disabled={cursoProtegido ? 'true' : undefined}
          onClick={() => {
            if (cursoProtegido) {
              notificar({ tipo: 'advertencia', mensaje: motivoProteccion })
              return
            }
            setError(''); setMenuId(null); setModal({ tipo: 'existente' })
          }}
        >
          <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 7a2 2 0 0 1 2-2h4.2l2 2H19a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />
          </svg>
          <span>Desde mi biblioteca</span>
        </button>}
      </div>
    </div>

    {error && <p className="docenteAlerta cursosFormAlerta" role="alert">{error}</p>}

    {hayBusqueda && pagina && (
      <div className="practicasBusquedaMeta">
        <span className="materialesFiltroInfo">
          Mostrando {pagina.totalElements} {pagina.totalElements === 1 ? 'coincidencia' : 'coincidencias'}
        </span>
        <button type="button" className="cursosEnlaceBoton" onClick={() => { setQ(''); setNumero(0) }}>
          Limpiar búsqueda
        </button>
      </div>
    )}

    {cargando && !pagina && <p className="docenteCarga" role="status">Cargando prácticas del curso…</p>}

    {pagina && items.length === 0 && (
      <div className="materialesVacio practicasVacio" role="status">
        <p>
          {hayBusqueda
            ? 'Ninguna práctica del curso coincide con tu búsqueda.'
            : reglaEducativaNueva
              ? 'Este curso aún no tiene práctica. Crea una o elige una actividad de tu biblioteca.'
              : 'Aún no has configurado prácticas en este curso. Crea una nueva práctica o añade una actividad existente.'}
        </p>
        {hayBusqueda && (
          <button type="button" className="cursosEnlaceBoton" onClick={() => { setQ(''); setNumero(0) }}>
            Limpiar búsqueda
          </button>
        )}
      </div>
    )}

    {pagina && items.length > 0 && (
      <ul className="practicasGrid">
        {items.map((practica, idx) => {
          const thumb = resolverMiniatura(practica.modeloId, practica.modeloSlug, porModeloId)
          const menuAbierto = menuId === practica.id
          const estaCargando = cargandoDetalle === practica.id
          const esVinculada = practica.origenIncorporacion === 'VINCULADA'
          const motivoNoEditable = cursoProtegido
            ? motivoProteccion
            : practica.compartida
              ? 'Compartida entre varios cursos. Usa «Personalizar para este curso» para crear una copia editable.'
              : !practica.puedeEditar
                ? (practica.tieneIntentos
                    ? 'No editable porque conserva entregas registradas.'
                    : 'Pasa el curso a borrador antes de editar esta práctica.')
                : undefined
          const puedePersonalizar = !cursoProtegido
            && (esVinculada || practica.compartida || (!practica.puedeEditar && practica.tieneIntentos))
            && !(reglaPorModelo && cursoPublicado)
          const motivoNoRetirable = cursoProtegido
            ? motivoProteccion
            : reglaPorModelo && cursoPublicado
              ? 'Pasa el curso a borrador desde Cursos para retirar esta práctica.'
              : reglaPorModelo && practica.tieneIntentos
                ? 'Conserva intentos registrados y no puede retirarse.'
                : undefined

          return <li
            key={practica.id}
            className={`practicaCard${arrastrandoPracticaId === practica.id ? ' arrastrando' : ''}${sobrePracticaId === practica.id ? ' sobreDrop' : ''}`}
            draggable={puedeReordenarPracticas}
            onDragStart={e => onDragStartPractica(e, practica.id)}
            onDragOver={e => { if (puedeReordenarPracticas) { e.preventDefault(); setSobrePracticaId(practica.id) } }}
            onDragLeave={() => { if (sobrePracticaId === practica.id) setSobrePracticaId(null) }}
            onDrop={e => onDropPractica(e, practica.id)}
            onDragEnd={() => { setArrastrandoPracticaId(null); setSobrePracticaId(null) }}
          >
            {puedeReordenarPracticas && (
              <span className="practicaDragHandle" aria-hidden="true" title="Arrastra para reordenar">⋮⋮</span>
            )}
            <div className="practicaCardThumb" aria-hidden="true">
              <img src={thumb} alt="" draggable="false" />
            </div>

            <div className="practicaCardInfo">
              <h3 className="practicaCardTitulo" title={practica.titulo}>{practica.titulo}</h3>
              <div className="practicaCardBadges">
                <BadgeTipoPractica tipo={practica.tipoPractica} />
                {reglaPorModelo && <span className={`practicaEstadoTag ${practica.cantidadPreguntas === (practica.preguntasObjetivo ?? 20) ? 'completa' : 'borrador'}`}>{practica.cantidadPreguntas === (practica.preguntasObjetivo ?? 20) ? 'Completa' : 'Incompleta'}</span>}
                {practica.compartida && <span className="practicaEstadoTag compartida">Compartida</span>}
              </div>
              <p className="practicaCardMeta">
                <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 6h11M9 12h11M9 18h11" />
                  <circle cx="4.5" cy="6" r="1.2" fill="currentColor" stroke="none" />
                  <circle cx="4.5" cy="12" r="1.2" fill="currentColor" stroke="none" />
                  <circle cx="4.5" cy="18" r="1.2" fill="currentColor" stroke="none" />
                </svg>
                <span>
                  {reglaPorModelo ? `${practica.cantidadPreguntas}/${practica.preguntasObjetivo ?? 20} preguntas` : `${practica.cantidadPreguntas} ${practica.cantidadPreguntas === 1 ? 'pregunta' : 'preguntas'}`}
                  {practica.modeloNombre ? ` · ${practica.modeloNombre}` : ''}
                </span>
              </p>
              {esVinculada && (
                <p className="practicaVinculoNota">Actividad original de Mi biblioteca · solo lectura en este curso.</p>
              )}
            </div>

            <div className="practicaCardAcciones">
              {puedeReordenarPracticas && <div className="practicaOrdenFlechas">
                <button
                  type="button"
                  className="practicaMiniBtn"
                  disabled={idx === 0}
                  aria-label={`Subir orden de ${practica.titulo}`}
                  title="Subir orden"
                  onClick={() => moverOrdenEnCurso(idx, -1)}
                >↑</button>
                <button
                  type="button"
                  className="practicaMiniBtn"
                  disabled={idx === items.length - 1}
                  aria-label={`Bajar orden de ${practica.titulo}`}
                  title="Bajar orden"
                  onClick={() => moverOrdenEnCurso(idx, 1)}
                >↓</button>
              </div>}
              {!esVinculada && <button
                type="button"
                className={`practicaIconBtn${cursoProtegido ? ' accionBloqueadaInfo' : ''}`}
                disabled={!cursoProtegido && (!practica.puedeEditar || practica.compartida || estaCargando)}
                aria-disabled={cursoProtegido ? 'true' : undefined}
                title={motivoNoEditable ?? 'Editar práctica'}
                aria-label={`Editar ${practica.titulo}`}
                onClick={() => {
                  if (cursoProtegido) {
                    notificar({ tipo: 'advertencia', mensaje: motivoProteccion })
                    return
                  }
                  abrirDetalle(practica.id, 'editor')
                }}
              >
                <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5Z" />
                </svg>
              </button>}

              <div
                className="practicaMenuWrap"
                ref={el => { if (menuAbierto) menuContenedorRef.current = el }}
              >
                <button
                  type="button"
                  className="practicaIconBtn"
                  disabled={estaCargando}
                  aria-haspopup="menu"
                  aria-expanded={menuAbierto}
                  aria-label={`Más acciones para ${practica.titulo}`}
                  title="Más acciones"
                  onClick={() => setMenuId(menuAbierto ? null : practica.id)}
                >
                  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="currentColor">
                    <circle cx="12" cy="5.5" r="1.6" />
                    <circle cx="12" cy="12" r="1.6" />
                    <circle cx="12" cy="18.5" r="1.6" />
                  </svg>
                </button>

                {menuAbierto && <div className="practicaMenuContextual" role="menu" aria-label={`Acciones de ${practica.titulo}`}>
                  <button
                    type="button"
                    role="menuitem"
                    className="practicaMenuItem"
                    onClick={() => abrirDetalle(practica.id, 'preview')}
                  >
                    Previsualizar
                  </button>
                  {practica.disponibleBiblioteca === false && <button
                    type="button"
                    role="menuitem"
                    className="practicaMenuItem"
                    onClick={() => abrirGuardarEnBiblioteca(practica)}
                  >
                    Guardar en Mi biblioteca
                  </button>}
                  {puedePersonalizar && <button
                    type="button"
                    role="menuitem"
                    className="practicaMenuItem"
                    onClick={() => { setMenuId(null); setErrorConfirmacion(''); setConfirmacion({ tipo: 'copiar', practica }) }}
                  >
                    Personalizar para este curso
                  </button>}
                  {!reglaPorModelo && items.length > 1 && idx > 0 && <button
                    type="button"
                    role="menuitem"
                    className="practicaMenuItem"
                    onClick={() => moverOrdenEnCurso(idx, -1)}
                  >
                    Subir orden
                  </button>}
                  {!reglaPorModelo && items.length > 1 && idx < items.length - 1 && <button
                    type="button"
                    role="menuitem"
                    className="practicaMenuItem"
                    onClick={() => moverOrdenEnCurso(idx, 1)}
                  >
                    Bajar orden
                  </button>}
                  <hr className="practicaMenuDivisor" />
                  <button
                    type="button"
                    role="menuitem"
                    className={`practicaMenuItem${cursoProtegido ? ' cursosMenuBloqueado' : ''}`}
                    disabled={!cursoProtegido && Boolean(motivoNoRetirable)}
                    aria-disabled={cursoProtegido ? 'true' : undefined}
                    title={motivoNoRetirable}
                    onClick={() => {
                      setMenuId(null)
                      if (cursoProtegido) {
                        notificar({ tipo: 'advertencia', mensaje: motivoProteccion })
                        return
                      }
                      setErrorConfirmacion(''); setPedirNombreEnRetiro(false); setConfirmacion({ tipo: 'retirar', practica })
                    }}
                  >
                    Retirar del curso
                  </button>
                  {motivoNoRetirable && !cursoProtegido && <span className="practicaMenuNota">{motivoNoRetirable}</span>}
                </div>}
              </div>
            </div>
          </li>
        })}
      </ul>
    )}

    {!reglaEducativaNueva && pagina && pagina.totalPages > 1 && (
      <nav className="materialesPaginas" aria-label="Paginación de prácticas">
        <button type="button" className="materialesPaginaBtn" disabled={pagina.page === 0} onClick={() => setNumero(pagina.page - 1)}>Anterior</button>
        <span>Página {pagina.page + 1} de {pagina.totalPages}</span>
        <button type="button" className="materialesPaginaBtn" disabled={pagina.page + 1 >= pagina.totalPages} onClick={() => setNumero(pagina.page + 1)}>Siguiente</button>
      </nav>
    )}

    {modal.tipo === 'editor' && (
      <ModalEditorPractica
        cursoId={cursoId}
        practica={modal.practica}
        selecciones={reglaPorModelo && !modal.practica ? seleccionesElegibles : selecciones}
        porModeloId={porModeloId}
        reglaPorModelo={reglaPorModelo}
        onCerrar={cerrarModal}
        onSucio={onCambioSucio}
        onGuardado={msg => {
          setModal({ tipo: 'cerrado' })
          notificar({ tipo: 'exito', mensaje: msg })
          refrescar()
        }}
      />
    )}

    {modal.tipo === 'existente' && (
      <ModalAnadirExistente
        reglaEducativaNueva={reglaEducativaNueva}
        cursoId={cursoId}
        selecciones={reglaPorModelo ? seleccionesElegibles : selecciones}
        porModeloId={porModeloId}
        onCerrar={cerrarModal}
        onSucio={onCambioSucio}
        onAsociadas={msg => {
          setModal({ tipo: 'cerrado' })
          notificar({ tipo: 'exito', mensaje: msg })
          refrescar()
        }}
      />
    )}

    {modal.tipo === 'preview' && (
      <ModalPrevisualizarPractica
        practica={modal.practica}
        onCerrar={cerrarModal}
      />
    )}

    {confirmacion.tipo !== 'ninguna' && (
      <ModalConfirmarAccion
        key={`${confirmacion.tipo}-${confirmacion.practica.id}`}
        estado={confirmacion}
        ocupado={procesandoAccion}
        errorModal={errorConfirmacion}
        mostrarCampoNombreRetiro={pedirNombreEnRetiro}
        onCancelar={() => { setErrorConfirmacion(''); setPedirNombreEnRetiro(false); setConfirmacion({ tipo: 'ninguna' }) }}
        onConfirmar={ejecutarConfirmacion}
      />
    )}
  </div>
}
