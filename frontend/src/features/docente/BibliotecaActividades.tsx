import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import {
  api,
  ApiError,
  type Actividad,
  type ActividadIn,
  type CatalogoAnatomia,
  type Pagina,
  type Pregunta,
  type TipoPractica,
  type TipoPreguntaFuncional,
} from '../../lib/api'
import ojoImg from '../../assets/catalogo/ojo.png'
import corazonImg from '../../assets/catalogo/corazon.png'
import oidoImg from '../../assets/catalogo/oido.png'
import pulmonesImg from '../../assets/catalogo/pulmones.png'
import craneoImg from '../../assets/catalogo/craneo.png'
import { construirItemsCatalogo, type ItemCatalogo } from './AnatomiaCurso'
import { IconoModalidad } from './preguntas/IconosModalidad'
import { ModalEditorPregunta } from './preguntas/ModalEditorPregunta'
import { ModalSelectorPregunta } from './preguntas/ModalSelectorPregunta'
import { RespuestaPreguntaInteractiva } from './preguntas/RespuestaPreguntaInteractiva'
import {
  borradorAPreguntaMotorIn,
  derivarTipoPracticaDesdePreguntas,
  etiquetaModalidadCorta,
  evaluarVistaPreviaLocal,
  formatearPuntos,
  generarClaveLocal,
  type PreguntaBorrador,
} from './preguntas/motorPreguntas'
import './cursos.css'
import './biblioteca-actividades.css'

type ModalEstado =
  | { tipo: 'cerrado' }
  | { tipo: 'editor'; actividad: Actividad | null }
  | { tipo: 'preview'; actividad: Actividad }

type SubModalPregunta =
  | { tipo: 'cerrado' }
  | { tipo: 'selector' }
  | { tipo: 'editor'; modalidad: TipoPreguntaFuncional; indice: number | null; inicial: PreguntaBorrador | null }

const ETIQUETA_TIPO: Record<TipoPractica, string> = {
  QUIZ: 'Quiz',
  VERDADERO_FALSO: 'Verdadero / Falso',
  MIXTA: 'Mixta',
}

const ETIQUETA_ESTADO: Record<string, string> = {
  BORRADOR: 'Borrador',
  PUBLICADA: 'Publicada',
}

const textoError = (error: unknown) => error instanceof Error ? error.message : 'No se pudo completar la operación.'

function normalizarTipo(valor?: string): TipoPractica {
  if (valor === 'VERDADERO_FALSO' || valor === 'MIXTA') return valor
  return 'QUIZ'
}

function resolverMiniatura(
  modeloId: string | null | undefined,
  modeloSlug: string | null | undefined,
  porModeloId: Map<string, ItemCatalogo>,
): string {
  if (modeloId) {
    const item = porModeloId.get(modeloId)
    if (item?.imagen) return item.imagen
  }
  const slug = (modeloSlug ?? '').toLowerCase()
  if (slug.includes('coraz')) return corazonImg
  if (slug.includes('oido')) return oidoImg
  if (slug.includes('pulm') || slug.includes('respirat')) return pulmonesImg
  if (slug.includes('cran') || slug.includes('oseo')) return craneoImg
  return ojoImg
}

function borradorDesdePreguntaActividad(p: Pregunta, tipoFallback: TipoPractica): PreguntaBorrador {
  const tipo: TipoPreguntaFuncional = p.tipo === 'VERDADERO_FALSO' || (!p.tipo && tipoFallback === 'VERDADERO_FALSO')
    ? 'VERDADERO_FALSO'
    : 'ALTERNATIVAS'
  return {
    id: p.id,
    clave: generarClaveLocal('preg'),
    tipo,
    enunciado: p.enunciado,
    explicacion: p.explicacion ?? '',
    puntos: Number(p.puntos),
    seleccionMultiple: tipo === 'ALTERNATIVAS' && Boolean(p.seleccionMultiple),
    opciones: p.opciones.map(o => ({
      id: o.id,
      clave: generarClaveLocal('op'),
      texto: o.texto,
      correcta: Boolean(o.correcta),
    })),
  }
}

function BadgeTipoActividad({ tipo }: { tipo: TipoPractica }) {
  if (tipo === 'VERDADERO_FALSO') {
    return <span className="bibActTipoBadge vf">
      <IconoModalidad modalidad="VERDADERO_FALSO" size={13} />
      <span>{ETIQUETA_TIPO[tipo]}</span>
    </span>
  }
  if (tipo === 'MIXTA') {
    return <span className="bibActTipoBadge mixta">
      <IconoModalidad modalidad="ALTERNATIVAS" size={13} />
      <span>{ETIQUETA_TIPO[tipo]}</span>
    </span>
  }
  return <span className="bibActTipoBadge quiz">
    <IconoModalidad modalidad="ALTERNATIVAS" size={13} />
    <span>{ETIQUETA_TIPO[tipo]}</span>
  </span>
}

