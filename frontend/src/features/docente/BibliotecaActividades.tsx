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
import { catalogoDocenteDesdeAdmin, moduloAnatomico } from '../catalogo/modulosAnatomicos'
import { SelectorModeloAnatomico } from '../catalogo/SelectorModeloAnatomico'
import { useNotificaciones } from '../../components/Notificaciones'
import { construirItemsCatalogo, type ItemCatalogo } from './AnatomiaCurso'
import { EncabezadoDocente } from './DocenteUI'
import { AdminEncabezado } from '../admin/AdminEncabezado'
import { sincronizarFiltrosRecursosUrl } from '../admin/filtrosRecursosUrl'
import { SelectoresFiltroRecursos } from '../admin/SelectoresFiltroRecursos'
import { IconoAccionRecurso, IconoMasAcciones } from '../admin/IconoAccionRecurso'
import { ModalAccesible } from '../../components/ModalAccesible'
import { ModalCambiosSinGuardar } from '../../components/ModalCambiosSinGuardar'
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
  if (!modeloId) return null
  if (modeloId) {
    const item = porModeloId.get(modeloId)
    if (item?.imagen) return item.imagen
  }
  return moduloAnatomico(modeloSlug ?? '')?.imagen ?? null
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
      <IconoMasAcciones />
    </button>
    {abierto && <div className={`bibActMenuLista${arriba ? ' arriba' : ''}`} role="menu">
      {actividad.estado === 'ARCHIVADA' && esAdmin ? (
        <button type="button" role="menuitem" className="bibActMenuItem" disabled={ocupado}
          onClick={() => { onCerrar(); onCambiarEstado('RESTAURAR') }}><IconoAccionRecurso accion="RESTAURAR" />Restaurar como borrador</button>
      ) : esPublicada ? (
        <button
          type="button"
          role="menuitem"
          className="bibActMenuItem"
          disabled={ocupado}
          onClick={() => { onCerrar(); onCambiarPublicacion(false) }}
        >
          <IconoAccionRecurso accion="BORRADOR" /><span>Volver a borrador</span>
        </button>
      ) : (
        <button
          type="button"
          role="menuitem"
          className="bibActMenuItem"
          disabled={ocupado || sinPreguntasParaPublicar}
          onClick={() => { onCerrar(); onCambiarPublicacion(true) }}
        >
          <IconoAccionRecurso accion="PUBLICAR" /><span>Publicar</span>
          {sinPreguntasParaPublicar && <small>Requiere al menos 1 pregunta</small>}
        </button>
      )}
      <button
        type="button"
        role="menuitem"
        className="bibActMenuItem peligro"
        disabled={ocupado || (esAdmin && bloqueadaEliminar)}
        onClick={() => { onCerrar(); onEliminar() }}
      >
        {esAdmin && <IconoAccionRecurso accion="ELIMINAR" />}<span>{esAdmin ? 'Enviar a papelera' : 'Eliminar'}</span>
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
  enPagina = false,
}: {
  actividad: Actividad | null
  rutaBase: string
  modelosReales: ItemCatalogo[]
  porModeloId: Map<string, ItemCatalogo>
  onGuardado: (mensaje: string) => void
  onCerrar: () => void
  enPagina?: boolean
}) {
  const dialogoRef = useRef<HTMLDialogElement>(null)
  const enviandoRef = useRef(false)
  const salidaTrasGuardadoRef = useRef(false)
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
  const [preguntasIniciales] = useState(() => JSON.stringify(preguntas.map(borradorAPreguntaMotorIn)))
  const [subModal, setSubModal] = useState<SubModalPregunta>({ tipo: 'cerrado' })
  const [errorSubModal, setErrorSubModal] = useState('')
  const [errores, setErrores] = useState<{ titulo?: string; descripcion?: string; preguntas?: string }>({})
  const [errorGeneral, setErrorGeneral] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [informacionAbierta, setInformacionAbierta] = useState(false)
  const [destinoSalida, setDestinoSalida] = useState<string | null>(null)

  useEffect(() => {
    if (enPagina) return
    const dialogo = dialogoRef.current
    if (dialogo && !dialogo.open) dialogo.showModal()
    return () => {
      if (dialogo?.open) dialogo.close()
    }
  }, [enPagina])

  const tipoDerivado = useMemo(() => derivarTipoPracticaDesdePreguntas(preguntas), [preguntas])
  const puntajeTotal = useMemo(
    () => preguntas.reduce((acc, p) => acc + Number(p.puntos || 0), 0),
    [preguntas],
  )
  const modeloConocido = !modeloId || porModeloId.has(modeloId)
  const hayCambios = titulo !== (actividad?.titulo ?? '')
    || descripcion !== (actividad?.descripcion ?? '')
    || modeloId !== (actividad?.modeloId ?? '')
    || JSON.stringify(estructuraIds) !== JSON.stringify((actividad?.estructuras ?? []).map(e => e.id))
    || JSON.stringify(preguntas.map(borradorAPreguntaMotorIn)) !== preguntasIniciales

  function cerrarEditor() {
    if (hayCambios) {
      setDestinoSalida('listado')
      return
    }
    onCerrar()
  }

  useEffect(() => {
    if (!enPagina || !hayCambios) return
    const rutaActual = location.href
    const advertir = (evento: BeforeUnloadEvent) => { if (!salidaTrasGuardadoRef.current) evento.preventDefault() }
    const protegerNavegacion = (evento: Event) => {
      if (salidaTrasGuardadoRef.current) return
      const navegacion = evento as CustomEvent<string>
      navegacion.preventDefault()
      setDestinoSalida(navegacion.detail)
    }
    const confirmarHistorial = () => {
      if (salidaTrasGuardadoRef.current) return
      if (location.href === rutaActual) return
      const destino = `${location.pathname}${location.search}`
      history.pushState(null, '', rutaActual)
      dispatchEvent(new PopStateEvent('popstate'))
      setDestinoSalida(destino)
    }
    window.addEventListener('beforeunload', advertir)
    window.addEventListener('anatomix:antes-navegar-admin', protegerNavegacion)
    window.addEventListener('popstate', confirmarHistorial)
    return () => {
      window.removeEventListener('beforeunload', advertir)
      window.removeEventListener('anatomix:antes-navegar-admin', protegerNavegacion)
      window.removeEventListener('popstate', confirmarHistorial)
    }
  }, [enPagina, hayCambios])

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
    if (enPagina && (nuevosErrores.titulo || nuevosErrores.descripcion)) setInformacionAbierta(true)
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
      salidaTrasGuardadoRef.current = true
      onGuardado(esEdicion ? 'Cambios guardados.' : 'Actividad creada.')
    } catch (fallo) {
      if (fallo instanceof ApiError && fallo.problema.fieldErrors) {
        const porCampo: { titulo?: string; descripcion?: string; preguntas?: string } = {}
        for (const fe of fallo.problema.fieldErrors) {
          if (fe.field === 'titulo') porCampo.titulo = fe.message
          else if (fe.field === 'descripcion') porCampo.descripcion = fe.message
          else if (fe.field.startsWith('preguntas')) porCampo.preguntas = fe.message
        }
        if (Object.keys(porCampo).length > 0) {
          setErrores(prev => ({ ...prev, ...porCampo }))
          if (enPagina && (porCampo.titulo || porCampo.descripcion)) setInformacionAbierta(true)
        }
      }
      setErrorGeneral(textoError(fallo))
    } finally {
      enviandoRef.current = false
      setEnviando(false)
    }
  }

  const limiteAlcanzado = preguntas.length >= MAX_PREGUNTAS

  const Contenedor = (enPagina ? 'div' : 'dialog') as 'dialog'
  const contenido = <>
    <Contenedor
      ref={dialogoRef}
      className={`${enPagina ? 'bibActEditorPagina cursosFormVista' : 'cursosDialogo materialesModal practicasModalEditor'} editorCurso079`}
      aria-labelledby={enPagina ? undefined : 'modalEditorActividadTitulo'}
      onCancel={e => {
        e.preventDefault()
        if (subModal.tipo === 'cerrado' && !enviandoRef.current) cerrarEditor()
      }}
    >
      {enPagina && <AdminEncabezado titulo={esEdicion ? 'Editar actividad' : 'Nueva actividad'}
        accion={<button type="button" className="docenteBoton secundario" disabled={enviando} onClick={cerrarEditor}>Salir del editor</button>} />}
      {!enPagina && <div className="materialesModalCabeza">
        <div>
          <h2 id="modalEditorActividadTitulo">{esEdicion ? 'Editar actividad' : 'Nueva actividad'}</h2>
        </div>
        <button
          type="button"
          className="materialesModalCerrar"
          onClick={cerrarEditor}
          disabled={enviando}
          aria-label="Cerrar editor de actividad"
        >×</button>
      </div>}

      <form className="practicasEditorForm" onSubmit={enviar} noValidate>
        <div className="practicasEditorScroll">
          {enPagina && <button type="button" className="bibActEditorPlegable" aria-expanded={informacionAbierta} aria-controls="bibActInformacionCampos" onClick={() => setInformacionAbierta(v => !v)}>
            <span>Información de la actividad</span><span aria-hidden="true">{informacionAbierta ? '⌃' : '⌄'}</span>
          </button>}
          <div id={enPagina ? 'bibActInformacionCampos' : undefined} className="bibActInformacionCampos" hidden={enPagina && !informacionAbierta}>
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

            {!enPagina && <div className="practicasTipoResumenBox" aria-label="Modalidad calculada">
              <span className="practicasTipoResumenLabel">Modalidad</span>
              <BadgeModalidad tipo={tipoDerivado} />
            </div>}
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
            {enPagina ? <SelectorModeloAnatomico
              id="bib-act-modelo" valor={modeloId}
              modelos={modelosReales}
              etiquetaVacia="General (sin modelo anatómico)"
              etiquetaValorHistorico={actividad?.modeloNombre}
              deshabilitado={enviando}
              onChange={cambiarModelo}
            /> : <select
              id="bib-act-modelo"
              className="materialesSelect axSelectControl"
              value={modeloId}
              disabled={enviando}
              onChange={e => cambiarModelo(e.target.value)}
            >
              <option value="">General (sin modelo anatómico)</option>
              {!modeloConocido && <option value={modeloId}>{actividad?.modeloNombre ?? 'Modelo asociado previamente'}</option>}
              {modelosReales.filter(m => m.disponible && m.modeloId).map(m => (
                <option key={m.modeloId ?? m.clave} value={m.modeloId ?? ''}>{m.nombre}</option>
              ))}
            </select>}
            {!enPagina && modeloId && estructuraIds.length > 0 && (
              <small className="bibActNotaEstructuras">
                Se conservan {estructuraIds.length} {estructuraIds.length === 1 ? 'estructura vinculada' : 'estructuras vinculadas'} de la versión anterior.
              </small>
            )}
          </div>
          </div>

          <section className="practicasPreguntasSeccion" aria-label="Preguntas de la actividad">
            <div className="practicasPreguntasCabeza">
              <div className="practicasPreguntasTituloWrap">
                <h3>Preguntas ({preguntas.length}/{MAX_PREGUNTAS})</h3>
                {preguntas.length > 0 && <span className={enPagina ? 'bibActPuntajeTexto' : 'examenPuntajePill'}>· {formatearPuntos(puntajeTotal)}</span>}
                {enPagina && preguntas.length > 0 && <BadgeModalidad tipo={tipoDerivado} />}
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
                <p>{enPagina ? 'Agrega una pregunta o guarda el borrador.' : 'Aún no hay preguntas. Puedes guardar un borrador y completarlo después.'}</p>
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
          {!enPagina && <button type="button" className="docenteBoton secundario" onClick={cerrarEditor} disabled={enviando}>
            Cancelar
          </button>}
          <button type="submit" className="docenteBoton cursosFormBotonPrimario" disabled={enviando}>
            {enviando ? 'Guardando…' : (esEdicion ? 'Guardar cambios' : 'Guardar actividad')}
          </button>
        </div>
      </form>
    </Contenedor>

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
    <ModalCambiosSinGuardar abierto={destinoSalida !== null} descripcion="Se perderán los cambios pendientes de la actividad." claseBoton="docenteBoton secundario" onContinuar={() => setDestinoSalida(null)} onDescartar={() => { const destino = destinoSalida; setDestinoSalida(null); if (destino === 'listado' && enPagina) window.dispatchEvent(new CustomEvent('anatomix:navegar-admin-confirmado', { detail: `/admin/actividades${location.search}` })); else if (destino === 'listado') onCerrar(); else if (destino) window.dispatchEvent(new CustomEvent('anatomix:navegar-admin-confirmado', { detail: destino })) }} />
  </>
  return enPagina ? contenido : createPortal(contenido, document.body)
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
  esAdmin = false,
}: {
  actividad: Actividad | null
  ocupado: boolean
  onConfirmar: () => void
  onCancelar: () => void
  esAdmin?: boolean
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
      {esAdmin ? 'Se enviará a la papelera y dejará de estar disponible en el catálogo general.' : 'Dejará de estar disponible en Mi biblioteca y no podrá añadirse a nuevos cursos.'}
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
        {ocupado ? 'Eliminando…' : esAdmin ? 'Enviar a papelera' : 'Eliminar'}
      </button>
    </div>
  </dialog>, document.body)
}

