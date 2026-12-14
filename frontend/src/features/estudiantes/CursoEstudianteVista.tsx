import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { ModalAccesible } from '../../components/ModalAccesible'
import { useNotificaciones } from '../../components/Notificaciones'
import { IconoLupaPapelera } from '../../components/PapeleraAcciones'
import { VisorRecurso } from '../../components/VisorRecurso'
import {
  api,
  type CursoEstudiante,
  type FichaEstudianteDetalle,
  type FichaEstudianteResumen,
  type Pagina,
  type SolicitudAmpliacion,
} from '../../lib/api'
import { textoError } from '../../lib/errores'
import { formatearFechaHora, formatearFechaNumerica } from '../../lib/formato'
import { AdminEncabezado } from '../admin/AdminEncabezado'
import { sanitizarHtmlApunte } from '../apuntes/sanitizarHtmlApunte'
import { guardarContextoCursoExplorador, infoVisualAnatomia } from './anatomiaVisual'
import '../docente/biblioteca-actividades.css'
import '../docente/papelera-cursos.css'
import '../../components/papelera-acciones.css'
import './curso-estudiante.css'

type VistaCurso = 'inicio' | 'anatomia' | 'materiales' | 'fichas'
type TipoMaterial = 'PDF' | 'IMAGEN' | 'VIDEO'
type FiltroTipoMaterial = 'TODOS' | TipoMaterial
type MaterialItem = CursoEstudiante['materiales'][number]

const VISTAS_VALIDAS = new Set<VistaCurso>(['inicio', 'anatomia', 'materiales', 'fichas'])

function leerSeccionUrl(): VistaCurso {
  const seccion = new URLSearchParams(window.location.search).get('seccion') as VistaCurso | null
  return seccion && VISTAS_VALIDAS.has(seccion) ? seccion : 'inicio'
}

function tipoMaterial(mat: MaterialItem): TipoMaterial {
  if (mat.subtipo === 'VIDEO_YOUTUBE') return 'VIDEO'
  if (mat.mimeType === 'application/pdf') return 'PDF'
  return 'IMAGEN'
}

function etiquetaTipoMaterial(tipo: TipoMaterial): string {
  if (tipo === 'VIDEO') return 'Video de YouTube'
  if (tipo === 'PDF') return 'Documento PDF'
  return 'Imagen'
}

function urlArchivoEstudiante(cursoId: string, recursoId: string, disposicion: 'inline' | 'attachment'): string {
  return `/api/me/cursos/${cursoId}/recursos/${recursoId}/archivo?disposicion=${disposicion}`
}

function progresoRealCurso(curso: CursoEstudiante): number | null {
  if (curso.progreso.estado === 'CON_PROGRESO' && curso.progreso.porcentaje != null) {
    return curso.progreso.porcentaje
  }
  if (curso.progreso.estado === 'SIN_ACTIVIDAD') return 0
  return null
}

function IconoCalendario() {
  return (
    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  )
}

function IconoChevron() {
  return (
    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m6 9 6 6 6-6" />
    </svg>
  )
}

function IconoMaterial({ tipo }: { tipo: TipoMaterial }) {
  if (tipo === 'VIDEO') {
    return (
      <span className="ceMatIcono" aria-hidden="true">
        <svg viewBox="0 0 28 20" width="22" height="16" fill="none">
          <rect x="0.5" y="0.5" width="27" height="19" rx="4.5" fill="#e11d2e" />
          <polygon points="11.5,6.2 19,10 11.5,13.8" fill="#ffffff" />
        </svg>
      </span>
    )
  }
  if (tipo === 'PDF') {
    return (
      <span className="ceMatIcono" aria-hidden="true">
        <svg viewBox="0 0 24 28" width="18" height="22" fill="none">
          <path d="M3 2.5C3 1.4 3.9 0.5 5 0.5H15.2L21 6.3V25.5C21 26.6 20.1 27.5 19 27.5H5C3.9 27.5 3 26.6 3 25.5V2.5Z" fill="#d94158" />
          <path d="M15.2 0.5V5.3C15.2 5.85 15.65 6.3 16.2 6.3H21L15.2 0.5Z" fill="#ff9ca9" />
          <text x="12" y="19.5" textAnchor="middle" fill="#ffffff" fontSize="6.7" fontWeight="800" fontFamily="system-ui, sans-serif">PDF</text>
        </svg>
      </span>
    )
  }
  return (
    <span className="ceMatIcono" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="4" width="18" height="16" rx="2.5" />
        <circle cx="8.5" cy="9.2" r="1.5" fill="currentColor" stroke="none" />
        <path d="m21 16-5-5-6 6-2.5-2.5L3 19" />
      </svg>
    </span>
  )
}

