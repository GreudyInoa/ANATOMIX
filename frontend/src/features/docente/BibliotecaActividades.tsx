import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import {
  api,
  ApiError,
  type Actividad,
  type ActividadCursosAsociados,
  type ActividadIn,
  type AdminCatalogo,
  type CatalogoAnatomia,
  type Pagina,
  type Pregunta,
  type TipoPractica,
  type TipoPreguntaFuncional,
} from '../../lib/api'
import { textoError } from '../../lib/errores'
import ojoImg from '../../assets/catalogo/ojo.webp'
import corazonImg from '../../assets/catalogo/corazon.webp'
import oidoImg from '../../assets/catalogo/oido.webp'
import pulmonesImg from '../../assets/catalogo/pulmones.webp'
import craneoImg from '../../assets/catalogo/craneo.webp'
import { useNotificaciones } from '../../components/Notificaciones'
import { construirItemsCatalogo, type ItemCatalogo } from './AnatomiaCurso'
import { EncabezadoDocente } from './DocenteUI'
import { IconoModalidad } from './preguntas/IconosModalidad'
import { ModalEditorPregunta } from './preguntas/ModalEditorPregunta'
import { ModalSelectorPregunta } from './preguntas/ModalSelectorPregunta'
import { PrevisualizacionActividad } from './PrevisualizacionActividad'
import {
  borradorAPreguntaMotorIn,
  derivarTipoPracticaDesdePreguntas,
  etiquetaModalidadCorta,
  formatearPuntos,
  generarClaveLocal,
  type PreguntaBorrador,
} from './preguntas/motorPreguntas'
import './cursos.css'
import './editor-curso-079.css'
import './biblioteca-actividades.css'

const MAX_PREGUNTAS = 20

type ModalEstado =
  | { tipo: 'cerrado' }
  | { tipo: 'editor'; actividad: Actividad | null }
  | { tipo: 'preview'; actividad: Actividad }

type SubModalPregunta =
  | { tipo: 'cerrado' }
  | { tipo: 'selector' }
  | { tipo: 'editor'; modalidad: TipoPreguntaFuncional; indice: number | null; inicial: PreguntaBorrador | null }

const ETIQUETA_MODALIDAD: Record<TipoPractica, string> = {
  QUIZ: 'Alternativas',
  VERDADERO_FALSO: 'Verdadero / Falso',
  MIXTA: 'Mixta',
}

const ETIQUETA_ESTADO: Record<string, string> = {
  BORRADOR: 'Borrador',
  PUBLICADA: 'Publicada',
  ARCHIVADA: 'Archivada',
}

function normalizarTipo(valor?: string): TipoPractica {
  if (valor === 'VERDADERO_FALSO' || valor === 'MIXTA') return valor
  return 'QUIZ'
}

function etiquetaCursos(cantidad: number): string {
  if (cantidad <= 0) return 'Sin vincular'
  return cantidad === 1 ? '1 curso' : `${cantidad} cursos`
}