function MenuContextualActividad({
  actividad,
  ocupado,
  abierto,
  onAlternar,
  onCerrar,
  onCambiarPublicacion,
  onEliminar,
}: {
  actividad: Actividad
  ocupado: boolean
  abierto: boolean
  onAlternar: () => void
  onCerrar: () => void
  onCambiarPublicacion: (publicar: boolean) => void
  onEliminar: () => void
}) {
  const contenedor = useRef<HTMLDivElement>(null)
  const esPublicada = actividad.estado === 'PUBLICADA'
  const cantidadPreguntas = actividad.cantidadPreguntas ?? actividad.preguntas.length
  const cursosVinculados = actividad.cantidadCursosVinculados ?? 0
  const bloqueadaEliminar = cursosVinculados > 0 || actividad.puedeEliminar === false
  const sinPreguntasParaPublicar = !esPublicada && cantidadPreguntas === 0

  useEffect(() => {
    if (!abierto) return
    const alClickFuera = (evento: MouseEvent) => {
      if (contenedor.current && !contenedor.current.contains(evento.target as Node)) onCerrar()
    }
    const alTecla = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') onCerrar()
    }
    document.addEventListener('mousedown', alClickFuera)
    document.addEventListener('keydown', alTecla)
    return () => {
      document.removeEventListener('mousedown', alClickFuera)
      document.removeEventListener('keydown', alTecla)
    }
  }, [abierto, onCerrar])

  return <div className="bibActMenuWrap" ref={contenedor}>
    <button
      type="button"
      className="bibActIconoBtn"
      aria-label={`Más acciones para ${actividad.titulo}`}
      aria-haspopup="menu"
      aria-expanded={abierto}
      disabled={ocupado}
      onClick={onAlternar}
      title="Más acciones"
    >
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="currentColor">
        <circle cx="12" cy="5" r="1.8" />
        <circle cx="12" cy="12" r="1.8" />
        <circle cx="12" cy="19" r="1.8" />
      </svg>
    </button>
    {abierto && <div className="bibActMenuLista" role="menu">
      {esPublicada ? (
        <button
          type="button"
          role="menuitem"
          className="bibActMenuItem"
          disabled={ocupado}
          onClick={() => { onCerrar(); onCambiarPublicacion(false) }}
        >
          <span>Volver a borrador</span>
        </button>
      ) : (
        <button
          type="button"
          role="menuitem"
          className="bibActMenuItem"
          disabled={ocupado || sinPreguntasParaPublicar}
          onClick={() => { onCerrar(); onCambiarPublicacion(true) }}
        >
          <span>Publicar</span>
          {sinPreguntasParaPublicar && <small>Requiere al menos 1 pregunta</small>}
        </button>
      )}
      <button
        type="button"
        role="menuitem"
        className="bibActMenuItem peligro"
        disabled={ocupado || bloqueadaEliminar}
        onClick={() => { onCerrar(); onEliminar() }}
      >
        <span>Eliminar</span>
        {bloqueadaEliminar && (
          <small>
            En uso en {cursosVinculados} {cursosVinculados === 1 ? 'curso activo' : 'cursos activos'}
          </small>
        )}
      </button>
    </div>}
  </div>
}