function MiniaturaMaterial({
  cursoId,
  mat,
  tipo,
}: {
  cursoId: string
  mat: MaterialItem
  tipo: TipoMaterial
}) {
  const [fallo, setFallo] = useState(false)
  if (tipo === 'PDF' || fallo) {
    return (
      <div className="ceMatThumb fallback" aria-hidden="true">
        <IconoMaterial tipo={tipo} />
      </div>
    )
  }
  const src = tipo === 'VIDEO' && mat.youtubeVideoId
    ? `https://img.youtube.com/vi/${mat.youtubeVideoId}/mqdefault.jpg`
    : tipo === 'IMAGEN'
      ? urlArchivoEstudiante(cursoId, mat.id, 'inline')
      : null
  if (!src) {
    return (
      <div className="ceMatThumb fallback" aria-hidden="true">
        <IconoMaterial tipo={tipo} />
      </div>
    )
  }
  return (
    <div className="ceMatThumb">
      <img src={src} alt="" loading="lazy" onError={() => setFallo(true)} />
      {tipo === 'VIDEO' && (
        <span className="ceMatThumbPlay" aria-hidden="true">▶</span>
      )}
    </div>
  )
}

export function CursoEstudianteVista({ cursoId, ir }: { cursoId: string; ir: (destino: string) => void }) {
  return <CursoEstudianteContenido key={cursoId} cursoId={cursoId} ir={ir} />
}