function resolverMiniatura(
  modeloId: string | null | undefined,
  modeloSlug: string | null | undefined,
  porModeloId: Map<string, ItemCatalogo>,
): string | null {
  if (!modeloId && !modeloSlug) return null
  if (modeloId) {
    const item = porModeloId.get(modeloId)
    if (item?.imagen) return item.imagen
  }
  const slug = (modeloSlug ?? '').toLowerCase()
  if (slug.includes('ojo') || slug.includes('ocular')) return ojoImg
  if (slug.includes('coraz')) return corazonImg
  if (slug.includes('oido')) return oidoImg
  if (slug.includes('pulm') || slug.includes('respirat')) return pulmonesImg
  if (slug.includes('cran') || slug.includes('oseo')) return craneoImg
  return null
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

function BadgeModalidad({ tipo }: { tipo: TipoPractica }) {
  const clase = tipo === 'VERDADERO_FALSO' ? 'vf' : tipo === 'MIXTA' ? 'mixta' : 'quiz'
  return <span className={`bibActTipoBadge ${clase}`}>
    <IconoModalidad modalidad={tipo === 'VERDADERO_FALSO' ? 'VERDADERO_FALSO' : 'ALTERNATIVAS'} size={13} />
    <span>{ETIQUETA_MODALIDAD[tipo]}</span>
  </span>
}

function IconoLibro() {
  return <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2 4h6a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H2Z" />
    <path d="M22 4h-6a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h7Z" />
  </svg>
}

function MenuContextualActividad({
  actividad,
  ocupado,
  abierto,
  arriba,
  onAlternar,
  onCerrar,
  onCambiarPublicacion,
  esAdmin,
  onCambiarEstado,
  onEliminar,
}: {
  actividad: Actividad
  ocupado: boolean
  abierto: boolean
  arriba: boolean
  onAlternar: () => void
  onCerrar: () => void
  onCambiarPublicacion: (publicar: boolean) => void
  esAdmin: boolean
  onCambiarEstado: (accion: 'ARCHIVAR' | 'RESTAURAR') => void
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
    {abierto && <div className={`bibActMenuLista${arriba ? ' arriba' : ''}`} role="menu">
      {actividad.estado === 'ARCHIVADA' && esAdmin ? (
        <button type="button" role="menuitem" className="bibActMenuItem" disabled={ocupado}
          onClick={() => { onCerrar(); onCambiarEstado('RESTAURAR') }}>Restaurar a borrador</button>
      ) : esPublicada ? (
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
      {esAdmin && actividad.estado !== 'ARCHIVADA' && <button type="button" role="menuitem" className="bibActMenuItem"
        disabled={ocupado} onClick={() => { onCerrar(); onCambiarEstado('ARCHIVAR') }}>Archivar</button>}
      <button
        type="button"
        role="menuitem"
        className="bibActMenuItem peligro"
        disabled={ocupado || (esAdmin && bloqueadaEliminar)}
        onClick={() => { onCerrar(); onEliminar() }}
      >
        <span>Eliminar</span>
        {bloqueadaEliminar && (
          <small>
            {cursosVinculados > 0
              ? `En uso en ${cursosVinculados} ${cursosVinculados === 1 ? 'curso' : 'cursos'}`
              : 'Con historial protegido'}
          </small>
        )}
      </button>
    </div>}
  </div>
}

function ModalEditorActividad({
  actividad,
  rutaBase,
  modelosReales,
  porModeloId,
  onGuardado,
  onCerrar,
}: {
  actividad: Actividad | null
  rutaBase: string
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

  const tipoDerivado = useMemo(() => derivarTipoPracticaDesdePreguntas(preguntas), [preguntas])
  const puntajeTotal = useMemo(
    () => preguntas.reduce((acc, p) => acc + Number(p.puntos || 0), 0),
    [preguntas],
  )
  const modeloConocido = !modeloId || porModeloId.has(modeloId)

  function cambiarModelo(nuevoModeloId: string) {
    setModeloId(nuevoModeloId)
    setEstructuraIds([])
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

    if (preguntas.length > MAX_PREGUNTAS) {
      nuevosErrores.preguntas = `Una actividad admite hasta ${MAX_PREGUNTAS} preguntas.`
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
      const ruta = actividad ? `${rutaBase}/${actividad.id}` : rutaBase
      await api<Actividad>(ruta, {
        method: actividad ? 'PUT' : 'POST',
        body: JSON.stringify(cuerpo),
      })
      onGuardado(esEdicion ? 'Cambios guardados.' : 'Actividad creada.')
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

  const limiteAlcanzado = preguntas.length >= MAX_PREGUNTAS

  return createPortal(<>
    <dialog
      ref={dialogoRef}
      className="cursosDialogo materialesModal practicasModalEditor editorCurso079"
      aria-labelledby="modalEditorActividadTitulo"
      onCancel={e => {
        e.preventDefault()
        if (subModal.tipo === 'cerrado' && !enviandoRef.current) onCerrar()
      }}
    >
      <div className="materialesModalCabeza">
        <div>
          <h2 id="modalEditorActividadTitulo">{esEdicion ? 'Editar actividad' : 'Nueva actividad'}</h2>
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
          <div className="practicasFormGridSimple">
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

            <div className="practicasTipoResumenBox" aria-label="Modalidad calculada">
              <span className="practicasTipoResumenLabel">Modalidad</span>
              <BadgeModalidad tipo={tipoDerivado} />
            </div>
          </div>

          <div className="cursosFormCampo">
            <label htmlFor="bib-act-desc">
              Descripción o instrucciones <span className="cursosObligatorio" aria-hidden="true">*</span>
            </label>
            <textarea
              id="bib-act-desc"
              rows={2}
              maxLength={2000}
              placeholder="Explica qué evaluará esta actividad y cómo deben responder."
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
              className="materialesSelect axSelectControl"
              value={modeloId}
              disabled={enviando}
              onChange={e => cambiarModelo(e.target.value)}
            >
              <option value="">General (sin modelo anatómico)</option>
              {!modeloConocido && <option value={modeloId}>{actividad?.modeloNombre ?? 'Modelo asociado previamente'}</option>}
              {modelosReales.map(m => (
                <option key={m.modeloId ?? m.clave} value={m.modeloId ?? ''}>{m.nombre}</option>
              ))}
            </select>
            {modeloId && estructuraIds.length > 0 && (
              <small className="bibActNotaEstructuras">
                Se conservan {estructuraIds.length} {estructuraIds.length === 1 ? 'estructura vinculada' : 'estructuras vinculadas'} de la versión anterior.
              </small>
            )}
          </div>

          <section className="practicasPreguntasSeccion" aria-label="Preguntas de la actividad">
            <div className="practicasPreguntasCabeza">
              <div className="practicasPreguntasTituloWrap">
                <h3>Preguntas ({preguntas.length}/{MAX_PREGUNTAS})</h3>
                {preguntas.length > 0 && <span className="examenPuntajePill">{formatearPuntos(puntajeTotal)}</span>}
              </div>
              <button
                type="button"
                className="docenteBoton cursosFormBotonPrimario practicasAgregarPreguntaBtn"
                disabled={enviando || limiteAlcanzado}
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
              <div className="materialesVacio practicasPreguntasVacio" role="status">
                <p>Aún no hay preguntas. Puedes guardar un borrador y completarlo después.</p>
              </div>
            ) : (
              <ol className="practicasPreguntasLista">
                {preguntas.map((p, idx) => {
                  const tono = p.tipo === 'VERDADERO_FALSO' ? 'cian' : 'violeta'
                  return <li key={p.clave} className="examenPreguntaFila practicaPreguntaCompacta">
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
          <button type="button" className="docenteBoton secundario" onClick={onCerrar} disabled={enviando}>
            Cancelar
          </button>
          <button type="submit" className="docenteBoton cursosFormBotonPrimario" disabled={enviando}>
            {enviando ? 'Guardando…' : (esEdicion ? 'Guardar cambios' : 'Guardar actividad')}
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

const ETIQUETA_ESTADO_CURSO: Record<string, string> = {
  BORRADOR: 'Borrador',
  PUBLICADO: 'Publicado',
  ELIMINADO: 'En papelera',
}

function ModalEliminacionBloqueada({
  actividad,
  asociados,
  onCerrar,
}: {
  actividad: Actividad | null
  asociados: ActividadCursosAsociados | null
  onCerrar: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const abierto = Boolean(actividad && asociados)

  useEffect(() => {
    const dialogo = ref.current
    if (!dialogo) return
    if (abierto && !dialogo.open) dialogo.showModal()
    if (!abierto && dialogo.open) dialogo.close()
  }, [abierto])

  const cantidadCursos = asociados?.totalCursos ?? 0
  const soloHistorial = Boolean(asociados && cantidadCursos === 0 && asociados.conResultados)

  return createPortal(<dialog
    ref={ref}
    className="cursosDialogo editorCurso079 axDocModal"
    aria-labelledby="bibActBloqueadaEliminarTitulo"
    onCancel={e => { e.preventDefault(); onCerrar() }}
  >
    <div className="axDocModalTop">
      <span className="axDocModalIcono ambar" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <rect x="5" y="11" width="14" height="10" rx="2.5" />
          <path d="M8 11V7.5a4 4 0 0 1 8 0V11" />
        </svg>
      </span>
      <button type="button" className="axDocModalCerrar" onClick={onCerrar} aria-label="Cerrar ventana">×</button>
    </div>

    <h2 id="bibActBloqueadaEliminarTitulo" className="axDocModalTitulo">
      {soloHistorial ? 'Historial académico protegido' : 'Actividad en uso'}
    </h2>

    {actividad && asociados && <>
      {cantidadCursos > 0 && (
        <p className="axDocModalMensaje">
          No puedes eliminar esta actividad mientras esté vinculada a{' '}
          {cantidadCursos === 1 ? 'un curso.' : `${cantidadCursos} cursos.`}
        </p>
      )}

      {soloHistorial && (
        <p className="axDocModalMensaje">
          Esta actividad conserva entregas o resultados académicos registrados y no puede eliminarse.
        </p>
      )}

      <div className="axDocModalBloque">
        <span className="axDocModalRecursoEtiqueta">Actividad</span>
        <strong className="axDocModalRecursoNombre">{actividad.titulo}</strong>
      </div>

      {cantidadCursos > 0 && asociados.cursos.length > 0 && (
        <div className="axDocModalBloque">
          <span className="axDocModalRecursoEtiqueta">
            {cantidadCursos === 1 ? 'Curso vinculado' : 'Cursos vinculados'}
          </span>
          <ul className="axDocModalCursosLista" aria-label={cantidadCursos === 1 ? 'Curso vinculado' : 'Cursos vinculados'}>
            {asociados.cursos.map(curso => (
              <li key={curso.id} className="axDocModalCursoItem">
                <span className="axDocModalCursoIcono" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M22 10 12 5 2 10l10 5 10-5Z" />
                    <path d="M6 12v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5" />
                  </svg>
                </span>
                <div className="axDocModalCursoInfo">
                  <strong>{curso.nombre}</strong>
                  <small>{ETIQUETA_ESTADO_CURSO[curso.estado] ?? curso.estado}</small>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {asociados.cursosNoVisibles > 0 && (
        <p className="axDocModalNota">
          También está asociada a {asociados.cursosNoVisibles}{' '}
          {asociados.cursosNoVisibles === 1 ? 'otro curso' : 'otros cursos'} sin acceso de consulta.
        </p>
      )}

      {cantidadCursos > 0 && (
        <p className="axDocModalMensaje">
          Retira primero la actividad {cantidadCursos === 1 ? 'del curso' : 'de los cursos asociados'} para poder eliminarla, si las reglas académicas lo permiten.
        </p>
      )}

      {cantidadCursos > 0 && asociados.conResultados && (
        <p className="axDocModalNota ambar">
          Además, conserva entregas registradas y está protegida para preservar el historial académico.
        </p>
      )}
    </>}

    <hr className="axDocModalDivisor" />
    <div className="axDocModalAcciones">
      <button type="button" className="docenteBoton cursosFormBotonPrimario" onClick={onCerrar}>
        Entendido
      </button>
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
    className="cursosDialogo editorCurso079 axDocModal"
    aria-labelledby="bibActConfirmarEliminarTitulo"
    onCancel={e => { e.preventDefault(); if (!ocupado) onCancelar() }}
  >
    <div className="axDocModalTop">
      <span className="axDocModalIcono peligro" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 6h18" />
          <path d="M8 6V4h8v2" />
          <path d="M6.5 6 7.5 20h9l1-14" />
        </svg>
      </span>
      <button type="button" className="axDocModalCerrar" onClick={onCancelar} disabled={ocupado} aria-label="Cerrar ventana">×</button>
    </div>

    <h2 id="bibActConfirmarEliminarTitulo" className="axDocModalTitulo">Eliminar actividad</h2>

    {actividad && (
      <div className="axDocModalRecurso">
        <span className="axDocModalRecursoEtiqueta">Actividad</span>
        <strong className="axDocModalRecursoNombre">{actividad.titulo}</strong>
      </div>
    )}

    <p className="axDocModalMensaje">
      Dejará de estar disponible en Mi biblioteca y no podrá añadirse a nuevos cursos.
    </p>

    <hr className="axDocModalDivisor" />
    <div className="axDocModalAcciones">
      <button type="button" className="docenteBoton secundario" onClick={onCancelar} disabled={ocupado}>
        Cancelar
      </button>
      <button
        type="button"
        className="docenteBoton cursosPeligro"
        onClick={onConfirmar}
        disabled={ocupado}
        aria-busy={ocupado || undefined}
      >
        {ocupado ? 'Eliminando…' : 'Eliminar'}
      </button>
    </div>
  </dialog>, document.body)
}

export function BibliotecaActividades({ ambito = 'docente' }: { ambito?: 'docente' | 'admin' }) {
  const esAdmin = ambito === 'admin'
  const rutaBase = esAdmin ? '/api/admin/actividades' : '/api/docente/actividades'
  const { notificar } = useNotificaciones()
  const [q, setQ] = useState('')
  const [modeloFiltro, setModeloFiltro] = useState('')
  const [estado, setEstado] = useState('')
  const [orden, setOrden] = useState('actualizadoEn,desc')
  const [numero, setNumero] = useState(0)
  const [recarga, setRecarga] = useState(0)

  const [pagina, setPagina] = useState<Pagina<Actividad> | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  const [catalogo, setCatalogo] = useState<CatalogoAnatomia | null>(null)
  const [modal, setModal] = useState<ModalEstado>({ tipo: 'cerrado' })
  const [confirmarEliminar, setConfirmarEliminar] = useState<Actividad | null>(null)
  const [bloqueoEliminar, setBloqueoEliminar] = useState<{
    actividad: Actividad
    asociados: ActividadCursosAsociados
  } | null>(null)
  const [menuAbiertoId, setMenuAbiertoId] = useState<string | null>(null)
  const [ocupadoId, setOcupadoId] = useState<string | null>(null)

  useEffect(() => {
    let vigente = true
    const consulta = esAdmin
      ? api<AdminCatalogo>('/api/admin/catalogo').then(datos => ({ unidades: datos.unidades.map(unidad => ({
        id: unidad.id, nombre: unidad.nombre, slug: unidad.slug,
        modelos: unidad.modelos.map(modelo => ({ ...modelo, revision: modelo.versionActivo })),
      })) } satisfies CatalogoAnatomia))
      : api<CatalogoAnatomia>('/api/docente/catalogo-anatomia')
    consulta.then(datos => { if (vigente) setCatalogo(datos) })
      .catch(() => { /* Si el catálogo falla, el listado sigue operando con respaldo de miniaturas. */ })
    return () => { vigente = false }
  }, [esAdmin])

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
    if (!esAdmin && modeloFiltro) params.set('modeloId', modeloFiltro)
    if (esAdmin && estado) params.set('estado', estado)

    const temporizador = setTimeout(() => {
      setCargando(true)
      api<Pagina<Actividad>>(`${rutaBase}?${params}`)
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
  }, [q, modeloFiltro, estado, orden, numero, recarga, esAdmin, rutaBase])

  const recargar = useCallback(() => setRecarga(v => v + 1), [])
  const cerrarMenu = useCallback(() => setMenuAbiertoId(null), [])

  const hayFiltrosActivos = Boolean(q.trim() || modeloFiltro || (esAdmin && estado))

  function limpiarFiltros() {
    setQ('')
    setModeloFiltro('')
    setEstado('')
    setNumero(0)
  }

  async function abrirDetalle(actividadId: string, modo: 'editor' | 'preview') {
    setOcupadoId(actividadId)
    setError('')
    try {
      const detalle = await api<Actividad>(`${rutaBase}/${actividadId}`)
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
    try {
      await api<Actividad>(`${rutaBase}/${actividad.id}/${esAdmin ? 'estado' : 'publicacion'}`, {
        method: 'PATCH',
        body: JSON.stringify(esAdmin
          ? { version: actividad.version, accion: publicar ? 'PUBLICAR' : 'BORRADOR' }
          : { version: actividad.version, publicada: publicar }),
      })
      notificar({ tipo: 'exito', mensaje: publicar ? 'Actividad publicada.' : 'Actividad vuelta a borrador.' })
      recargar()
    } catch (fallo) {
      setError(textoError(fallo))
    } finally {
      setOcupadoId(null)
    }
  }

  async function cambiarEstadoAdmin(actividad: Actividad, accion: 'ARCHIVAR' | 'RESTAURAR') {
    setOcupadoId(actividad.id)
    setError('')
    try {
      await api(`${rutaBase}/${actividad.id}/estado`, {
        method: 'PATCH', body: JSON.stringify({ version: actividad.version, accion }),
      })
      notificar({ tipo: 'exito', mensaje: accion === 'ARCHIVAR' ? 'Actividad archivada.' : 'Actividad restaurada.' })
      recargar()
    } catch (fallo) {
      setError(textoError(fallo))
    } finally {
      setOcupadoId(null)
    }
  }

  async function solicitarEliminacion(actividad: Actividad) {
    setError('')
    if (esAdmin) {
      setConfirmarEliminar(actividad)
      return
    }
    setOcupadoId(actividad.id)
    try {
      const asociados = await api<ActividadCursosAsociados>(`${rutaBase}/${actividad.id}/cursos-asociados`)
      if (asociados.totalCursos > 0 || asociados.conResultados) {
        setBloqueoEliminar({ actividad, asociados })
      } else {
        setConfirmarEliminar(actividad)
      }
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
    try {
      await api(`${rutaBase}/${objetivo.id}`, { method: 'DELETE' })
      setConfirmarEliminar(null)
      notificar({ tipo: 'exito', mensaje: 'Actividad eliminada.' })
      recargar()
    } catch (fallo) {
      setConfirmarEliminar(null)
      setError(textoError(fallo))
    } finally {
      setOcupadoId(null)
    }
  }

  const items = pagina?.items ?? []

  return <section className="bibActPagina" aria-label={esAdmin ? 'Actividades generales' : 'Mi biblioteca de actividades'}>
    <EncabezadoDocente
      titulo={esAdmin ? 'Actividades generales' : 'Mi biblioteca'}
      descripcion={esAdmin ? 'Crea y organiza tus actividades educativas.' : 'Crea, organiza y reutiliza tus actividades educativas'}
      accion={<button
        type="button"
        className="bibActNuevaBtn"
        onClick={() => {
          setError('')
          setModal({ tipo: 'editor', actividad: null })
        }}
      >
        <span aria-hidden="true">+</span>
        <span>Nueva actividad</span>
      </button>}
    />

    <div className="bibActFiltros" role="search" aria-label="Filtros de actividades">
      <label className="bibActCampoFiltro bibActCampoBuscar">
        <span className="bibActSoloLector">Buscar actividad</span>
        <span className="bibActBuscadorWrap">
          <span className="bibActBuscadorIcono" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
          </span>
          <input
            type="search"
            className="bibActBuscadorInput"
            value={q}
            placeholder="Buscar actividad..."
            onChange={e => { setQ(e.target.value); setNumero(0) }}
          />
        </span>
      </label>

      {!esAdmin && <label className="bibActCampoFiltro">
        <span>Modelo anatómico</span>
        <select
          className="bibActSelect"
          value={modeloFiltro}
          onChange={e => { setModeloFiltro(e.target.value); setNumero(0) }}
        >
          <option value="">Todos</option>
          {modelosReales.map(m => (
            <option key={m.modeloId ?? m.clave} value={m.modeloId ?? ''}>{m.nombre}</option>
          ))}
        </select>
      </label>}

      {esAdmin && <label className="bibActCampoFiltro">
        <span>Estado</span>
        <select
          className="bibActSelect"
          value={estado}
          onChange={e => { setEstado(e.target.value); setNumero(0) }}
        >
          <option value="">Todos</option>
          <option value="BORRADOR">Borrador</option>
          <option value="PUBLICADA">Publicada</option>
          <option value="ARCHIVADA">Archivada</option>
        </select>
      </label>}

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

    {error && (
      <div className="bibActErrorBox" role="alert">
        <span>{error}</span>
        <button type="button" className="bibActReintentarBtn" onClick={recargar}>Reintentar</button>
      </div>
    )}

    {cargando && !pagina ? (
      <div className="bibActCargando" role="status" aria-label="Cargando actividades">
        {Array.from({ length: 3 }, (_, i) => <div key={i} className="bibActSkeletonFila" />)}
      </div>
    ) : pagina && items.length === 0 ? (
      <div className="bibActEstadoCaja">
        <h2>{hayFiltrosActivos ? 'No encontramos actividades con estos filtros' : 'Aún no tienes actividades'}</h2>
        <p>
          {hayFiltrosActivos
            ? 'Ajusta la búsqueda o limpia los filtros para ver toda tu biblioteca.'
            : 'Usa «Nueva actividad» para crear la primera y reutilizarla en tus cursos.'}
        </p>
        {hayFiltrosActivos && (
          <button type="button" className="bibActPagBtn" onClick={limpiarFiltros}>Limpiar filtros</button>
        )}
      </div>
    ) : pagina ? (
      <>
        <div className="bibActTablaWrap">
          <table className={`bibActTabla${esAdmin ? ' conEstado' : ''}`}>
            <caption className="bibActSoloLector">Actividades de tu biblioteca</caption>
            <colgroup>
              <col className="colActividad" />
              <col className="colModelo" />
              <col className="colPreguntas" />
              <col className="colCursos" />
              {esAdmin && <col className="colEstado" />}
              <col className="colAcciones" />
            </colgroup>
            <thead>
              <tr>
                <th scope="col">Actividad</th>
                <th scope="col">Modelo anatómico</th>
                <th scope="col">Preguntas</th>
                <th scope="col">Cursos</th>
                {esAdmin && <th scope="col">Estado</th>}
                <th scope="col" className="celdaAcciones">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {items.map((actividad, idx) => {
                const tipoActividad = normalizarTipo(actividad.tipoPractica)
                const cantidadPreguntas = actividad.cantidadPreguntas ?? actividad.preguntas.length
                const cursosVinculados = actividad.cantidadCursosVinculados ?? 0
                const esPublicada = actividad.estado === 'PUBLICADA'
                const vinculadaACursos = !esAdmin && cursosVinculados > 0
                const puedeEditar = esAdmin
                  ? (actividad.puedeEditar ?? (!esPublicada && !actividad.tieneIntentos))
                  : (actividad.puedeEditar ?? (!actividad.tieneIntentos && cursosVinculados === 0))
                const miniatura = resolverMiniatura(actividad.modeloId, actividad.modeloSlug, porModeloId)
                const estaOcupada = ocupadoId === actividad.id
                const menuAbierto = menuAbiertoId === actividad.id
                const motivoEditar = vinculadaACursos
                  ? 'Esta actividad está vinculada a cursos y no puede editarse desde Mi biblioteca.'
                  : actividad.tieneIntentos
                    ? 'Esta actividad conserva entregas o resultados académicos y no puede editarse.'
                    : esAdmin && esPublicada
                      ? 'Vuelve a borrador desde el menú para editar.'
                      : !puedeEditar
                        ? 'Esta actividad está vinculada a cursos y no puede editarse desde Mi biblioteca.'
                        : 'Editar actividad'
                const motivoEliminar = cursosVinculados > 0
                  ? `En uso en ${etiquetaCursos(cursosVinculados)}; consulta los cursos asociados`
                  : actividad.puedeEliminar === false
                    ? 'Conserva historial académico protegido'
                    : 'Eliminar actividad'
                const claseEstado = esPublicada ? 'publicada' : actividad.estado === 'ARCHIVADA' ? 'archivada' : 'borrador'

                return <tr key={actividad.id} className={menuAbierto ? 'menuAbierto' : undefined}>
                  <td className="celdaActividad">
                    <div className="bibActIdentidad">
                      <div className="bibActThumb">
                        {miniatura
                          ? <img src={miniatura} alt="" draggable="false" />
                          : <span className="bibActThumbVacia"><IconoLibro /></span>}
                      </div>
                      <div className="bibActNombre">
                        <strong title={actividad.titulo}>{actividad.titulo}</strong>
                        <BadgeModalidad tipo={tipoActividad} />
                      </div>
                    </div>
                  </td>
                  <td className="celdaModelo" data-label="Modelo anatómico">
                    <span title={actividad.modeloNombre ?? undefined}>{actividad.modeloNombre ?? 'General'}</span>
                  </td>
                  <td className="celdaPreguntas" data-label="Preguntas">{cantidadPreguntas}</td>
                  <td className="celdaCursos" data-label="Cursos">{etiquetaCursos(cursosVinculados)}</td>
                  {esAdmin && (
                    <td className="celdaEstado" data-label="Estado">
                      <span className={`bibActEstado ${claseEstado}`}>
                        {ETIQUETA_ESTADO[actividad.estado] ?? actividad.estado}
                      </span>
                    </td>
                  )}
                  <td className="celdaAcciones">
                    <div className="bibActAcciones">
                      {!puedeEditar && !esAdmin ? (
                        <button
                          type="button"
                          className="bibActIconoBtn bloqueada"
                          aria-disabled="true"
                          aria-label={`${actividad.titulo}: ${motivoEditar}`}
                          title={motivoEditar}
                          onClick={() => notificar({ tipo: 'info', mensaje: motivoEditar })}
                        >
                          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                            <rect x="5" y="11" width="14" height="10" rx="2.5" />
                            <path d="M8 11V7.5a4 4 0 0 1 8 0V11" />
                          </svg>
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="bibActIconoBtn"
                          disabled={estaOcupada || !puedeEditar}
                          aria-busy={estaOcupada || undefined}
                          aria-label={`Editar ${actividad.titulo}`}
                          title={motivoEditar}
                          onClick={() => void abrirDetalle(actividad.id, 'editor')}
                        >
                          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M12 20h9" />
                            <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
                          </svg>
                        </button>
                      )}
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
                      {esAdmin ? (
                        <MenuContextualActividad
                          actividad={actividad}
                          ocupado={estaOcupada}
                          abierto={menuAbierto}
                          arriba={items.length > 3 && idx >= items.length - 2}
                          onAlternar={() => setMenuAbiertoId(actual => actual === actividad.id ? null : actividad.id)}
                          onCerrar={cerrarMenu}
                          onCambiarPublicacion={publicar => void cambiarPublicacion(actividad, publicar)}
                          esAdmin={esAdmin}
                          onCambiarEstado={accion => void cambiarEstadoAdmin(actividad, accion)}
                          onEliminar={() => { void solicitarEliminacion(actividad) }}
                        />
                      ) : (
                        <button
                          type="button"
                          className="bibActIconoBtn peligro"
                          disabled={estaOcupada}
                          aria-label={`Eliminar ${actividad.titulo}`}
                          title={motivoEliminar}
                          onClick={() => { void solicitarEliminacion(actividad) }}
                        >
                          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M3 6h18" />
                            <path d="M8 6V4h8v2" />
                            <path d="M6.5 6 7.5 20h9l1-14" />
                          </svg>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              })}
            </tbody>
          </table>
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
        rutaBase={rutaBase}
        modelosReales={modelosReales}
        porModeloId={porModeloId}
        onCerrar={() => setModal({ tipo: 'cerrado' })}
        onGuardado={mensajeExito => {
          setModal({ tipo: 'cerrado' })
          notificar({ tipo: 'exito', mensaje: mensajeExito })
          recargar()
        }}
      />
    )}

    {modal.tipo === 'preview' && (
      <PrevisualizacionActividad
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

    <ModalEliminacionBloqueada
      actividad={bloqueoEliminar?.actividad ?? null}
      asociados={bloqueoEliminar?.asociados ?? null}
      onCerrar={() => setBloqueoEliminar(null)}
    />
  </section>
}