function ModalEditorActividad({
  actividad,
  modelosReales,
  porModeloId,
  onGuardado,
  onCerrar,
}: {
  actividad: Actividad | null
  modelosReales: ItemCatalogo[]
  porModeloId: Map<string, ItemCatalogo>
  onGuardado: (mensaje: string) => void
  onCerrar: () => void
}) {
  const dialogoRef = useRef<HTMLDialogElement>(null)
  const enviandoRef = useRef(false)
  const esEdicion = Boolean(actividad)

  const [titulo, setTitulo] = useState(actividad?.titulo ?? '')
  const [descripcion, setDescripcion] = useState(actividad?.descripcion ?? '')
  const [modeloId, setModeloId] = useState(actividad?.modeloId ?? '')
  const [estructuraIds, setEstructuraIds] = useState<string[]>(
    () => (actividad?.estructuras ?? []).map(e => e.id),
  )
  const [preguntas, setPreguntas] = useState<PreguntaBorrador[]>(() => {
    if (!actividad || actividad.preguntas.length === 0) return []
    const fallback = normalizarTipo(actividad.tipoPractica)
    return actividad.preguntas.map(p => borradorDesdePreguntaActividad(p, fallback))
  })
  const [subModal, setSubModal] = useState<SubModalPregunta>({ tipo: 'cerrado' })
  const [errorSubModal, setErrorSubModal] = useState('')
  const [errores, setErrores] = useState<{ titulo?: string; descripcion?: string; preguntas?: string }>({})
  const [errorGeneral, setErrorGeneral] = useState('')
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    const dialogo = dialogoRef.current
    if (dialogo && !dialogo.open) dialogo.showModal()
    return () => {
      if (dialogo?.open) dialogo.close()
    }
  }, [])

  const modeloActual = modeloId ? porModeloId.get(modeloId) ?? null : null
  const tipoDerivado = useMemo(() => derivarTipoPracticaDesdePreguntas(preguntas), [preguntas])
  const puntajeTotal = useMemo(
    () => preguntas.reduce((acc, p) => acc + Number(p.puntos || 0), 0),
    [preguntas],
  )

  function cambiarModelo(nuevoModeloId: string) {
    setModeloId(nuevoModeloId)
    setEstructuraIds([])
  }

  function alternarEstructura(id: string) {
    setEstructuraIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])
  }

  function moverPregunta(indice: number, delta: -1 | 1) {
    const destino = indice + delta
    if (destino < 0 || destino >= preguntas.length) return
    setPreguntas(prev => {
      const copia = [...prev]
      const [movida] = copia.splice(indice, 1)
      copia.splice(destino, 0, movida)
      return copia
    })
  }

  function quitarPregunta(indice: number) {
    setPreguntas(prev => prev.filter((_, i) => i !== indice))
  }

  function guardarPreguntaDesdeModal(borrador: PreguntaBorrador) {
    const normalizado = borrador.enunciado.trim().toLowerCase()
    const indiceEditando = subModal.tipo === 'editor' ? subModal.indice : null
    const duplicada = preguntas.some(
      (p, idx) => idx !== indiceEditando && p.enunciado.trim().toLowerCase() === normalizado,
    )
    if (duplicada) {
      setErrorSubModal('Ya existe otra pregunta con el mismo enunciado en esta actividad.')
      return
    }
    setErrorSubModal('')
    setPreguntas(prev => {
      if (indiceEditando !== null && indiceEditando >= 0 && indiceEditando < prev.length) {
        return prev.map((p, idx) => (idx === indiceEditando ? borrador : p))
      }
      return [...prev, borrador]
    })
    setErrores(prev => ({ ...prev, preguntas: undefined }))
    setSubModal({ tipo: 'cerrado' })
  }

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (enviandoRef.current) return

    const tituloLimpio = titulo.trim()
    const descLimpia = descripcion.trim()
    const nuevosErrores: { titulo?: string; descripcion?: string; preguntas?: string } = {}
    if (!tituloLimpio) nuevosErrores.titulo = 'Ingresa el título de la actividad.'
    else if (tituloLimpio.length > 200) nuevosErrores.titulo = 'Usa hasta 200 caracteres.'

    if (!descLimpia) nuevosErrores.descripcion = 'Ingresa una descripción o instrucciones.'
    else if (descLimpia.length > 2000) nuevosErrores.descripcion = 'Usa hasta 2000 caracteres.'

    if (preguntas.length === 0) {
      nuevosErrores.preguntas = 'Agrega al menos una pregunta antes de guardar la actividad.'
    } else if (preguntas.length > 20) {
      nuevosErrores.preguntas = 'Una actividad admite hasta 20 preguntas.'
    }

    setErrores(nuevosErrores)
    if (Object.keys(nuevosErrores).length > 0) return

    enviandoRef.current = true
    setEnviando(true)
    setErrorGeneral('')

    const cuerpo: ActividadIn = {
      titulo: tituloLimpio,
      descripcion: descLimpia,
      tipoPractica: tipoDerivado,
      modeloId: modeloId || null,
      estructuraIds: modeloId ? estructuraIds : [],
      version: actividad?.version ?? 0,
      preguntas: preguntas.map(borradorAPreguntaMotorIn),
    }

    try {
      const ruta = actividad ? `/api/docente/actividades/${actividad.id}` : '/api/docente/actividades'
      await api<Actividad>(ruta, {
        method: actividad ? 'PUT' : 'POST',
        body: JSON.stringify(cuerpo),
      })
      onGuardado(esEdicion ? 'Actividad actualizada.' : 'Actividad creada como borrador.')
    } catch (fallo) {
      if (fallo instanceof ApiError && fallo.problema.fieldErrors) {
        const porCampo: { titulo?: string; descripcion?: string; preguntas?: string } = {}
        for (const fe of fallo.problema.fieldErrors) {
          if (fe.field === 'titulo') porCampo.titulo = fe.message
          else if (fe.field === 'descripcion') porCampo.descripcion = fe.message
          else if (fe.field.startsWith('preguntas')) porCampo.preguntas = fe.message
        }
        if (Object.keys(porCampo).length > 0) setErrores(prev => ({ ...prev, ...porCampo }))
      }
      setErrorGeneral(textoError(fallo))
    } finally {
      enviandoRef.current = false
      setEnviando(false)
    }
  }

  return createPortal(<>
    <dialog
      ref={dialogoRef}
      className="cursosDialogo materialesModal practicasModalEditor"
      aria-labelledby="modalEditorActividadTitulo"
      onCancel={e => { e.preventDefault(); if (!enviando) onCerrar() }}
    >
      <div className="materialesModalCabeza">
        <div>
          <h2 id="modalEditorActividadTitulo">{esEdicion ? 'Editar actividad' : 'Nueva actividad'}</h2>
          <p>
            {esEdicion
              ? 'Actualiza los datos, la vinculación anatómica y las preguntas de esta actividad.'
              : 'Crea una actividad reutilizable para tu biblioteca docente y tus cursos.'}
          </p>
        </div>
        <button
          type="button"
          className="materialesModalCerrar"
          onClick={onCerrar}
          disabled={enviando}
          aria-label="Cerrar editor de actividad"
        >×</button>
      </div>

      <form className="practicasEditorForm" onSubmit={enviar} noValidate>
        <div className="practicasEditorScroll">
          <div className="cursosFormCampo">
            <label htmlFor="bib-act-titulo">
              Título <span className="cursosObligatorio" aria-hidden="true">*</span>
            </label>
            <input
              id="bib-act-titulo"
              type="text"
              maxLength={200}
              placeholder="Ej. Partes del ojo humano"
              value={titulo}
              disabled={enviando}
              aria-required="true"
              aria-invalid={Boolean(errores.titulo)}
              onChange={e => setTitulo(e.target.value)}
            />
            {errores.titulo && <small className="cursosFormError" role="alert">{errores.titulo}</small>}
          </div>

          <div className="cursosFormCampo">
            <label htmlFor="bib-act-desc">
              Descripción o instrucciones <span className="cursosObligatorio" aria-hidden="true">*</span>
            </label>
            <textarea
              id="bib-act-desc"
              rows={2}
              maxLength={2000}
              placeholder="Describe qué evaluará esta actividad y cómo deben responder los estudiantes."
              value={descripcion}
              disabled={enviando}
              aria-required="true"
              aria-invalid={Boolean(errores.descripcion)}
              onChange={e => setDescripcion(e.target.value)}
            />
            {errores.descripcion && <small className="cursosFormError" role="alert">{errores.descripcion}</small>}
          </div>

          <div className="cursosFormCampo">
            <label htmlFor="bib-act-modelo">
              Modelo anatómico <span className="materialesOpcional">(opcional)</span>
            </label>
            <select
              id="bib-act-modelo"
              className="materialesSelect"
              value={modeloId}
              disabled={enviando}
              onChange={e => cambiarModelo(e.target.value)}
            >
              <option value="">Sin modelo específico (actividad general)</option>
              {modelosReales.map(m => (
                <option key={m.modeloId ?? m.clave} value={m.modeloId ?? ''}>
                  {m.nombre} · {m.sistema}
                </option>
              ))}
            </select>
          </div>

          {modeloActual && modeloActual.estructuras.length > 0 && (
            <div className="cursosFormCampo">
              <label>
                Estructuras vinculadas <span className="materialesOpcional">(opcional)</span>
              </label>
              <div className="bibActEstructurasChips" role="group" aria-label="Estructuras anatómicas del modelo">
                {modeloActual.estructuras.map(est => {
                  const activa = estructuraIds.includes(est.id)
                  return <button
                    key={est.id}
                    type="button"
                    className={`bibActEstructuraChip${activa ? ' activa' : ''}`}
                    aria-pressed={activa}
                    disabled={enviando}
                    onClick={() => alternarEstructura(est.id)}
                  >
                    {est.nombre}
                  </button>
                })}
              </div>
            </div>
          )}

          <section className="practicasPreguntasSeccion" aria-labelledby="bibActPreguntasTitulo">
            <div className="practicasPreguntasCabeza">
              <div>
                <h3 id="bibActPreguntasTitulo">Preguntas ({preguntas.length}/20)</h3>
                <p>
                  Modalidad derivada: <strong>{ETIQUETA_TIPO[tipoDerivado]}</strong>
                  {preguntas.length > 0 && ` · ${formatearPuntos(puntajeTotal)}`}
                </p>
              </div>
              <button
                type="button"
                className="docenteBoton cursosFormBotonPrimario practicasAgregarPreguntaBtn"
                disabled={enviando || preguntas.length >= 20}
                onClick={() => {
                  setErrorSubModal('')
                  setSubModal({ tipo: 'selector' })
                }}
              >
                + Agregar pregunta
              </button>
            </div>

            {errores.preguntas && <small className="cursosFormError" role="alert">{errores.preguntas}</small>}

            {preguntas.length === 0 ? (
              <div className="examenVacioCaja">
                <p>Aún no has agregado preguntas. Usa «+ Agregar pregunta» para elegir entre Alternativas o Verdadero / Falso.</p>
              </div>
            ) : (
              <ol className="practicasPreguntasLista">
                {preguntas.map((p, idx) => {
                  const tono = p.tipo === 'VERDADERO_FALSO' ? 'cian' : 'violeta'
                  return <li key={p.clave} className="practicaPreguntaItem">
                    <div className="practicaPreguntaInfo">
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
                        >
                          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="m18 15-6-6-6 6" />
                          </svg>
                        </button>
                        <button
                          type="button"
                          className="practicaMiniBtn"
                          disabled={enviando || idx === preguntas.length - 1}
                          onClick={() => moverPregunta(idx, 1)}
                          aria-label={`Bajar pregunta ${idx + 1}`}
                          title="Bajar orden"
                        >
                          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="m6 9 6 6 6-6" />
                          </svg>
                        </button>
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
                      >
                        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M12 20h9" />
                          <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        className="practicaMiniBtn peligro"
                        disabled={enviando}
                        onClick={() => quitarPregunta(idx)}
                        aria-label={`Quitar pregunta ${idx + 1}`}
                        title="Quitar pregunta"
                      >
                        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M3 6h18" />
                          <path d="M8 6V4h8v2" />
                          <path d="M6.5 6 7.5 20h9l1-14" />
                        </svg>
                      </button>
                    </div>
                  </li>
                })}
              </ol>
            )}
          </section>

          {errorGeneral && <p className="docenteAlerta cursosFormAlerta" role="alert">{errorGeneral}</p>}
        </div>

        <div className="cursosAcciones cursosDialogoAcciones materialesModalAcciones practicasEditorPie">
          <button type="button" className="docenteBoton secundario" onClick={onCerrar} disabled={enviando}>
            Cancelar
          </button>
          <button type="submit" className="docenteBoton cursosFormBotonPrimario" disabled={enviando}>
            {enviando ? 'Guardando…' : (esEdicion ? 'Guardar cambios' : 'Guardar borrador')}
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

function ModalPrevisualizarActividad({
  actividad,
  onCerrar,
}: {
  actividad: Actividad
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

  function comprobarPregunta(preguntaId: string, opciones: { clave: string; correcta: boolean }[]) {
    const elegidas = selecciones[preguntaId] ?? []
    if (elegidas.length === 0) return
    setResultados(prev => ({
      ...prev,
      [preguntaId]: evaluarVistaPreviaLocal(opciones, elegidas),
    }))
  }

  const tipoActividad = normalizarTipo(actividad.tipoPractica)
  const estructuras = actividad.estructuras ?? []
  const cursosVinculados = actividad.cantidadCursosVinculados ?? 0

  return createPortal(<dialog
    ref={dialogoRef}
    className="cursosDialogo materialesModal practicasModalPreview"
    aria-labelledby="modalPreviewActividadTitulo"
    onCancel={e => { e.preventDefault(); onCerrar() }}
  >
    <div className="materialesModalCabeza">
      <div>
        <div className="practicaPreviewBadges">
          <BadgeTipoActividad tipo={tipoActividad} />
          <span className="practicaEstadoTag">{ETIQUETA_ESTADO[actividad.estado] ?? actividad.estado}</span>
          {cursosVinculados > 0 && (
            <span className="practicaEstadoTag">
              En {cursosVinculados} {cursosVinculados === 1 ? 'curso activo' : 'cursos activos'}
            </span>
          )}
        </div>
        <h2 id="modalPreviewActividadTitulo">{actividad.titulo}</h2>
        <p>{actividad.descripcion}</p>
      </div>
      <button type="button" className="materialesModalCerrar" onClick={onCerrar} aria-label="Cerrar previsualización">×</button>
    </div>

    {(actividad.modeloNombre || estructuras.length > 0) && <div className="practicaPreviewAnatomia">
      {actividad.modeloNombre && <span><strong>Modelo:</strong> {actividad.modeloNombre}</span>}
      {estructuras.length > 0 && (
        <span><strong>Estructuras:</strong> {estructuras.map(e => e.nombre).join(', ')}</span>
      )}
    </div>}

    <p className="practicaPreviewNota">
      Vista previa interactiva como estudiante. No genera intentos ni calificaciones.
    </p>

    {actividad.preguntas.length === 0 ? (
      <div className="examenVacioCaja">
        <p>Esta actividad aún no tiene preguntas configuradas.</p>
      </div>
    ) : (
      <ol className="practicaPreviewLista">
        {actividad.preguntas.map((p, idx) => {
          const tipoPregunta: TipoPreguntaFuncional = p.tipo === 'VERDADERO_FALSO'
            ? 'VERDADERO_FALSO'
            : 'ALTERNATIVAS'
          const opciones = p.opciones.map(o => ({ clave: o.id, texto: o.texto, correcta: Boolean(o.correcta) }))
          const elegidas = selecciones[p.id] ?? []
          const resultado = resultados[p.id] ?? null
          return <li key={p.id} className="practicaPreviewPreguntaInteractiva">
            <RespuestaPreguntaInteractiva
              idGrupo={`bib-act-prev-${p.id}`}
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
                disabled={elegidas.length === 0}
                onClick={() => comprobarPregunta(p.id, opciones)}
              >
                Comprobar respuesta
              </button>
            </div>
          </li>
        })}
      </ol>
    )}

    <div className="cursosAcciones cursosDialogoAcciones materialesModalAcciones">
      {actividad.preguntas.length > 0 && (
        <button
          type="button"
          className="docenteBoton secundario"
          onClick={() => { setSelecciones({}); setResultados({}) }}
        >
          Reiniciar prueba
        </button>
      )}
      <button type="button" className="docenteBoton secundario" onClick={onCerrar}>Cerrar</button>
    </div>
  </dialog>, document.body)
}

function ModalConfirmarEliminar({
  actividad,
  ocupado,
  onConfirmar,
  onCancelar,
}: {
  actividad: Actividad | null
  ocupado: boolean
  onConfirmar: () => void
  onCancelar: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const abierto = Boolean(actividad)

  useEffect(() => {
    const dialogo = ref.current
    if (!dialogo) return
    if (abierto && !dialogo.open) dialogo.showModal()
    if (!abierto && dialogo.open) dialogo.close()
  }, [abierto])

  return createPortal(<dialog
    ref={ref}
    className="cursosDialogo"
    aria-labelledby="bibActConfirmarEliminarTitulo"
    onCancel={e => { e.preventDefault(); if (!ocupado) onCancelar() }}
  >
    <h2 id="bibActConfirmarEliminarTitulo">Eliminar actividad</h2>
    <p>
      {actividad
        ? `¿Eliminar «${actividad.titulo}»? La actividad dejará de estar disponible en tu biblioteca y no podrá añadirse a nuevos cursos.`
        : ''}
    </p>
    <div className="cursosAcciones cursosDialogoAcciones">
      <button type="button" className="docenteBoton secundario" onClick={onCancelar} disabled={ocupado}>
        Cancelar
      </button>
      <button type="button" className="docenteBoton cursosPeligro" onClick={onConfirmar} disabled={ocupado}>
        {ocupado ? 'Eliminando…' : 'Eliminar'}
      </button>
    </div>
  </dialog>, document.body)
}

export function BibliotecaActividades() {
  const [q, setQ] = useState('')
  const [tipo, setTipo] = useState('')
  const [modeloFiltro, setModeloFiltro] = useState('')
  const [estado, setEstado] = useState('')
  const [orden, setOrden] = useState('actualizadoEn,desc')
  const [numero, setNumero] = useState(0)
  const [recarga, setRecarga] = useState(0)

  const [pagina, setPagina] = useState<Pagina<Actividad> | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')

  const [catalogo, setCatalogo] = useState<CatalogoAnatomia | null>(null)
  const [modal, setModal] = useState<ModalEstado>({ tipo: 'cerrado' })
  const [confirmarEliminar, setConfirmarEliminar] = useState<Actividad | null>(null)
  const [menuAbiertoId, setMenuAbiertoId] = useState<string | null>(null)
  const [ocupadoId, setOcupadoId] = useState<string | null>(null)

  useEffect(() => {
    let vigente = true
    api<CatalogoAnatomia>('/api/docente/catalogo-anatomia')
      .then(datos => { if (vigente) setCatalogo(datos) })
      .catch(() => { /* Si el catálogo falla, el listado sigue operando con respaldo de miniaturas. */ })
    return () => { vigente = false }
  }, [])

  const itemsCatalogo = useMemo(() => construirItemsCatalogo(catalogo), [catalogo])
  const modelosReales = useMemo(
    () => itemsCatalogo.filter(i => i.disponible && i.modeloId !== null),
    [itemsCatalogo],
  )
  const porModeloId = useMemo(() => {
    const mapa = new Map<string, ItemCatalogo>()
    for (const item of modelosReales) {
      if (item.modeloId) mapa.set(item.modeloId, item)
    }
    return mapa
  }, [modelosReales])

  useEffect(() => {
    let vigente = true
    const texto = q.trim()
    const params = new URLSearchParams({ page: String(numero), size: '8', sort: orden })
    if (texto) params.set('q', texto)
    if (tipo) params.set('tipo', tipo)
    if (modeloFiltro) params.set('modeloId', modeloFiltro)
    if (estado) params.set('estado', estado)

    const temporizador = setTimeout(() => {
      setCargando(true)
      api<Pagina<Actividad>>(`/api/docente/actividades?${params}`)
        .then(datos => {
          if (!vigente) return
          setError('')
          if (datos.totalPages > 0 && datos.page >= datos.totalPages) {
            setNumero(datos.totalPages - 1)
          } else {
            setPagina(datos)
          }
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
  }, [q, tipo, modeloFiltro, estado, orden, numero, recarga])

  const recargar = useCallback(() => setRecarga(v => v + 1), [])

  const hayFiltrosActivos = Boolean(q.trim() || tipo || modeloFiltro || estado)

  function limpiarFiltros() {
    setQ('')
    setTipo('')
    setModeloFiltro('')
    setEstado('')
    setNumero(0)
  }

  async function abrirDetalle(actividadId: string, modo: 'editor' | 'preview') {
    setOcupadoId(actividadId)
    setError('')
    try {
      const detalle = await api<Actividad>(`/api/docente/actividades/${actividadId}`)
      setModal({ tipo: modo, actividad: detalle })
    } catch (fallo) {
      setError(textoError(fallo))
    } finally {
      setOcupadoId(null)
    }
  }

  async function cambiarPublicacion(actividad: Actividad, publicar: boolean) {
    setOcupadoId(actividad.id)
    setError('')
    setAviso('')
    try {
      await api<Actividad>(`/api/docente/actividades/${actividad.id}/publicacion`, {
        method: 'PATCH',
        body: JSON.stringify({ version: actividad.version, publicada: publicar }),
      })
      setAviso(publicar ? `«${actividad.titulo}» fue publicada.` : `«${actividad.titulo}» volvió a borrador.`)
      recargar()
    } catch (fallo) {
      setError(textoError(fallo))
    } finally {
      setOcupadoId(null)
    }
  }

  async function ejecutarEliminacion() {
    if (!confirmarEliminar) return
    const objetivo = confirmarEliminar
    setOcupadoId(objetivo.id)
    setError('')
    setAviso('')
    try {
      await api(`/api/docente/actividades/${objetivo.id}`, { method: 'DELETE' })
      setConfirmarEliminar(null)
      setAviso(`«${objetivo.titulo}» fue eliminada.`)
      recargar()
    } catch (fallo) {
      setConfirmarEliminar(null)
      setError(textoError(fallo))
    } finally {
      setOcupadoId(null)
    }
  }

  return <section className="bibActPagina" aria-label="Biblioteca docente de actividades">
    <header className="bibActCabecera">
      <div className="bibActTituloWrap">
        <span className="bibActAcento" aria-hidden="true" />
        <div>
          <h1>Mis actividades</h1>
          <p>Crea y organiza tus actividades educativas.</p>
        </div>
      </div>
      <button
        type="button"
        className="bibActNuevaBtn"
        onClick={() => {
          setError('')
          setAviso('')
          setModal({ tipo: 'editor', actividad: null })
        }}
      >
        <span aria-hidden="true">+</span>
        <span>Nueva actividad</span>
      </button>
    </header>

    <div className="bibActFiltros" role="search" aria-label="Filtros de actividades">
      <label className="bibActCampoFiltro">
        <span>Buscar</span>
        <span className="bibActBuscadorWrap">
          <span className="bibActBuscadorIcono" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
          </span>
          <input
            type="search"
            className="bibActBuscadorInput"
            value={q}
            placeholder="Título de la actividad..."
            onChange={e => { setQ(e.target.value); setNumero(0) }}
          />
        </span>
      </label>

      <label className="bibActCampoFiltro">
        <span>Tipo</span>
        <select
          className="bibActSelect"
          value={tipo}
          onChange={e => { setTipo(e.target.value); setNumero(0) }}
        >
          <option value="">Todos</option>
          <option value="QUIZ">Quiz</option>
          <option value="VERDADERO_FALSO">Verdadero / Falso</option>
          <option value="MIXTA">Mixta</option>
        </select>
      </label>

      <label className="bibActCampoFiltro">
        <span>Modelo anatómico</span>
        <select
          className="bibActSelect"
          value={modeloFiltro}
          onChange={e => { setModeloFiltro(e.target.value); setNumero(0) }}
        >
          <option value="">Todos</option>
          {modelosReales.map(m => (
            <option key={m.modeloId ?? m.clave} value={m.modeloId ?? ''}>
              {m.nombre}
            </option>
          ))}
        </select>
      </label>

      <label className="bibActCampoFiltro">
        <span>Estado</span>
        <select
          className="bibActSelect"
          value={estado}
          onChange={e => { setEstado(e.target.value); setNumero(0) }}
        >
          <option value="">Todos</option>
          <option value="BORRADOR">Borrador</option>
          <option value="PUBLICADA">Publicada</option>
        </select>
      </label>

      <label className="bibActCampoFiltro">
        <span>Orden</span>
        <select
          className="bibActSelect"
          value={orden}
          onChange={e => { setOrden(e.target.value); setNumero(0) }}
        >
          <option value="actualizadoEn,desc">Más recientes</option>
          <option value="titulo,asc">Título A–Z</option>
          <option value="creadoEn,asc">Más antiguas</option>
        </select>
      </label>
    </div>

    {aviso && (
      <div className="bibActAviso" role="status">
        <span>{aviso}</span>
        <button type="button" aria-label="Cerrar aviso" onClick={() => setAviso('')}>×</button>
      </div>
    )}

    {error && (
      <div className="bibActErrorBox" role="alert">
        <span>{error}</span>
        <button type="button" className="bibActReintentarBtn" onClick={recargar}>Reintentar</button>
      </div>
    )}

    {cargando && !pagina ? (
      <div className="bibActGrid" role="status" aria-label="Cargando actividades">
        {Array.from({ length: 4 }, (_, i) => <div key={i} className="bibActSkeletonCard" />)}
      </div>
    ) : pagina && pagina.items.length === 0 ? (
      <div className="bibActEstadoCaja">
        <h2>{hayFiltrosActivos ? 'No encontramos actividades con estos filtros' : 'Aún no tienes actividades creadas'}</h2>
        <p>
          {hayFiltrosActivos
            ? 'Prueba ajustando la búsqueda o limpia los filtros para ver toda tu biblioteca.'
            : 'Crea tu primera actividad educativa y reutilízala en cualquiera de tus cursos.'}
        </p>
        {hayFiltrosActivos ? (
          <button type="button" className="bibActPagBtn" onClick={limpiarFiltros}>Limpiar filtros</button>
        ) : (
          <button
            type="button"
            className="bibActNuevaBtn"
            onClick={() => setModal({ tipo: 'editor', actividad: null })}
          >
            + Nueva actividad
          </button>
        )}
      </div>
    ) : pagina ? (
      <>
        <div className="bibActGrid">
          {pagina.items.map(actividad => {
            const tipoActividad = normalizarTipo(actividad.tipoPractica)
            const cantidadPreguntas = actividad.cantidadPreguntas ?? actividad.preguntas.length
            const esPublicada = actividad.estado === 'PUBLICADA'
            const puedeEditar = actividad.puedeEditar ?? (!esPublicada && !actividad.tieneIntentos)
            const miniatura = resolverMiniatura(actividad.modeloId, actividad.modeloSlug, porModeloId)
            const estaOcupada = ocupadoId === actividad.id
            const menuAbierto = menuAbiertoId === actividad.id
            const motivoBloqueoEditar = esPublicada
              ? 'Vuelve a borrador desde el menú para editar'
              : actividad.tieneIntentos
                ? 'Esta actividad ya tiene entregas registradas y no puede editarse'
                : 'Editar actividad'

            return <article
              key={actividad.id}
              className={`bibActCard${menuAbierto ? ' menuAbierto' : ''}`}
            >
              <div className="bibActThumb">
                <img
                  src={miniatura}
                  alt={actividad.modeloNombre ? `Modelo ${actividad.modeloNombre}` : 'Miniatura anatómica'}
                  draggable="false"
                />
              </div>

              <div className="bibActCentro">
                <h2 className="bibActCardTitulo" title={actividad.titulo}>{actividad.titulo}</h2>
                <div className="bibActMetaFila">
                  <BadgeTipoActividad tipo={tipoActividad} />
                  <span className="bibActSep" aria-hidden="true" />
                  <span className="bibActConteo">
                    {cantidadPreguntas} {cantidadPreguntas === 1 ? 'pregunta' : 'preguntas'}
                  </span>
                </div>
              </div>

              <div className="bibActDerecha">
                <span className={`bibActEstado ${esPublicada ? 'publicada' : 'borrador'}`}>
                  {ETIQUETA_ESTADO[actividad.estado] ?? actividad.estado}
                </span>
                <div className="bibActAcciones">
                  <button
                    type="button"
                    className="bibActIconoBtn"
                    disabled={estaOcupada || !puedeEditar}
                    aria-label={`Editar ${actividad.titulo}`}
                    title={motivoBloqueoEditar}
                    onClick={() => void abrirDetalle(actividad.id, 'editor')}
                  >
                    <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 20h9" />
                      <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className="bibActIconoBtn"
                    disabled={estaOcupada}
                    aria-label={`Previsualizar ${actividad.titulo}`}
                    title="Previsualizar como estudiante"
                    onClick={() => void abrirDetalle(actividad.id, 'preview')}
                  >
                    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12Z" />
                      <circle cx="12" cy="12" r="2.8" />
                    </svg>
                  </button>
                  <MenuContextualActividad
                    actividad={actividad}
                    ocupado={estaOcupada}
                    abierto={menuAbierto}
                    onAlternar={() => setMenuAbiertoId(actual => actual === actividad.id ? null : actividad.id)}
                    onCerrar={() => setMenuAbiertoId(null)}
                    onCambiarPublicacion={publicar => void cambiarPublicacion(actividad, publicar)}
                    onEliminar={() => setConfirmarEliminar(actividad)}
                  />
                </div>
              </div>
            </article>
          })}
        </div>

        {pagina.totalPages > 1 && (
          <nav className="bibActPaginacion" aria-label="Paginación de actividades">
            <span className="bibActPaginacionInfo">
              Mostrando {pagina.items.length} de {pagina.totalElements} actividades
            </span>
            <div className="bibActPaginacionBotones">
              <button
                type="button"
                className="bibActPagBtn"
                disabled={pagina.page === 0 || cargando}
                onClick={() => setNumero(pagina.page - 1)}
              >
                Anterior
              </button>
              <span className="bibActPagActual">
                Página {pagina.page + 1} de {pagina.totalPages}
              </span>
              <button
                type="button"
                className="bibActPagBtn"
                disabled={pagina.page + 1 >= pagina.totalPages || cargando}
                onClick={() => setNumero(pagina.page + 1)}
              >
                Siguiente
              </button>
            </div>
          </nav>
        )}
      </>
    ) : null}

    {modal.tipo === 'editor' && (
      <ModalEditorActividad
        actividad={modal.actividad}
        modelosReales={modelosReales}
        porModeloId={porModeloId}
        onCerrar={() => setModal({ tipo: 'cerrado' })}
        onGuardado={mensajeExito => {
          setModal({ tipo: 'cerrado' })
          setAviso(mensajeExito)
          recargar()
        }}
      />
    )}

    {modal.tipo === 'preview' && (
      <ModalPrevisualizarActividad
        actividad={modal.actividad}
        onCerrar={() => setModal({ tipo: 'cerrado' })}
      />
    )}

    <ModalConfirmarEliminar
      actividad={confirmarEliminar}
      ocupado={Boolean(confirmarEliminar && ocupadoId === confirmarEliminar.id)}
      onCancelar={() => setConfirmarEliminar(null)}
      onConfirmar={() => void ejecutarEliminacion()}
    />
  </section>
}