function CursoEstudianteContenido({ cursoId, ir }: { cursoId: string; ir: (destino: string) => void }) {
  const { notificar } = useNotificaciones()
  const [curso, setCurso] = useState<CursoEstudiante | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [vista, setVista] = useState<VistaCurso>(() => leerSeccionUrl())
  const [descAbierta, setDescAbierta] = useState(false)
  const [busquedaMat, setBusquedaMat] = useState('')
  const [filtroTipoMat, setFiltroTipoMat] = useState<FiltroTipoMaterial>('TODOS')
  const [visorMaterial, setVisorMaterial] = useState<MaterialItem | null>(null)
  const [paginaFichas, setPaginaFichas] = useState<Pagina<FichaEstudianteResumen> | null>(null)
  const [errorFichas, setErrorFichas] = useState('')
  const [fichaAbiertaId, setFichaAbiertaId] = useState<string | null>(null)
  const [modalAmpliacionAbierto, setModalAmpliacionAbierto] = useState(false)
  const [motivoAmpliacion, setMotivoAmpliacion] = useState('')
  const [errorAmpliacion, setErrorAmpliacion] = useState('')
  const [enviandoAmpliacion, setEnviandoAmpliacion] = useState(false)
  const [recargaCurso, setRecargaCurso] = useState(0)

  const fichas = paginaFichas?.items ?? []

  const materialesFiltrados = useMemo(() => {
    const lista = curso?.materiales ?? []
    const q = busquedaMat.trim().toLowerCase()
    return lista.filter(mat => {
      const tipo = tipoMaterial(mat)
      if (filtroTipoMat !== 'TODOS' && tipo !== filtroTipoMat) return false
      if (q && !mat.titulo.toLowerCase().includes(q) && !etiquetaTipoMaterial(tipo).toLowerCase().includes(q)) {
        return false
      }
      return true
    })
  }, [curso, busquedaMat, filtroTipoMat])

  useEffect(() => {
    const alPopState = () => setVista(leerSeccionUrl())
    window.addEventListener('popstate', alPopState)
    return () => window.removeEventListener('popstate', alPopState)
  }, [])

  function abrirVista(siguiente: VistaCurso) {
    setVista(siguiente)
    const url = siguiente === 'inicio' ? `/cursos/${cursoId}` : `/cursos/${cursoId}?seccion=${siguiente}`
    if (`${window.location.pathname}${window.location.search}` !== url) {
      window.history.pushState({}, '', url)
    }
  }

  useEffect(() => {
    let vigente = true
    const vacia: Pagina<FichaEstudianteResumen> = { items: [], page: 0, size: 10, totalElements: 0, totalPages: 0 }
    Promise.all([
      api<CursoEstudiante>(`/api/me/cursos/${cursoId}`),
      api<Pagina<FichaEstudianteResumen>>(`/api/me/cursos/${cursoId}/fichas?page=0&size=10`).catch(err => {
        if (vigente) setErrorFichas(textoError(err, 'No se pudieron cargar las fichas de refuerzo.'))
        return vacia
      }),
    ])
      .then(([datos, fichasCurso]) => {
        if (!vigente) return
        setError('')
        setCurso(datos)
        setPaginaFichas(fichasCurso)
      })
      .catch(fallo => { if (vigente) setError(textoError(fallo, 'No se pudo cargar el curso.')) })
      .finally(() => { if (vigente) setCargando(false) })
    return () => { vigente = false }
  }, [cursoId, recargaCurso])

  async function enviarSolicitudAmpliacion(evento: FormEvent) {
    evento.preventDefault()
    if (enviandoAmpliacion) return
    const texto = motivoAmpliacion.trim()
    if (texto.length < 5) {
      setErrorAmpliacion('Describe brevemente el motivo de tu solicitud (mínimo 5 caracteres).')
      return
    }
    setEnviandoAmpliacion(true)
    setErrorAmpliacion('')
    try {
      await api<SolicitudAmpliacion>(`/api/me/cursos/${cursoId}/ampliaciones`, {
        method: 'POST',
        body: JSON.stringify({ motivo: texto }),
      })
      setModalAmpliacionAbierto(false)
      setMotivoAmpliacion('')
      setRecargaCurso(v => v + 1)
      notificar({ tipo: 'exito', mensaje: 'Solicitud de ampliación enviada a tu docente.' })
    } catch (fallo) {
      setErrorAmpliacion(textoError(fallo))
    } finally {
      setEnviandoAmpliacion(false)
    }
  }

  async function cambiarPaginaFichas(nuevaPagina: number) {
    setErrorFichas('')
    try {
      const datos = await api<Pagina<FichaEstudianteResumen>>(
        `/api/me/cursos/${cursoId}/fichas?page=${nuevaPagina}&size=10`,
      )
      setPaginaFichas(datos)
    } catch (err) {
      setErrorFichas(textoError(err))
    }
  }

  function abrirExploradorModelo(modelo: CursoEstudiante['modelosAnatomicos'][number]) {
    if (!curso) return
    guardarContextoCursoExplorador({
      cursoId: curso.cursoId,
      cursoNombre: curso.nombre,
      estructuras: modelo.estructuras,
    })
    ir('/explorador/ojo')
  }

  function accederExploracion() {
    if (!curso) return
    const modelos = curso.modelosAnatomicos
    if (modelos.length === 1) {
      const unico = modelos[0]
      if (infoVisualAnatomia(unico.unidadSlug, unico.unidadNombre).visor3dCompatible) {
        abrirExploradorModelo(unico)
        return
      }
    }
    abrirVista('anatomia')
  }

  if (cargando) {
    return (
      <section className="ceViewport" aria-label="Cargando curso">
        <div className="ceContenedor">
          <p className="ceEstadoTexto" role="status">Cargando curso…</p>
        </div>
      </section>
    )
  }

  if (error || !curso) {
    return (
      <section className="ceViewport" aria-label="Acceso al curso">
        <div className="ceContenedor">
          <div className="ceEstadoError" role="alert">
            <span>{error || 'El curso no está disponible o no cuentas con una inscripción activa.'}</span>
            <button type="button" className="papBtnRestaurar" onClick={() => ir('/mis-cursos')}>
              Volver a Mis cursos
            </button>
          </div>
        </div>
      </section>
    )
  }

  const plazo = curso.plazoEducativo
  const puedeIniciarEvaluaciones = plazo ? plazo.puedeIniciarEvaluaciones : true
  const ultimaSolicitud = curso.solicitudesAmpliacion?.[0] ?? null
  const progreso = progresoRealCurso(curso)

  const estadoPractica = !curso.practicaCurso.disponible
    ? { texto: 'Sin configurar', clase: '' }
    : curso.practicaCurso.tieneIntentoActivo
      ? { texto: 'En curso', clase: 'curso' }
      : curso.practicaCurso.estado === 'COMPLETADA'
        ? { texto: 'Completada', clase: 'aprobado' }
        : !puedeIniciarEvaluaciones
          ? { texto: 'Plazo finalizado', clase: 'bloqueado' }
          : null

  const estadoExamen = !curso.examenFinal
    ? { texto: 'No configurado', clase: '' }
    : curso.examenFinal.tieneIntentoActivo
      ? { texto: 'En curso', clase: 'curso' }
      : curso.examenFinal.estadoReal === 'APROBADO'
        ? { texto: 'Aprobado', clase: 'aprobado' }
        : !puedeIniciarEvaluaciones
          ? { texto: 'Plazo finalizado', clase: 'bloqueado' }
          : curso.examenFinal.intentosRestantes === 0
            ? { texto: 'Sin intentos', clase: 'bloqueado' }
            : curso.examenFinal.cantidadPreguntas === 0
              ? { texto: 'No disponible', clase: 'bloqueado' }
              : null

  const botonVolver = (
    <button
      type="button"
      className="papBtnRestaurar ceVolver"
      onClick={() => (vista === 'inicio' ? ir('/mis-cursos') : abrirVista('inicio'))}
    >
      <span aria-hidden="true">←</span> Volver
    </button>
  )

  const tituloEncabezado = vista === 'inicio'
    ? curso.nombre
    : vista === 'anatomia'
      ? 'Exploración anatómica'
      : vista === 'materiales'
        ? 'Materiales y videos'
        : 'Fichas de refuerzo'

  const subtituloEncabezado = vista === 'inicio' ? curso.docenteNombre : curso.nombre

  return (
    <section className="ceViewport" aria-label={tituloEncabezado}>
      <div className="ceCurvaDecorativa izq" aria-hidden="true" />
      <div className="ceCurvaDecorativa der" aria-hidden="true" />

      <div className="ceContenedor">
        <AdminEncabezado titulo={tituloEncabezado} descripcion={subtituloEncabezado} accion={botonVolver} />

        {vista === 'inicio' && (
          <>
            <div className="ceResumenPanel">
              {plazo?.fechaLimiteEfectiva && (
                <div className="ceResumenFila">
                  <div className={`cePlazoLinea${plazo.estadoEducativo === 'FINALIZADO' ? ' vencido' : ''}`}>
                    <IconoCalendario />
                    <span>
                      {plazo.estadoEducativo === 'FINALIZADO'
                        ? `Finalizó el ${formatearFechaHora(plazo.fechaLimiteEfectiva)}`
                        : `Fecha límite: ${formatearFechaHora(plazo.fechaLimiteEfectiva)}`}
                    </span>
                    {plazo.estadoEducativo === 'FINALIZADO' && (
                      <span className="ceEstadoEtiqueta vencido">Finalizado</span>
                    )}
                    {plazo.estadoEducativo === 'AMPLIADO' && (
                      <span className="ceEstadoEtiqueta ampliado">Plazo ampliado</span>
                    )}
                  </div>

                  {plazo.puedeSolicitarAmpliacion && (
                    <button
                      type="button"
                      className="papBtnRestaurar ceBtnCompacto"
                      onClick={() => {
                        setErrorAmpliacion('')
                        setMotivoAmpliacion('')
                        setModalAmpliacionAbierto(true)
                      }}
                    >
                      Solicitar ampliación
                    </button>
                  )}
                </div>
              )}

              {ultimaSolicitud && (
                <div className="ceSolicitudEstado">
                  <span className={`ceEstadoEtiqueta ${ultimaSolicitud.estado === 'APROBADA' ? 'aprobado' : ultimaSolicitud.estado === 'RECHAZADA' ? 'bloqueado' : 'pendiente'}`}>
                    {ultimaSolicitud.estado === 'PENDIENTE'
                      ? 'Solicitud pendiente'
                      : ultimaSolicitud.estado === 'APROBADA'
                        ? 'Ampliación aprobada'
                        : 'Solicitud rechazada'}
                  </span>
                  <span>
                    {ultimaSolicitud.estado === 'PENDIENTE'
                      ? 'En revisión por tu docente.'
                      : ultimaSolicitud.estado === 'APROBADA' && ultimaSolicitud.fechaLimiteOtorgada
                        ? `Nuevo plazo hasta ${formatearFechaHora(ultimaSolicitud.fechaLimiteOtorgada)}.`
                        : 'Se mantiene el plazo vigente.'}
                    {ultimaSolicitud.comentarioDocente ? ` ${ultimaSolicitud.comentarioDocente}` : ''}
                  </span>
                </div>
              )}

              <div className="ceProgresoBloque">
                <div className="ceProgresoCabecera">
                  <span>Progreso del curso</span>
                  <strong>{progreso != null ? `${progreso}%` : '—'}</strong>
                </div>
                <div
                  className="ceProgresoBarra"
                  role="progressbar"
                  aria-label={`Progreso de ${curso.nombre}`}
                  aria-valuenow={progreso ?? 0}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuetext={progreso != null ? `${progreso}%` : 'Sin actividades evaluables'}
                >
                  <span style={{ width: `${progreso ?? 0}%` }} />
                </div>
              </div>

              {curso.descripcion && (
                <div className="cePlegable">
                  <button
                    type="button"
                    className="cePlegableBtn"
                    aria-expanded={descAbierta}
                    aria-controls="ceDescCurso"
                    onClick={() => setDescAbierta(actual => !actual)}
                  >
                    <span>Descripción del curso</span>
                    <IconoChevron />
                  </button>
                  {descAbierta && <p id="ceDescCurso" className="cePlegableCuerpo">{curso.descripcion}</p>}
                </div>
              )}
            </div>

            <div className="ceGrupo">
              <h2 className="ceGrupoTitulo">Aprendizaje</h2>
              <div className="ceAprendizajeGrid">
                <button type="button" className="ceAprendizajeCard" onClick={accederExploracion}>
                  <span className="ceAprendizajeIzq">
                    <span className="ceAccesoIcono cian" aria-hidden="true">
                      <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    </span>
                    <strong>Exploración anatómica</strong>
                  </span>
                  <span className="ceAccesoFlecha" aria-hidden="true">→</span>
                </button>

                <button type="button" className="ceAprendizajeCard" onClick={() => abrirVista('materiales')}>
                  <span className="ceAprendizajeIzq">
                    <span className="ceAccesoIcono" aria-hidden="true">
                      <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
                      </svg>
                    </span>
                    <strong>Materiales y videos</strong>
                  </span>
                  <span className="ceAccesoFlecha" aria-hidden="true">→</span>
                </button>
              </div>
            </div>

            <div className="ceGrupo">
              <h2 className="ceGrupoTitulo">Evaluaciones</h2>
              <div className="ceBloqueLista">
                <div className="ceBloqueFila">
                  <div className="ceBloqueFilaIzq">
                    <span className="ceFilaIconoChico" aria-hidden="true">
                      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M9 11l3 3L22 4" />
                        <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
                      </svg>
                    </span>
                    <div className="ceBloqueFilaTexto">
                      <strong>Práctica del curso</strong>
                      {estadoPractica && (
                        <span className={`ceEstadoEtiqueta ${estadoPractica.clase}`}>{estadoPractica.texto}</span>
                      )}
                    </div>
                  </div>
                  <div className="ceBloqueFilaAccion">
                    {curso.practicaCurso.disponible ? (
                      <button
                        type="button"
                        className={curso.practicaCurso.tieneIntentoActivo ? 'bibActNuevaBtn ceBtnCompacto' : 'papBtnRestaurar ceBtnCompacto'}
                        onClick={() => ir(`/cursos/${curso.cursoId}/practica`)}
                      >
                        {curso.practicaCurso.tieneIntentoActivo ? 'Continuar práctica →' : 'Ir a la práctica →'}
                      </button>
                    ) : null}
                  </div>
                </div>

                <div className="ceBloqueFila">
                  <div className="ceBloqueFilaIzq">
                    <span className="ceFilaIconoChico" aria-hidden="true">
                      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                        <path d="M6 12v5c3 3 9 3 12 0v-5" />
                      </svg>
                    </span>
                    <div className="ceBloqueFilaTexto">
                      <strong>Examen final</strong>
                      {estadoExamen && (
                        <span className={`ceEstadoEtiqueta ${estadoExamen.clase}`}>{estadoExamen.texto}</span>
                      )}
                    </div>
                  </div>
                  <div className="ceBloqueFilaAccion">
                    {curso.examenFinal ? (
                      <button
                        type="button"
                        className={curso.examenFinal.tieneIntentoActivo ? 'bibActNuevaBtn ceBtnCompacto' : 'papBtnRestaurar ceBtnCompacto'}
                        onClick={() => ir(`/cursos/${curso.cursoId}/examen`)}
                      >
                        {curso.examenFinal.tieneIntentoActivo
                          ? 'Continuar examen →'
                          : !puedeIniciarEvaluaciones || curso.examenFinal.intentosRestantes === 0
                            ? 'Ver examen →'
                            : 'Ir al examen →'}
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>

            <div className="ceGrupo">
              <h2 className="ceGrupoTitulo">Fichas de refuerzo</h2>
              <div className="ceBloqueLista">
                <div className="ceBloqueFila">
                  <div className="ceBloqueFilaIzq">
                    <span className="ceFilaIconoChico" aria-hidden="true">
                      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                        <path d="M14 2v6h6M8 13h8M8 17h5" />
                      </svg>
                    </span>
                    <div className="ceBloqueFilaTexto">
                      <strong>Fichas de refuerzo</strong>
                    </div>
                  </div>
                  <div className="ceBloqueFilaAccion">
                    <button
                      type="button"
                      className="papBtnRestaurar ceBtnCompacto"
                      onClick={() => abrirVista('fichas')}
                    >
                      Ver fichas →
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {vista === 'anatomia' && (
          curso.modelosAnatomicos.length === 0 ? (
            <p className="ceEstadoTexto">Este curso todavía no tiene modelos anatómicos asociados.</p>
          ) : (
            <ul className="ceModelosGrid">
              {curso.modelosAnatomicos.map(modelo => {
                const visual = infoVisualAnatomia(modelo.unidadSlug, modelo.unidadNombre)
                return (
                  <li key={modelo.modeloId} className="ceModeloCard">
                    <img src={visual.imagen} alt="" draggable="false" />
                    <h2>{modelo.unidadNombre}</h2>
                    {visual.visor3dCompatible ? (
                      <button
                        type="button"
                        className="bibActNuevaBtn ceBtnCompacto"
                        onClick={() => abrirExploradorModelo(modelo)}
                      >
                        Explorar 3D →
                      </button>
                    ) : (
                      <span className="ceEstadoEtiqueta">Próximamente</span>
                    )}
                  </li>
                )
              })}
            </ul>
          )
        )}

        {vista === 'materiales' && (
          curso.materiales.length === 0 ? (
            <p className="ceEstadoTexto">No hay materiales ni videos publicados en este curso.</p>
          ) : (
            <div className="ceMatVista papVista">
              <div className="ceMatFiltros" role="search">
                <div className="papBuscadorWrap">
                  <span className="papBuscadorIcono" aria-hidden="true"><IconoLupaPapelera /></span>
                  <input
                    type="search"
                    className="papInput"
                    aria-label="Buscar recursos"
                    placeholder="Buscar recursos..."
                    value={busquedaMat}
                    onChange={evento => setBusquedaMat(evento.target.value)}
                  />
                </div>
                <select
                  className="papSelect"
                  aria-label="Filtrar por tipo de recurso"
                  value={filtroTipoMat}
                  onChange={evento => setFiltroTipoMat(evento.target.value as FiltroTipoMaterial)}
                >
                  <option value="TODOS">Todos los tipos</option>
                  <option value="PDF">Documento PDF</option>
                  <option value="IMAGEN">Imagen</option>
                  <option value="VIDEO">Video de YouTube</option>
                </select>
              </div>

              {materialesFiltrados.length === 0 ? (
                <div className="ceMatVacio">
                  <p className="ceEstadoTexto">No se encontraron recursos con los filtros actuales.</p>
                  <button
                    type="button"
                    className="papBtnRestaurar ceBtnCompacto"
                    onClick={() => { setBusquedaMat(''); setFiltroTipoMat('TODOS') }}
                  >
                    Limpiar filtros
                  </button>
                </div>
              ) : (
                <ul className="ceMatLista">
                  {materialesFiltrados.map(mat => {
                    const tipo = tipoMaterial(mat)
                    return (
                      <li key={mat.id} className="ceMatCard">
                        <div className="ceMatCardIzq">
                          <MiniaturaMaterial cursoId={curso.cursoId} mat={mat} tipo={tipo} />
                          <div className="ceFilaTexto">
                            <strong>{mat.titulo}</strong>
                            <span>{etiquetaTipoMaterial(tipo)}</span>
                          </div>
                        </div>
                        <div className="ceFilaAcciones">
                          <button type="button" className="bibActNuevaBtn ceBtnCompacto ceMatAbrirBtn" onClick={() => setVisorMaterial(mat)}>
                            Abrir
                          </button>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          )
        )}

        {vista === 'fichas' && (
          <>
            {errorFichas && <div className="ceEstadoError" role="alert">{errorFichas}</div>}

            {fichas.length === 0 ? (
              <p className="ceEstadoTexto">No tienes fichas de refuerzo publicadas en este curso.</p>
            ) : (
              <ul className="ceListaCompacta">
                {fichas.map(f => (
                  <li key={f.id} className="ceFilaRecurso">
                    <div className="ceFilaIzq">
                      <span className="ceFilaIconoChico" aria-hidden="true">
                        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                          <path d="M14 2v6h6M8 13h8M8 17h5" />
                        </svg>
                      </span>
                      <div className="ceFilaTexto">
                        <strong>{f.titulo}</strong>
                        <span>
                          {[f.unidadNombre, f.estructuraNombre, formatearFechaNumerica(f.actualizadoEn, '')]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </div>
                    </div>
                    <div className="ceFilaAcciones">
                      <button type="button" className="bibActNuevaBtn ceBtnCompacto" onClick={() => setFichaAbiertaId(f.id)}>
                        Ver ficha
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {paginaFichas && paginaFichas.totalPages > 1 && (
              <nav className="cePaginacion" aria-label="Paginación de fichas de refuerzo">
                <button
                  type="button"
                  className="papPagBtn"
                  disabled={paginaFichas.page === 0}
                  onClick={() => { void cambiarPaginaFichas(Math.max(0, paginaFichas.page - 1)) }}
                >
                  Anterior
                </button>
                <span>
                  Página {paginaFichas.page + 1} de {paginaFichas.totalPages} ({paginaFichas.totalElements})
                </span>
                <button
                  type="button"
                  className="papPagBtn"
                  disabled={paginaFichas.page + 1 >= paginaFichas.totalPages}
                  onClick={() => { void cambiarPaginaFichas(paginaFichas.page + 1) }}
                >
                  Siguiente
                </button>
              </nav>
            )}
          </>
        )}
      </div>

      {visorMaterial && (
        <VisorRecurso
          recurso={visorMaterial}
          urlArchivo={visorMaterial.subtipo === 'ARCHIVO' ? urlArchivoEstudiante(curso.cursoId, visorMaterial.id, 'inline') : null}
          urlDescarga={visorMaterial.subtipo === 'ARCHIVO' ? urlArchivoEstudiante(curso.cursoId, visorMaterial.id, 'attachment') : null}
          onCerrar={() => setVisorMaterial(null)}
        />
      )}

      {fichaAbiertaId && (
        <ModalFichaRefuerzo
          key={`${curso.cursoId}-${fichaAbiertaId}`}
          cursoId={curso.cursoId}
          fichaId={fichaAbiertaId}
          onCerrar={() => setFichaAbiertaId(null)}
        />
      )}

      <ModalAccesible
        abierto={modalAmpliacionAbierto}
        onCerrar={() => { if (!enviandoAmpliacion) setModalAmpliacionAbierto(false) }}
        titulo="Solicitar ampliación de plazo"
        icono={<IconoCalendario />}
        cerrarBloqueado={enviandoAmpliacion}
        claseAdicional="papModalConfirmacion papModalRestaurar"
        pie={
          <>
            <button
              type="button"
              className="papModalBtn"
              disabled={enviandoAmpliacion}
              onClick={() => setModalAmpliacionAbierto(false)}
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="ceFormAmpliacion"
              className="papModalBtn principal"
              disabled={enviandoAmpliacion}
              aria-busy={enviandoAmpliacion}
            >
              {enviandoAmpliacion ? 'Enviando…' : 'Enviar solicitud'}
            </button>
          </>
        }
      >
        {plazo?.fechaLimiteEfectiva && (
          <div className="ceModalAmpliacionMeta">
            <span>Fecha límite actual</span>
            <strong>{formatearFechaHora(plazo.fechaLimiteEfectiva)}</strong>
          </div>
        )}
        <form id="ceFormAmpliacion" className="ceModalForm" onSubmit={evento => void enviarSolicitudAmpliacion(evento)} noValidate>
          <label className="ceModalCampo">
            <span>Motivo de la solicitud</span>
            <textarea
              className="ceModalTextarea"
              rows={4}
              maxLength={1000}
              value={motivoAmpliacion}
              disabled={enviandoAmpliacion}
              onChange={evento => { setMotivoAmpliacion(evento.target.value); setErrorAmpliacion('') }}
              placeholder="Explica brevemente por qué necesitas más tiempo."
              required
            />
          </label>
          <p className="ceModalNota">
            Tu docente revisará la solicitud. El plazo actual no cambiará hasta su aprobación.
          </p>
          {errorAmpliacion && <p className="papModalError" role="alert">{errorAmpliacion}</p>}
        </form>
      </ModalAccesible>
    </section>
  )
}

function ModalFichaRefuerzo({
  cursoId,
  fichaId,
  onCerrar,
}: {
  cursoId: string
  fichaId: string
  onCerrar: () => void
}) {
  const [detalle, setDetalle] = useState<FichaEstudianteDetalle | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let vigente = true
    api<FichaEstudianteDetalle>(`/api/me/cursos/${cursoId}/fichas/${fichaId}`)
      .then(datos => { if (vigente) { setError(''); setDetalle(datos) } })
      .catch(err => { if (vigente) setError(textoError(err, 'No se pudo cargar la ficha de refuerzo.')) })
      .finally(() => { if (vigente) setCargando(false) })
    return () => { vigente = false }
  }, [cursoId, fichaId])

  return (
    <ModalAccesible
      abierto
      onCerrar={onCerrar}
      titulo={detalle?.titulo ?? 'Ficha de refuerzo'}
      claseAdicional="papModalConfirmacion"
      pie={
        <button type="button" className="papModalBtn" onClick={onCerrar}>
          Cerrar
        </button>
      }
    >
      {cargando ? (
        <p className="ceEstadoTexto" role="status">Cargando ficha de refuerzo…</p>
      ) : error || !detalle ? (
        <p className="papModalError" role="alert">{error || 'La ficha no está disponible.'}</p>
      ) : (
        <>
          <p className="ceFichaMeta">
            {[
              detalle.docenteNombre,
              detalle.unidadNombre,
              detalle.estructuraNombre,
              formatearFechaNumerica(detalle.actualizadoEn, ''),
            ].filter(Boolean).join(' · ')}
          </p>
          <article
            className="ceFichaCuerpo"
            dangerouslySetInnerHTML={{ __html: sanitizarHtmlApunte(detalle.contenido) }}
          />
        </>
      )}
    </ModalAccesible>
  )
}