export function BibliotecaActividades({ ambito = 'docente', rutaAdmin, irAdmin }: {
  ambito?: 'docente' | 'admin'
  rutaAdmin?: string
  irAdmin?: (destino: string) => void
}) {
  const esAdmin = ambito === 'admin'
  const esEditorAdmin = esAdmin && rutaAdmin !== '/admin/actividades'
  const idEdicionAdmin = /^\/admin\/actividades\/([0-9a-f-]{36})\/editar$/.exec(rutaAdmin ?? '')?.[1]
  const parametrosIniciales = new URLSearchParams(location.search)
  const rutaBase = esAdmin ? '/api/admin/actividades' : '/api/docente/actividades'
  const { notificar } = useNotificaciones()
  const [q, setQ] = useState(esAdmin ? parametrosIniciales.get('q') ?? '' : '')
  const [modeloFiltro, setModeloFiltro] = useState(esAdmin ? parametrosIniciales.get('modeloId') ?? '' : '')
  const [estado, setEstado] = useState(esAdmin ? parametrosIniciales.get('estado') ?? '' : '')
  const [orden, setOrden] = useState(esAdmin ? parametrosIniciales.get('sort') ?? 'actualizadoEn,desc' : 'actualizadoEn,desc')
  const [numero, setNumero] = useState(esAdmin ? Math.max(0, Number(parametrosIniciales.get('page') ?? 0) || 0) : 0)
  useEffect(() => { if (esAdmin && !esEditorAdmin) sincronizarFiltrosRecursosUrl(modeloFiltro, estado, orden) }, [esAdmin, esEditorAdmin, modeloFiltro, estado, orden])
  const [recarga, setRecarga] = useState(0)

  const [pagina, setPagina] = useState<Pagina<Actividad> | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  const [catalogo, setCatalogo] = useState<CatalogoAnatomia | null>(null)
  const [errorCatalogo, setErrorCatalogo] = useState('')
  const [recargaCatalogo, setRecargaCatalogo] = useState(0)
  const [modal, setModal] = useState<ModalEstado>({ tipo: 'cerrado' })
  const [confirmarEliminar, setConfirmarEliminar] = useState<Actividad | null>(null)
  const [confirmarBorrador, setConfirmarBorrador] = useState<Actividad | null>(null)
  const [bloqueoEliminar, setBloqueoEliminar] = useState<{
    actividad: Actividad
    asociados: ActividadCursosAsociados
  } | null>(null)
  const [menuAbiertoId, setMenuAbiertoId] = useState<string | null>(null)
  const [ocupadoId, setOcupadoId] = useState<string | null>(null)

  const volverAlListado = useCallback(() => {
    const params = new URLSearchParams()
    if (q.trim()) params.set('q', q.trim())
    if (modeloFiltro) params.set('modeloId', modeloFiltro)
    if (estado) params.set('estado', estado)
    if (orden !== 'actualizadoEn,desc') params.set('sort', orden)
    if (numero) params.set('page', String(numero))
    irAdmin?.(`/admin/actividades${params.size ? `?${params}` : ''}`)
  }, [q, modeloFiltro, estado, orden, numero, irAdmin])

  useEffect(() => {
    if (!esAdmin || rutaAdmin !== '/admin/actividades') return
    const params = new URLSearchParams()
    if (q.trim()) params.set('q', q.trim())
    if (modeloFiltro) params.set('modeloId', modeloFiltro)
    if (estado) params.set('estado', estado)
    if (orden !== 'actualizadoEn,desc') params.set('sort', orden)
    if (numero) params.set('page', String(numero))
    history.replaceState(null, '', `/admin/actividades${params.size ? `?${params}` : ''}`)
  }, [esAdmin, rutaAdmin, q, modeloFiltro, estado, orden, numero])

  useEffect(() => {
    if (!esAdmin || !esEditorAdmin) return
    if (!idEdicionAdmin) return
    let vigente = true
    api<Actividad>(`${rutaBase}/${idEdicionAdmin}`)
      .then(detalle => { if (vigente) setModal({ tipo: 'editor', actividad: detalle }) })
      .catch(fallo => { if (vigente) setError(textoError(fallo)) })
    return () => { vigente = false }
  }, [esAdmin, esEditorAdmin, idEdicionAdmin, rutaBase])

  useEffect(() => {
    let vigente = true
    const consulta = esAdmin
      ? api<AdminCatalogo>('/api/admin/catalogo').then(catalogoDocenteDesdeAdmin)
      : api<CatalogoAnatomia>('/api/docente/catalogo-anatomia')
    consulta.then(datos => { if (vigente) { setCatalogo(datos); setErrorCatalogo('') } })
      .catch(fallo => { if (vigente) setErrorCatalogo(textoError(fallo, 'No se pudo cargar el catálogo anatómico.')) })
    return () => { vigente = false }
  }, [esAdmin, recargaCatalogo])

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
    if (esEditorAdmin) return
    let vigente = true
    const texto = q.trim()
    const params = new URLSearchParams({ page: String(numero), size: esAdmin ? '5' : '8', sort: orden })
    if (texto) params.set('q', texto)
    if (modeloFiltro) params.set('modeloId', modeloFiltro)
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
  }, [q, modeloFiltro, estado, orden, numero, recarga, esAdmin, esEditorAdmin, rutaBase])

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
    if (esAdmin && modo === 'editor') {
      irAdmin?.(`/admin/actividades/${actividadId}/editar${location.search}`)
      return
    }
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
      notificar({ tipo: 'exito', mensaje: esAdmin ? 'Actividad enviada a papelera.' : 'Actividad eliminada.' })
      recargar()
    } catch (fallo) {
      setConfirmarEliminar(null)
      setError(textoError(fallo))
    } finally {
      setOcupadoId(null)
    }
  }

  const items = pagina?.items ?? []

  if (esEditorAdmin) return <section className="bibActPagina bibActPaginaAdmin bibActEditorVista" aria-label="Editor de actividad educativa">
    {error && <div className="bibActErrorBox" role="alert"><span>{error}</span><button type="button" onClick={volverAlListado}>← Volver</button></div>}
    {errorCatalogo && <div className="bibActErrorBox" role="alert"><span>{errorCatalogo}</span><button type="button" onClick={() => setRecargaCatalogo(actual => actual + 1)}>Reintentar</button></div>}
    {modal.tipo === 'editor' && modal.actividad?.id === idEdicionAdmin && modal.actividad?.estado !== 'BORRADOR' && <div className="bibActErrorBox" role="alert"><span>Vuelve la actividad a borrador desde el listado para editarla.</span><button type="button" onClick={volverAlListado}>← Volver</button></div>}
    {!error && idEdicionAdmin && (modal.tipo !== 'editor' || modal.actividad?.id !== idEdicionAdmin) && <p role="status">Cargando actividad…</p>}
    {!error && (!idEdicionAdmin || (modal.tipo === 'editor' && modal.actividad?.id === idEdicionAdmin && modal.actividad?.estado === 'BORRADOR')) && <ModalEditorActividad
      key={idEdicionAdmin ?? 'nueva'}
      actividad={idEdicionAdmin && modal.tipo === 'editor' ? modal.actividad : null} rutaBase={rutaBase} modelosReales={itemsCatalogo} porModeloId={porModeloId}
      enPagina onCerrar={volverAlListado}
      onGuardado={mensaje => { notificar({ tipo: 'exito', mensaje }); recargar(); volverAlListado() }}
    />}
  </section>

  return <section className={`bibActPagina${esAdmin ? ' bibActPaginaAdmin' : ''}`} aria-label={esAdmin ? 'Actividades educativas' : 'Mi biblioteca de actividades'}>
    {esAdmin ? <AdminEncabezado titulo="Actividades educativas" accion={<button
        type="button"
        className="bibActNuevaBtn"
        onClick={() => irAdmin?.(`/admin/actividades/nueva${location.search}`)}
      ><span aria-hidden="true">+</span><span>Nueva actividad</span></button>} /> : <EncabezadoDocente
      titulo="Mi biblioteca"
      descripcion="Crea, organiza y reutiliza tus actividades educativas"
      accion={<button
        type="button"
        className="bibActNuevaBtn"
        onClick={() => {
          setError('')
          if (esAdmin) irAdmin?.(`/admin/actividades/nueva${location.search}`)
          else setModal({ tipo: 'editor', actividad: null })
        }}
      >
        <span aria-hidden="true">+</span>
        <span>Nueva actividad</span>
      </button>}
    />}

    <div className="bibActFiltros" role="search" aria-label="Filtros de actividades">
      <label className="bibActCampoFiltro bibActCampoBuscar">
        <span>Buscar</span>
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
            placeholder="Buscar por nombre…"
            onChange={e => { setQ(e.target.value); setNumero(0) }}
          />
        </span>
      </label>

      <SelectoresFiltroRecursos modelos={itemsCatalogo} modeloId={modeloFiltro} estado={estado} orden={orden} mostrarEstado={esAdmin} tipo="actividad"
        onModelo={valor => { setModeloFiltro(valor); setNumero(0) }} onEstado={valor => { setEstado(valor); setNumero(0) }} onOrden={valor => { setOrden(valor); setNumero(0) }} />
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
        <h2>{hayFiltrosActivos ? 'No encontramos actividades con estos filtros' : esAdmin ? 'Aún no hay actividades educativas' : 'Aún no tienes actividades'}</h2>
        <p>
          {hayFiltrosActivos
            ? 'Ajusta la búsqueda o limpia los filtros.'
            : esAdmin ? 'Usa «Nueva actividad» para crear la primera.' : 'Usa «Nueva actividad» para crear la primera y reutilizarla en tus cursos.'}
        </p>
        {hayFiltrosActivos && (
          <button type="button" className="bibActPagBtn" onClick={limpiarFiltros}>Limpiar filtros</button>
        )}
      </div>
    ) : pagina ? (
      <>
        <div className="bibActTablaWrap">
          <table className={`bibActTabla${esAdmin ? ' conEstado' : ''}`}>
            <caption className="bibActSoloLector">{esAdmin ? 'Actividades educativas generales' : 'Actividades de tu biblioteca'}</caption>
            <colgroup>
              <col className="colActividad" />
              <col className="colModelo" />
              <col className="colPreguntas" />
              {!esAdmin && <col className="colCursos" />}
              {esAdmin && <col className="colEstado" />}
              <col className="colAcciones" />
            </colgroup>
            <thead>
              <tr>
                <th scope="col">Actividad</th>
                <th scope="col">Modelo anatómico</th>
                <th scope="col">Preguntas</th>
                {!esAdmin && <th scope="col">Cursos</th>}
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
                    : esAdmin && actividad.estado === 'ARCHIVADA'
                      ? 'Restaura la actividad a borrador desde el menú para editar.'
                      : esAdmin && esPublicada
                        ? 'Vuelve a borrador desde el menú para editar.'
                      : !puedeEditar
                        ? 'Esta actividad no puede editarse en su estado actual.'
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
                  {!esAdmin && <td className="celdaCursos" data-label="Cursos">{etiquetaCursos(cursosVinculados)}</td>}
                  {esAdmin && (
                    <td className="celdaEstado" data-label="Estado">
                      <span className={`bibActEstado ${claseEstado}`}>
                        {ETIQUETA_ESTADO[actividad.estado] ?? actividad.estado}
                      </span>
                    </td>
                  )}
                  <td className="celdaAcciones">
                    <div className="bibActAcciones">
                      {!puedeEditar ? (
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
                          onCambiarPublicacion={publicar => { if (esAdmin && !publicar) setConfirmarBorrador(actividad); else void cambiarPublicacion(actividad, publicar) }}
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
            {!esAdmin && <span className="bibActPaginacionInfo">
              Mostrando {pagina.items.length} de {pagina.totalElements} actividades
            </span>}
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
                {esAdmin ? pagina.page + 1 : `Página ${pagina.page + 1} de ${pagina.totalPages}`}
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

    {!esAdmin && modal.tipo === 'editor' && (
      <ModalEditorActividad
        actividad={modal.actividad}
        rutaBase={rutaBase}
        modelosReales={itemsCatalogo}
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

    <ModalAccesible abierto={Boolean(confirmarBorrador)} onCerrar={() => { if (!ocupadoId) setConfirmarBorrador(null) }} icono={<IconoAccionRecurso accion="BORRADOR" />} titulo="Volver a borrador" descripcion="La actividad dejará de estar disponible para estudiantes. Podrás editarla en borrador y publicarla nuevamente." cerrarBloqueado={Boolean(ocupadoId)} pie={<><button type="button" className="docenteBoton secundario" disabled={Boolean(ocupadoId)} onClick={() => setConfirmarBorrador(null)}>Cancelar</button><button type="button" className="docenteBoton primario" disabled={Boolean(ocupadoId)} onClick={() => { if (confirmarBorrador) { void cambiarPublicacion(confirmarBorrador, false); setConfirmarBorrador(null) } }}>Volver a borrador</button></>}>
      <strong>{confirmarBorrador?.titulo}</strong>
    </ModalAccesible>

    <ModalConfirmarEliminar
      actividad={confirmarEliminar}
      esAdmin={esAdmin}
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
