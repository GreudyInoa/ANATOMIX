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
import ojoImg from '../../assets/catalogo/ojo.png'
import corazonImg from '../../assets/catalogo/corazon.png'
import oidoImg from '../../assets/catalogo/oido.png'
import pulmonesImg from '../../assets/catalogo/pulmones.png'
import craneoImg from '../../assets/catalogo/craneo.png'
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
  | { tipo: 'eliminar'; practica: PracticaCurso }

type SubModalPregunta =
  | { tipo: 'cerrado' }
  | { tipo: 'selector' }
  | { tipo: 'editor'; modalidad: TipoPreguntaFuncional; indice: number | null; inicial: PreguntaBorrador | null }

const ETIQUETA_TIPO: Record<TipoPractica, string> = {
  QUIZ: 'Quiz',
  VERDADERO_FALSO: 'Verdadero / Falso',
  MIXTA: 'Mixta',
}

const ETIQUETA_ESTADO_ACTIVIDAD: Record<string, string> = {
  BORRADOR: 'Borrador',
  PUBLICADA: 'Publicada',
  ELIMINADA: 'Eliminada',
}

const textoError = (error: unknown) => error instanceof Error ? error.message : 'No se pudo completar la operación.'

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
  onGuardado,
  onCerrar,
  onSucio,
}: {
  cursoId: string
  practica: PracticaCurso | null
  selecciones: SeleccionAnatomica[]
  porModeloId: Map<string, ItemCatalogo>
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

  const modeloInicial = practica?.modeloId && selecciones.some(s => s.modeloId === practica.modeloId)
    ? practica.modeloId
    : ''
  const estructurasIniciales = useMemo(() => {
    if (!modeloInicial || !practica) return []
    const permitidas = new Set(selecciones.find(s => s.modeloId === modeloInicial)?.estructuraIds ?? [])
    return practica.estructuras.map(e => e.id).filter(id => permitidas.has(id))
  }, [modeloInicial, practica, selecciones])

  const [titulo, setTitulo] = useState(practica?.titulo ?? '')
  const [descripcion, setDescripcion] = useState(practica?.descripcion ?? '')
  const [modeloId, setModeloId] = useState(modeloInicial)
  const [estructuraIds, setEstructuraIds] = useState<string[]>(estructurasIniciales)
  const [mostrarEstructuras, setMostrarEstructuras] = useState(estructurasIniciales.length > 0)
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

  const seleccionModeloActual = selecciones.find(s => s.modeloId === modeloId)
  const itemModeloActual = modeloId ? porModeloId.get(modeloId) : undefined
  const estructurasDisponibles = useMemo(() => {
    if (!seleccionModeloActual || seleccionModeloActual.estructuraIds.length === 0 || !itemModeloActual) return []
    const permitidas = new Set(seleccionModeloActual.estructuraIds)
    return itemModeloActual.estructuras.filter(e => permitidas.has(e.id))
  }, [seleccionModeloActual, itemModeloActual])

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
    setEstructuraIds([])
    setMostrarEstructuras(false)
  }

  function alternarEstructura(estId: string) {
    marcarSucio()
    setEstructuraIds(prev => prev.includes(estId) ? prev.filter(id => id !== estId) : [...prev, estId])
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

    if (preguntas.length === 0) {
      errs.preguntas = 'Agrega al menos una pregunta usando el botón «Agregar pregunta».'
    } else if (preguntas.length > 20) {
      errs.preguntas = 'Una práctica admite un máximo de 20 preguntas.'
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
      estructuraIds: modeloId ? estructuraIds : [],
      orden: practica ? practica.orden : null,
      version: practica?.version ?? 0,
      preguntas: preguntas.map(borradorAPreguntaMotorIn),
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
      className="cursosDialogo materialesModal practicasModalEditor"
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

      <form className="materialesModalForm practicasModalForm" onSubmit={enviar} noValidate>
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

        {selecciones.length > 0 && <div className="practicasAnatomiaBloque">
          <div className="practicasAnatomiaFila">
            <div className="cursosFormCampo">
              <label htmlFor="practica-modelo">Modelo anatómico del curso <span className="materialesOpcional">(opcional)</span></label>
              <select
                id="practica-modelo"
                className="materialesSelect"
                value={modeloId}
                disabled={enviando}
                onChange={e => cambiarModelo(e.target.value)}
              >
                <option value="">General del curso (sin asociar)</option>
                {selecciones.map(sel => {
                  const item = porModeloId.get(sel.modeloId)
                  return <option key={sel.modeloId} value={sel.modeloId}>
                    {item ? item.nombre : 'Modelo seleccionado'}
                  </option>
                })}
              </select>
            </div>

            {modeloId && estructurasDisponibles.length > 0 && <div className="practicasEstructurasToggleWrap">
              <button
                type="button"
                className="practicasEstructurasToggle"
                aria-expanded={mostrarEstructuras}
                disabled={enviando}
                onClick={() => setMostrarEstructuras(v => !v)}
              >
                <span>Estructuras ({estructuraIds.length}/{estructurasDisponibles.length})</span>
                <span aria-hidden="true">{mostrarEstructuras ? '▲' : '▼'}</span>
              </button>
            </div>}
          </div>

          {modeloId && mostrarEstructuras && estructurasDisponibles.length > 0 && <div className="practicasEstructurasCaja">
            <div className="practicasEstructurasAcciones">
              <small>Solo estructuras seleccionadas en la etapa Anatomía:</small>
              <div>
                <button
                  type="button"
                  className="cursosEnlaceBoton"
                  disabled={enviando || estructuraIds.length === estructurasDisponibles.length}
                  onClick={() => { marcarSucio(); setEstructuraIds(estructurasDisponibles.map(e => e.id)) }}
                >
                  Todas
                </button>
                <button
                  type="button"
                  className="cursosEnlaceBoton"
                  disabled={enviando || estructuraIds.length === 0}
                  onClick={() => { marcarSucio(); setEstructuraIds([]) }}
                >
                  Ninguna
                </button>
              </div>
            </div>
            <ul className="practicasEstructurasGrid">
              {estructurasDisponibles.map(est => {
                const marcada = estructuraIds.includes(est.id)
                return <li key={est.id}>
                  <label className={`cursosEstructura practicasEstructuraChip${marcada ? ' activa' : ''}`}>
                    <input
                      type="checkbox"
                      checked={marcada}
                      disabled={enviando}
                      onChange={() => alternarEstructura(est.id)}
                    />
                    <span>{est.nombre}</span>
                  </label>
                </li>
              })}
            </ul>
          </div>}
        </div>}

        <section className="practicasPreguntasSeccion" aria-label="Preguntas de la práctica">
          <div className="practicasPreguntasCabeza">
            <div>
              <h3>Preguntas ({preguntas.length}/20){preguntas.length > 0 ? ` · ${formatearPuntos(puntajeTotal)}` : ''}</h3>
              <small>Agrega preguntas desde el selector común y ordénalas arrastrando o con las flechas.</small>
            </div>
            <button
              type="button"
              className="docenteBoton cursosFormBotonPrimario practicasAgregarPreguntaBtn"
              disabled={enviando || preguntas.length >= 20}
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

        <div className="cursosAcciones cursosDialogoAcciones materialesModalAcciones">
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
  selecciones,
  porModeloId,
  onAsociadas,
  onCerrar,
  onSucio,
}: {
  cursoId: string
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
    setSeleccionadas(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])
  }

  async function confirmar() {
    if (seleccionadas.length === 0 || enviandoRef.current) return
    enviandoRef.current = true
    setEnviando(true)
    setError('')
    try {
      await api<PracticaCurso[]>(`/api/docente/cursos/${cursoId}/practicas/asociar`, {
        method: 'POST',
        body: JSON.stringify({ actividadIds: seleccionadas }),
      })
      const n = seleccionadas.length
      onSucio(false)
      onAsociadas(n === 1 ? 'Actividad añadida al curso.' : `${n} actividades añadidas al curso.`)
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
    className="cursosDialogo materialesModal practicasModalExistente"
    aria-labelledby="modalExistenteTitulo"
    onCancel={e => { e.preventDefault(); if (!enviandoRef.current) onCerrar() }}
  >
    <div className="materialesModalCabeza">
      <div>
        <h2 id="modalExistenteTitulo">Añadir prácticas existentes</h2>
        <p>Selecciona actividades propias disponibles para reutilizarlas en este curso sin duplicarlas.</p>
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
        className="materialesSelect practicasSelectorFiltro"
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
        className="materialesSelect practicasSelectorFiltro"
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
              type="checkbox"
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
                <span className="practicaEstadoTag">{ETIQUETA_ESTADO_ACTIVIDAD[act.estado] ?? act.estado}</span>
              </span>
              <small>
                {act.cantidadPreguntas} {act.cantidadPreguntas === 1 ? 'pregunta' : 'preguntas'}
                {act.modeloNombre ? ` · ${act.modeloNombre}` : ' · General'}
                {act.cantidadCursosVinculados > 0 ? ` · En ${act.cantidadCursosVinculados} ${act.cantidadCursosVinculados === 1 ? 'curso' : 'cursos'}` : ''}
              </small>
              {!act.compatibleConCurso && act.motivoIncompatibilidad && (
                <small className="practicaIncompatibleNota">{act.motivoIncompatibilidad}</small>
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

    <div className="practicasExistentePie">
      <span className="practicasSeleccionConteo" aria-live="polite">
        {seleccionadas.length} {seleccionadas.length === 1 ? 'seleccionada' : 'seleccionadas'}
      </span>
      <div className="cursosAcciones cursosDialogoAcciones materialesModalAcciones">
        <button type="button" className="docenteBoton secundario" onClick={onCerrar} disabled={enviando}>Cancelar</button>
        <button
          type="button"
          className="docenteBoton cursosFormBotonPrimario"
          disabled={seleccionadas.length === 0 || enviando}
          onClick={confirmar}
        >
          {enviando ? 'Añadiendo…' : `Añadir (${seleccionadas.length})`}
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

  function comprobarPregunta(preguntaId: string, opciones: { clave: string; correcta: boolean }[]) {
    const elegidas = selecciones[preguntaId] ?? []
    if (elegidas.length === 0) return
    setResultados(prev => ({
      ...prev,
      [preguntaId]: evaluarVistaPreviaLocal(opciones, elegidas),
    }))
  }

  return createPortal(<dialog
    ref={dialogoRef}
    className="cursosDialogo materialesModal practicasModalPreview"
    aria-labelledby="modalPreviewPracticaTitulo"
    onCancel={e => { e.preventDefault(); onCerrar() }}
  >
    <div className="materialesModalCabeza">
      <div>
        <div className="practicaPreviewBadges">
          <BadgeTipoPractica tipo={practica.tipoPractica} />
          <span className="practicaEstadoTag">{ETIQUETA_ESTADO_ACTIVIDAD[practica.estado] ?? practica.estado}</span>
          <span className="practicaEstadoTag">{practica.compartida ? 'Compartida' : 'Exclusiva del curso'}</span>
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
              disabled={elegidas.length === 0}
              onClick={() => comprobarPregunta(p.id, opciones)}
            >
              Comprobar respuesta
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
  onConfirmar,
  onCancelar,
}: {
  estado: ConfirmacionEstado
  ocupado: boolean
  onConfirmar: () => void
  onCancelar: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const abierto = estado.tipo !== 'ninguna'
  useEffect(() => {
    const dialogo = ref.current
    if (!dialogo) return
    if (abierto && !dialogo.open) dialogo.showModal()
    if (!abierto && dialogo.open) dialogo.close()
  }, [abierto])

  const esEliminar = estado.tipo === 'eliminar'
  const titulo = esEliminar ? 'Eliminar práctica exclusiva' : 'Retirar práctica del curso'
  const texto = estado.tipo === 'eliminar'
    ? `¿Eliminar «${estado.practica.titulo}»? Esta práctica es exclusiva de este curso y dejará de estar disponible.`
    : estado.tipo === 'retirar'
      ? `¿Retirar «${estado.practica.titulo}» de este curso? La actividad no se eliminará y podrás volver a añadirla más adelante.`
      : ''

  return createPortal(<dialog
    ref={ref}
    className="cursosDialogo"
    aria-labelledby="confirmarPracticaTitulo"
    onCancel={e => { e.preventDefault(); if (!ocupado) onCancelar() }}
  >
    <h2 id="confirmarPracticaTitulo">{titulo}</h2>
    <p>{texto}</p>
    <div className="cursosAcciones cursosDialogoAcciones">
      <button type="button" className="docenteBoton secundario" onClick={onCancelar} disabled={ocupado}>Cancelar</button>
      <button
        type="button"
        className={`docenteBoton${esEliminar ? ' cursosPeligro' : ' cursosFormBotonPrimario'}`}
        onClick={onConfirmar}
        disabled={ocupado}
      >
        {ocupado ? 'Procesando…' : (esEliminar ? 'Eliminar práctica' : 'Retirar del curso')}
      </button>
    </div>
  </dialog>, document.body)
}

export function PasoPracticas({
  cursoId,
  selecciones,
  itemsCatalogo,
  onCambioResumen,
  onCambioSucio,
}: {
  cursoId: string
  selecciones: SeleccionAnatomica[]
  itemsCatalogo: ItemCatalogo[]
  onCambioResumen: (resumen: ResumenPracticas) => void
  onCambioSucio: (sucio: boolean) => void
}) {
  const [q, setQ] = useState('')
  const [numero, setNumero] = useState(0)
  const [pagina, setPagina] = useState<Pagina<PracticaCurso> | null>(null)
  const [totalCurso, setTotalCurso] = useState<number | null>(null)
  const [cargando, setCargando] = useState(true)
  const [cargandoDetalle, setCargandoDetalle] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const [recarga, setRecarga] = useState(0)
  const [menuId, setMenuId] = useState<string | null>(null)
  const [modal, setModal] = useState<ModalEstado>({ tipo: 'cerrado' })
  const [confirmacion, setConfirmacion] = useState<ConfirmacionEstado>({ tipo: 'ninguna' })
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
    if (!aviso) return
    const timer = setTimeout(() => setAviso(''), 4500)
    return () => clearTimeout(timer)
  }, [aviso])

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
    setAviso('')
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
    setAviso('')
    try {
      await api<PracticaCurso[]>(`/api/docente/cursos/${cursoId}/practicas/orden`, {
        method: 'PUT',
        body: JSON.stringify({ ids: reordenadas.map(item => item.id) }),
      })
      setAviso('Orden de prácticas actualizado.')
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

  async function ejecutarConfirmacion() {
    if (confirmacion.tipo === 'ninguna' || procesandoAccion) return
    const objetivo = confirmacion
    setProcesandoAccion(true)
    setError('')
    setAviso('')
    try {
      if (objetivo.tipo === 'retirar') {
        await api(`/api/docente/cursos/${cursoId}/practicas/${objetivo.practica.id}`, { method: 'DELETE' })
        setAviso(`«${objetivo.practica.titulo}» se retiró del curso.`)
      } else {
        await api(`/api/docente/cursos/${cursoId}/practicas/${objetivo.practica.id}/eliminar?version=${objetivo.practica.version}`, {
          method: 'DELETE',
        })
        setAviso(`«${objetivo.practica.titulo}» se eliminó definitivamente.`)
      }
      setConfirmacion({ tipo: 'ninguna' })
      refrescar()
    } catch (fallo) {
      setConfirmacion({ tipo: 'ninguna' })
      setError(textoError(fallo))
      refrescar()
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
  const puedeReordenarPracticas = !hayBusqueda && items.length > 1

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
          <h2>Prácticas del curso ({cantidadReal})</h2>
          <p>Crea y gestiona actividades para evaluar y reforzar el aprendizaje.</p>
        </div>
      </div>

      <div className="practicasControles">
        <label className="practicasBuscadorLabel">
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
        </label>

        <button
          type="button"
          className="docenteBoton cursosFormBotonPrimario practicasBtnCrear"
          onClick={() => { setAviso(''); setError(''); setMenuId(null); setModal({ tipo: 'editor', practica: null }) }}
        >
          <svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d="M10 4.5v11M4.5 10h11" />
          </svg>
          <span>Crear práctica</span>
        </button>

        <button
          type="button"
          className="docenteBoton secundario cursosFormBotonSecundario practicasBtnExistente"
          onClick={() => { setAviso(''); setError(''); setMenuId(null); setModal({ tipo: 'existente' }) }}
        >
          <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 7a2 2 0 0 1 2-2h4.2l2 2H19a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />
          </svg>
          <span>Añadir existente</span>
        </button>
      </div>
    </div>

    {aviso && (
      <div className="practicasToastInline" role="status" aria-live="polite">
        <span>{aviso}</span>
        <button type="button" className="materialesToastCerrar" onClick={() => setAviso('')} aria-label="Cerrar aviso">×</button>
      </div>
    )}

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
          const motivoNoEditable = !practica.puedeEditar
            ? (practica.tieneIntentos
                ? 'No editable porque ya tiene entregas registradas'
                : 'Retira la publicación de la actividad antes de editarla')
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
                  {practica.cantidadPreguntas} {practica.cantidadPreguntas === 1 ? 'pregunta' : 'preguntas'}
                  {practica.modeloNombre ? ` · ${practica.modeloNombre}` : ''}
                </span>
              </p>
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
              <button
                type="button"
                className="practicaIconBtn"
                disabled={!practica.puedeEditar || estaCargando}
                title={motivoNoEditable ?? 'Editar práctica'}
                aria-label={`Editar ${practica.titulo}`}
                onClick={() => abrirDetalle(practica.id, 'editor')}
              >
                <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5Z" />
                </svg>
              </button>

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
                  {items.length > 1 && idx > 0 && <button
                    type="button"
                    role="menuitem"
                    className="practicaMenuItem"
                    onClick={() => moverOrdenEnCurso(idx, -1)}
                  >
                    Subir orden
                  </button>}
                  {items.length > 1 && idx < items.length - 1 && <button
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
                    className="practicaMenuItem"
                    onClick={() => { setMenuId(null); setConfirmacion({ tipo: 'retirar', practica }) }}
                  >
                    Retirar del curso
                  </button>
                  {practica.puedeEliminar ? (
                    <button
                      type="button"
                      role="menuitem"
                      className="practicaMenuItem peligro"
                      onClick={() => { setMenuId(null); setConfirmacion({ tipo: 'eliminar', practica }) }}
                    >
                      Eliminar práctica
                    </button>
                  ) : (
                    <span className="practicaMenuNota">
                      Actividad compartida: solo puede retirarse de este curso.
                    </span>
                  )}
                </div>}
              </div>
            </div>
          </li>
        })}
      </ul>
    )}

    {pagina && pagina.totalPages > 1 && (
      <nav className="materialesPaginas" aria-label="Paginación de prácticas">
        <button type="button" className="materialesPaginaBtn" disabled={pagina.page === 0} onClick={() => setNumero(pagina.page - 1)}>Anterior</button>
        <span>Página {pagina.page + 1} de {pagina.totalPages}</span>
        <button type="button" className="materialesPaginaBtn" disabled={pagina.page + 1 >= pagina.totalPages} onClick={() => setNumero(pagina.page + 1)}>Siguiente</button>
      </nav>
    )}

    <aside className="materialesPrivacidad practicasBanner" aria-label="Información sobre prácticas">
      <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="9.5" />
        <path d="M12 11v5" />
        <circle cx="12" cy="7.6" r="0.8" fill="currentColor" stroke="none" />
      </svg>
      <p>Las prácticas permiten reforzar el aprendizaje con retroalimentación inmediata.</p>
    </aside>

    {modal.tipo === 'editor' && (
      <ModalEditorPractica
        cursoId={cursoId}
        practica={modal.practica}
        selecciones={selecciones}
        porModeloId={porModeloId}
        onCerrar={cerrarModal}
        onSucio={onCambioSucio}
        onGuardado={msg => {
          setModal({ tipo: 'cerrado' })
          setAviso(msg)
          refrescar()
        }}
      />
    )}

    {modal.tipo === 'existente' && (
      <ModalAnadirExistente
        cursoId={cursoId}
        selecciones={selecciones}
        porModeloId={porModeloId}
        onCerrar={cerrarModal}
        onSucio={onCambioSucio}
        onAsociadas={msg => {
          setModal({ tipo: 'cerrado' })
          setAviso(msg)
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

    <ModalConfirmarAccion
      estado={confirmacion}
      ocupado={procesandoAccion}
      onCancelar={() => setConfirmacion({ tipo: 'ninguna' })}
      onConfirmar={ejecutarConfirmacion}
    />
  </div>
}
