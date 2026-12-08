import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { useNotificaciones } from '../../components/Notificaciones'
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
import {
  formatearFechaCorta as fecha,
  formatearFechaHora,
  formatearTamanoArchivo as formatearTamano,
} from '../../lib/formato'
import { sanitizarHtmlApunte } from '../apuntes/sanitizarHtmlApunte'
import { guardarContextoCursoExplorador, infoVisualAnatomia } from './anatomiaVisual'
import './invitacion-estudiante.css'

type PestanaCurso = 'resumen' | 'anatomia' | 'materiales' | 'fichas' | 'practicas' | 'examen'
type FiltroMaterial = 'TODOS' | 'PDF' | 'IMAGEN' | 'VIDEO'
type MaterialItem = CursoEstudiante['materiales'][number]

const ESTADO_PRACTICA: Record<string, { texto: string; clase: string }> = {
  COMPLETADA: { texto: 'Completada', clase: 'estBadgeExito' },
  EN_CURSO: { texto: 'En curso', clase: 'estBadgeCian' },
  SIN_INTENTOS: { texto: 'Sin iniciar', clase: 'estBadgeNeutro' },
}

const ESTADO_EXAMEN: Record<string, { texto: string; clase: string }> = {
  APROBADO: { texto: 'Aprobado', clase: 'estBadgeExito' },
  REPROBADO: { texto: 'No aprobado', clase: 'estBadgeError' },
  PENDIENTE: { texto: 'Pendiente', clase: 'estBadgeVioleta' },
}

function tipoMaterial(mat: MaterialItem): Exclude<FiltroMaterial, 'TODOS'> {
  if (mat.subtipo === 'VIDEO_YOUTUBE') return 'VIDEO'
  if (mat.mimeType === 'application/pdf') return 'PDF'
  return 'IMAGEN'
}

function urlArchivoEstudiante(cursoId: string, recursoId: string, disposicion: 'inline' | 'attachment'): string {
  return `/api/me/cursos/${cursoId}/recursos/${recursoId}/archivo?disposicion=${disposicion}`
}

function IconoMaterial({ tipo }: { tipo: Exclude<FiltroMaterial, 'TODOS'> }) {
  if (tipo === 'VIDEO') {
    return <span className="estMatIcono video" aria-hidden="true">
      <svg viewBox="0 0 28 20" width="22" height="16" fill="none">
        <rect x="0.5" y="0.5" width="27" height="19" rx="4.5" fill="#e11d2e" />
        <polygon points="11.5,6.2 19,10 11.5,13.8" fill="#ffffff" />
      </svg>
    </span>
  }
  if (tipo === 'PDF') {
    return <span className="estMatIcono pdf" aria-hidden="true">
      <svg viewBox="0 0 24 28" width="20" height="24" fill="none">
        <path d="M3 2.5C3 1.4 3.9 0.5 5 0.5H15.2L21 6.3V25.5C21 26.6 20.1 27.5 19 27.5H5C3.9 27.5 3 26.6 3 25.5V2.5Z" fill="#d94158" />
        <path d="M15.2 0.5V5.3C15.2 5.85 15.65 6.3 16.2 6.3H21L15.2 0.5Z" fill="#ff9ca9" />
        <text x="12" y="19.5" textAnchor="middle" fill="#ffffff" fontSize="6.7" fontWeight="800" fontFamily="system-ui, sans-serif">PDF</text>
      </svg>
    </span>
  }
  return <span className="estMatIcono imagen" aria-hidden="true">
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="16" rx="2.5" />
      <circle cx="8.5" cy="9.2" r="1.5" fill="currentColor" stroke="none" />
      <path d="m21 16-5-5-6 6-2.5-2.5L3 19" />
    </svg>
  </span>
}

function MiniaturaImagenAutorizada({
  src,
  alt,
  onClick,
}: {
  src: string
  alt: string
  onClick: () => void
}) {
  const [fallo, setFallo] = useState(false)
  if (fallo) return <IconoMaterial tipo="IMAGEN" />
  return (
    <button type="button" className="estMatMiniaturaBtn" onClick={onClick} aria-label={`Ampliar imagen ${alt}`}>
      <img src={src} alt={alt} loading="lazy" onError={() => setFallo(true)} />
    </button>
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
  const [pestana, setPestana] = useState<PestanaCurso>('resumen')
  const [filtroMaterial, setFiltroMaterial] = useState<FiltroMaterial>('TODOS')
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
  const totalFichas = paginaFichas?.totalElements ?? 0

  useEffect(() => {
    let vigente = true
    const vacia: Pagina<FichaEstudianteResumen> = { items: [], page: 0, size: 10, totalElements: 0, totalPages: 0 }
    Promise.all([
      api<CursoEstudiante>(`/api/me/cursos/${cursoId}`),
      api<Pagina<FichaEstudianteResumen>>(`/api/me/cursos/${cursoId}/fichas?page=0&size=10`).catch(err => {
        if (vigente) setErrorFichas(textoError(err, 'No se pudo cargar el curso.'))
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
        `/api/me/cursos/${cursoId}/fichas?page=${nuevaPagina}&size=10`
      )
      setPaginaFichas(datos)
    } catch (err) {
      setErrorFichas(textoError(err))
    }
  }

  useEffect(() => {
    if (!visorMaterial && !fichaAbiertaId && !modalAmpliacionAbierto) return
    const alEscape = (evento: KeyboardEvent) => {
      if (evento.key !== 'Escape') return
      if (modalAmpliacionAbierto && !enviandoAmpliacion) {
        setModalAmpliacionAbierto(false)
      } else if (fichaAbiertaId) {
        setFichaAbiertaId(null)
      } else {
        setVisorMaterial(null)
      }
    }
    document.addEventListener('keydown', alEscape)
    return () => document.removeEventListener('keydown', alEscape)
  }, [visorMaterial, fichaAbiertaId, modalAmpliacionAbierto, enviandoAmpliacion])

  const conteosMaterial = useMemo(() => {
    const lista = curso?.materiales ?? []
    const res = { TODOS: lista.length, PDF: 0, IMAGEN: 0, VIDEO: 0 }
    for (const m of lista) res[tipoMaterial(m)]++
    return res
  }, [curso])

  const materialesFiltrados = useMemo(() => {
    const lista = curso?.materiales ?? []
    if (filtroMaterial === 'TODOS') return lista
    return lista.filter(m => tipoMaterial(m) === filtroMaterial)
  }, [curso, filtroMaterial])

  function abrirExploradorModelo(modelo: CursoEstudiante['modelosAnatomicos'][number]) {
    if (!curso) return
    guardarContextoCursoExplorador({
      cursoId: curso.cursoId,
      cursoNombre: curso.nombre,
      estructuras: modelo.estructuras,
    })
    ir('/explorador/ojo')
  }

  if (cargando) {
    return <section className="estContenedor">
      <div className="estCard estEstadoCarga" role="status">Cargando curso privado…</div>
    </section>
  }

  if (error || !curso) {
    return <section className="estContenedor estContenedorAngosto" aria-label="Acceso al curso">
      <article className="estCard estCardError estCardInvitacionCentrada" role="alert">
        <h1>No tienes acceso a este curso</h1>
        <p className="estTextoCentrado">
          {error || 'El curso no está disponible o no cuentas con una inscripción activa.'}
        </p>
        <div className="estAccionesCentradas">
          <button type="button" className="estBtnPrimario" onClick={() => ir('/mis-cursos')}>
            Volver a Mis cursos
          </button>
          <button type="button" className="estBtnSecundario" onClick={() => ir('/unirse')}>
            Ingresar código de invitación
          </button>
        </div>
      </article>
    </section>
  }

  const primerModelo = curso.modelosAnatomicos[0]
  const visualCabecera = primerModelo
    ? infoVisualAnatomia(primerModelo.unidadSlug, primerModelo.unidadNombre)
    : null
  const plazo = curso.plazoEducativo
  const puedeIniciarEvaluaciones = plazo ? plazo.puedeIniciarEvaluaciones : true
  const ultimaSolicitud = curso.solicitudesAmpliacion?.[0] ?? null

  return <section className="estContenedor" aria-label={curso.nombre}>
    <nav className="estMigas" aria-label="Ubicación">
      <button type="button" className="estMigaVolver" onClick={() => ir('/mis-cursos')}>
        <span aria-hidden="true">‹</span> Mis cursos privados
      </button>
      <span className="estMigaSep" aria-hidden="true">/</span>
      <span className="estMigaActual">{curso.nombre}</span>
    </nav>

    <header className="estCard estCursoHero">
      <div className="estCursoHeroIzq">
        <div className="estCursoHeroThumb">
          {visualCabecera ? (
            <img src={visualCabecera.imagen} alt="" draggable="false" />
          ) : (
            <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
            </svg>
          )}
        </div>
        <div className="estCursoHeroInfo">
          <div className="estBadgesFila">
            <span className="estBadgeExito">Inscripción activa</span>
            <span className="estBadgeVioleta">Curso privado</span>
            {plazo?.estadoEducativo === 'FINALIZADO' && (
              <span className="estBadgeAviso">Finalizado</span>
            )}
            {plazo?.estadoEducativo === 'AMPLIADO' && (
              <span className="estBadgeCian">Plazo ampliado</span>
            )}
            {curso.duracionSemanas != null && (
              <span className="estBadgeNeutro">
                {curso.duracionSemanas} {curso.duracionSemanas === 1 ? 'semana' : 'semanas'}
              </span>
            )}
          </div>
          <h1>{curso.nombre}</h1>
          <p className="estDocenteLinea">
            Docente: <strong>{curso.docenteNombre}</strong> · Inscrito el {fecha(curso.inscritoEn)}
          </p>
          {curso.descripcion && <p className="estDescripcion">{curso.descripcion}</p>}
        </div>
      </div>

      <aside className="estCursoHeroProgreso" aria-label="Resumen de avance">
        <div className="estHeroProgTop">
          <span>
            {curso.progreso.estado === 'CON_PROGRESO' && curso.progreso.porcentaje === 100
              ? 'Curso completado'
              : curso.progreso.estado === 'CON_PROGRESO'
                ? 'Curso en progreso'
                : curso.progreso.estado === 'SIN_ACTIVIDAD'
                  ? 'Sin iniciar'
                  : 'Avance del curso'}
          </span>
          <strong>
            {curso.progreso.estado === 'CON_PROGRESO' && curso.progreso.porcentaje != null
              ? `${curso.progreso.porcentaje}%`
              : '—'}
          </strong>
        </div>
        {curso.progreso.estado === 'CON_PROGRESO' && curso.progreso.porcentaje != null ? (
          <>
            <div className="estProgresoBarra" role="progressbar" aria-valuenow={curso.progreso.porcentaje} aria-valuemin={0} aria-valuemax={100}>
              <span style={{ width: `${curso.progreso.porcentaje}%` }} />
            </div>
            <small>
              {[
                curso.practicaCurso.disponible
                  ? (curso.progreso.practicasCompletadas > 0 ? 'Práctica completada' : 'Práctica pendiente')
                  : null,
                curso.examenFinal
                  ? (curso.progreso.examenFinalEstado === 'APROBADO'
                    ? 'Examen aprobado'
                    : curso.progreso.examenFinalEstado === 'REPROBADO'
                      ? 'Examen no aprobado'
                      : 'Examen pendiente')
                  : null,
              ].filter(Boolean).join(' · ')}
            </small>
          </>
        ) : (
          <small>
            {curso.progreso.estado === 'SIN_ACTIVIDAD'
              ? 'Aún no registras entregas en la práctica ni en el examen.'
              : 'Este curso aún no tiene actividades evaluables configuradas.'}
          </small>
        )}

        <dl className="estHeroContadores">
          <div><dt>Modelos</dt><dd>{curso.modelosAnatomicos.length}</dd></div>
          <div><dt>Materiales</dt><dd>{curso.materiales.length}</dd></div>
          <div><dt>Práctica</dt><dd>{curso.practicaCurso.disponible ? `${curso.practicaCurso.totalPreguntas} preg.` : 'No'}</dd></div>
          <div><dt>Examen</dt><dd>{curso.examenFinal ? 'Sí' : 'No'}</dd></div>
        </dl>
      </aside>
    </header>

    {plazo?.fechaLimiteGeneral && (
      <section className={`estCard estPlazoBanda ${(plazo.estadoEducativo || 'VIGENTE').toLowerCase()}`} aria-label="Plazo educativo del curso">
        <div className="estPlazoBandaInfo">
          <div className="estPlazoBandaTop">
            <strong>
              {plazo.estadoEducativo === 'FINALIZADO'
                ? 'Período educativo finalizado'
                : plazo.estadoEducativo === 'AMPLIADO'
                  ? 'Ampliación individual vigente'
                  : 'Período educativo vigente'}
            </strong>
            {plazo.fechaLimiteEfectiva && (
              <span className="estPlazoFecha">
                {plazo.estadoEducativo === 'FINALIZADO'
                  ? `Venció el ${formatearFechaHora(plazo.fechaLimiteEfectiva)}`
                  : `Fecha límite: ${formatearFechaHora(plazo.fechaLimiteEfectiva)}`}
              </span>
            )}
          </div>
          <p className="estPlazoBandaTexto">
            {plazo.estadoEducativo === 'FINALIZADO'
              ? 'Conservas acceso a la exploración 3D, materiales, videos y resultados anteriores. Los nuevos intentos de práctica y examen están cerrados.'
              : plazo.estadoEducativo === 'AMPLIADO'
                ? 'Tu docente autorizó tiempo adicional individual para completar las evaluaciones pendientes de este curso.'
                : 'Puedes explorar los contenidos y rendir prácticas y evaluaciones dentro del plazo establecido.'}
          </p>
          {ultimaSolicitud && (
            <div className={`estPlazoSolicitudResumen ${ultimaSolicitud.estado.toLowerCase()}`}>
              <strong>
                {ultimaSolicitud.estado === 'PENDIENTE'
                  ? 'Solicitud de ampliación pendiente de revisión docente'
                  : ultimaSolicitud.estado === 'APROBADA'
                    ? `Solicitud aprobada${ultimaSolicitud.fechaLimiteOtorgada ? ` · Nuevo plazo hasta ${formatearFechaHora(ultimaSolicitud.fechaLimiteOtorgada)}` : ''}`
                    : 'Solicitud de ampliación rechazada · Se conserva tu plazo vigente'}
              </strong>
              {ultimaSolicitud.comentarioDocente && (
                <span>Comentario docente: {ultimaSolicitud.comentarioDocente}</span>
              )}
            </div>
          )}
        </div>
        {plazo.puedeSolicitarAmpliacion && (
          <div className="estPlazoBandaAccion">
            <button
              type="button"
              className="estBtnSecundario estBtnChico"
              onClick={() => {
                setErrorAmpliacion('')
                setMotivoAmpliacion('')
                setModalAmpliacionAbierto(true)
              }}
            >
              Solicitar ampliación
            </button>
          </div>
        )}
      </section>
    )}

    <div className="estTabsBarra" role="tablist" aria-label="Secciones del curso">
      {([
        ['resumen', 'Resumen', null],
        ['anatomia', 'Anatomía', curso.modelosAnatomicos.length],
        ['materiales', 'Materiales y videos', curso.materiales.length],
        ['fichas', 'Fichas asignadas', totalFichas],
        ['practicas', 'Práctica', curso.practicaCurso.disponible ? 1 : 0],
        ['examen', 'Examen final', curso.examenFinal ? 1 : 0],
      ] as [PestanaCurso, string, number | null][]).map(([id, etiqueta, conteo]) => (
        <button
          key={id}
          type="button"
          role="tab"
          id={`tab-${id}`}
          aria-selected={pestana === id}
          aria-controls={`panel-${id}`}
          className={`estTabBtn${pestana === id ? ' activo' : ''}`}
          onClick={() => setPestana(id)}
        >
          <span>{etiqueta}</span>
          {conteo !== null && <span className="estTabConteo">{conteo}</span>}
        </button>
      ))}
    </div>

    {pestana === 'resumen' && (
      <div id="panel-resumen" role="tabpanel" aria-labelledby="tab-resumen" className="estResumenGrid">
        <div className="estResumenCol">
          <article className="estCard estSeccionPanel">
            <div className="estPanelHeader">
              <h2>Anatomía del curso</h2>
              <button type="button" className="estLinkAccion" onClick={() => setPestana('anatomia')}>
                Ver sección →
              </button>
            </div>
            {curso.modelosAnatomicos.length === 0 ? (
              <p className="estTextoVacio">El docente aún no ha asociado modelos anatómicos a este curso.</p>
            ) : (
              <ul className="estMiniLista">
                {curso.modelosAnatomicos.slice(0, 3).map(modelo => {
                  const visual = infoVisualAnatomia(modelo.unidadSlug, modelo.unidadNombre)
                  return (
                    <li key={modelo.modeloId} className="estMiniFila">
                      <img className="estMiniThumb" src={visual.imagen} alt="" />
                      <div className="estMiniTexto">
                        <strong>{modelo.unidadNombre}</strong>
                        <span>
                          {visual.sistema}
                          {modelo.estructuras.length > 0 && ` · ${modelo.estructuras.length} ${modelo.estructuras.length === 1 ? 'estructura' : 'estructuras'}`}
                        </span>
                      </div>
                      {visual.visor3dCompatible && (
                        <button type="button" className="estBtnSecundario estBtnChico" onClick={() => abrirExploradorModelo(modelo)}>
                          Explorar 3D
                        </button>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </article>

          <article className="estCard estSeccionPanel">
            <div className="estPanelHeader">
              <h2>Materiales y videos</h2>
              <button type="button" className="estLinkAccion" onClick={() => setPestana('materiales')}>
                Ver todos ({curso.materiales.length}) →
              </button>
            </div>
            {curso.materiales.length === 0 ? (
              <p className="estTextoVacio">Todavía no hay archivos ni videos disponibles en este curso.</p>
            ) : (
              <ul className="estMiniLista">
                {curso.materiales.slice(0, 4).map(mat => {
                  const tipo = tipoMaterial(mat)
                  return (
                    <li key={mat.id} className="estMiniFila">
                      <IconoMaterial tipo={tipo} />
                      <div className="estMiniTexto">
                        <strong>{mat.titulo}</strong>
                        <span>
                          {tipo === 'VIDEO' ? 'Video de YouTube' : tipo === 'PDF' ? 'Documento PDF' : 'Imagen'}
                          {mat.tamanoBytes ? ` · ${formatearTamano(mat.tamanoBytes)}` : ''}
                        </span>
                      </div>
                      <button type="button" className="estBtnSecundario estBtnChico" onClick={() => setVisorMaterial(mat)}>
                        {tipo === 'VIDEO' ? 'Ver video' : tipo === 'PDF' ? 'Ver' : 'Ver'}
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </article>

          <article className="estCard estSeccionPanel">
            <div className="estPanelHeader">
              <h2>Fichas asignadas</h2>
              <button type="button" className="estLinkAccion" onClick={() => setPestana('fichas')}>
                Ver todas ({totalFichas}) →
              </button>
            </div>
            {fichas.length === 0 ? (
              <p className="estTextoVacio">Tu docente aún no ha publicado fichas personalizadas para ti en este curso.</p>
            ) : (
              <ul className="estMiniLista">
                {fichas.slice(0, 3).map(f => (
                  <li key={f.id} className="estMiniFila">
                    <span className="estFichaIcono" aria-hidden="true">
                      <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                        <path d="M14 2v6h6M8 13h8M8 17h5" />
                      </svg>
                    </span>
                    <div className="estMiniTexto">
                      <strong>{f.titulo}</strong>
                      <span>
                        Docente: {f.docenteNombre} · {fecha(f.actualizadoEn)}
                      </span>
                    </div>
                    <button type="button" className="estBtnSecundario estBtnChico" onClick={() => setFichaAbiertaId(f.id)}>
                      Ver ficha
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </article>
        </div>

        <div className="estResumenCol">
          <article className="estCard estSeccionPanel">
            <div className="estPanelHeader">
              <h2>Práctica del curso</h2>
              <button type="button" className="estLinkAccion" onClick={() => setPestana('practicas')}>
                Ver detalles →
              </button>
            </div>
            {!curso.practicaCurso.disponible ? (
              <p className="estTextoVacio">No hay preguntas prácticas asociadas a este curso todavía.</p>
            ) : (
              <div className="estExamenResumenBox">
                <div className="estBadgesFila">
                  <span className={(ESTADO_PRACTICA[curso.practicaCurso.estado] ?? ESTADO_PRACTICA.SIN_INTENTOS).clase}>
                    {(ESTADO_PRACTICA[curso.practicaCurso.estado] ?? ESTADO_PRACTICA.SIN_INTENTOS).texto}
                  </span>
                  <span className="estBadgeNeutro">
                    {curso.practicaCurso.totalPreguntas} {curso.practicaCurso.totalPreguntas === 1 ? 'pregunta' : 'preguntas'}
                  </span>
                  {curso.practicaCurso.mejorPorcentaje != null && (
                    <span className="estBadgeExito">Mejor: {curso.practicaCurso.mejorPorcentaje}%</span>
                  )}
                </div>
                <strong>Práctica integrada del curso</strong>
                <p>
                  {curso.practicaCurso.modalidades.length > 0
                    ? `Modalidades: ${curso.practicaCurso.modalidades.join(' · ')}.`
                    : 'Ejercita los contenidos del curso en un recorrido continuo.'}
                </p>
                <div className="estAcciones" style={{ marginTop: 8 }}>
                  <button
                    type="button"
                    className="estBtnPrimario estBtnChico"
                    onClick={() => ir(`/cursos/${curso.cursoId}/practica`)}
                  >
                    {curso.practicaCurso.tieneIntentoActivo
                      ? 'Continuar práctica →'
                      : curso.practicaCurso.estado === 'COMPLETADA'
                        ? 'Ir a la práctica →'
                        : 'Comenzar práctica →'}
                  </button>
                </div>
              </div>
            )}
          </article>

          <article className="estCard estSeccionPanel">
            <div className="estPanelHeader">
              <h2>Examen final</h2>
              <button type="button" className="estLinkAccion" onClick={() => setPestana('examen')}>
                Ver detalles →
              </button>
            </div>
            {!curso.examenFinal ? (
              <p className="estTextoVacio">Tu docente aún no ha configurado un examen final para este curso.</p>
            ) : (
              <div className="estExamenResumenBox">
                <div className="estBadgesFila">
                  <span className={(ESTADO_EXAMEN[curso.examenFinal.estadoReal] ?? ESTADO_EXAMEN.PENDIENTE).clase}>
                    {(ESTADO_EXAMEN[curso.examenFinal.estadoReal] ?? ESTADO_EXAMEN.PENDIENTE).texto}
                  </span>
                  <span className="estBadgeNeutro">{curso.examenFinal.cantidadPreguntas} preguntas</span>
                  {curso.examenFinal.tiempoLimiteMinutos != null && (
                    <span className="estBadgeNeutro">{curso.examenFinal.tiempoLimiteMinutos} min</span>
                  )}
                </div>
                <strong>{curso.examenFinal.titulo}</strong>
                {curso.examenFinal.instrucciones && <p>{curso.examenFinal.instrucciones}</p>}
              </div>
            )}
          </article>
        </div>
      </div>
    )}

    {pestana === 'anatomia' && (
      <div id="panel-anatomia" role="tabpanel" aria-labelledby="tab-anatomia">
        {curso.modelosAnatomicos.length === 0 ? (
          <article className="estCard estEstadoVacio compact">
            <h2>Sin modelos anatómicos asignados</h2>
            <p>Tu docente aún no ha vinculado modelos anatómicos a este curso.</p>
          </article>
        ) : (
          <ul className="estGridModelos">
            {curso.modelosAnatomicos.map(modelo => {
              const visual = infoVisualAnatomia(modelo.unidadSlug, modelo.unidadNombre)
              return (
                <li key={modelo.modeloId} className="estCard estModeloCard">
                  <div className="estModeloCabecera">
                    <div className="estModeloThumb">
                      <img src={visual.imagen} alt="" draggable="false" />
                    </div>
                    <div className="estModeloInfo">
                      <span className="estBadgeCian">{visual.sistema}</span>
                      <h2>{modelo.unidadNombre}</h2>
                      {modelo.versionActivo && <small>Versión: {modelo.versionActivo}</small>}
                    </div>
                  </div>

                  <div className="estModeloEstructuras">
                    <h3>Estructuras seleccionadas para el curso</h3>
                    {modelo.estructuras.length === 0 ? (
                      <p className="estTextoVacio">Modelo completo disponible para exploración general.</p>
                    ) : (
                      <ul className="estChipsEstructuras">
                        {modelo.estructuras.map(e => (
                          <li key={e.id}>{e.nombre}</li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="estModeloPie">
                    {visual.visor3dCompatible ? (
                      <button
                        type="button"
                        className="estBtnPrimario"
                        onClick={() => abrirExploradorModelo(modelo)}
                      >
                        Explorar en visor 3D →
                      </button>
                    ) : (
                      <span className="estBadgeNeutro">Visor 3D interactivo próximamente</span>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    )}

    {pestana === 'materiales' && (
      <div id="panel-materiales" role="tabpanel" aria-labelledby="tab-materiales" className="estBloqueSeccion">
        {curso.materiales.length > 0 && (
          <div className="estFiltrosPildoras" role="group" aria-label="Filtrar materiales por tipo">
            {([
              ['TODOS', 'Todos'],
              ['PDF', 'Documentos PDF'],
              ['IMAGEN', 'Imágenes'],
              ['VIDEO', 'Videos de YouTube'],
            ] as [FiltroMaterial, string][]).map(([clave, texto]) => (
              <button
                key={clave}
                type="button"
                className={`estFiltroBtn${filtroMaterial === clave ? ' activo' : ''}`}
                aria-pressed={filtroMaterial === clave}
                onClick={() => setFiltroMaterial(clave)}
              >
                <span>{texto}</span>
                <span className="estFiltroConteo">{conteosMaterial[clave]}</span>
              </button>
            ))}
          </div>
        )}

        {curso.materiales.length === 0 ? (
          <article className="estCard estEstadoVacio compact">
            <h2>Sin materiales ni videos todavía</h2>
            <p>Cuando tu docente publique documentos, imágenes o videos en este curso, aparecerán aquí.</p>
          </article>
        ) : materialesFiltrados.length === 0 ? (
          <article className="estCard estEstadoVacio compact">
            <h2>No hay recursos de este tipo</h2>
            <p>Cambia el filtro para ver los demás materiales publicados en el curso.</p>
          </article>
        ) : (
          <ul className="estListaMateriales">
            {materialesFiltrados.map(mat => {
              const tipo = tipoMaterial(mat)
              const urlInline = tipo !== 'VIDEO' ? urlArchivoEstudiante(curso.cursoId, mat.id, 'inline') : null
              const urlDescarga = tipo !== 'VIDEO' ? urlArchivoEstudiante(curso.cursoId, mat.id, 'attachment') : null

              return (
                <li key={mat.id} className="estCard estMaterialFila">
                  <div className="estMaterialIzq">
                    {tipo === 'IMAGEN' && urlInline ? (
                      <MiniaturaImagenAutorizada
                        src={urlInline}
                        alt={mat.titulo}
                        onClick={() => setVisorMaterial(mat)}
                      />
                    ) : (
                      <IconoMaterial tipo={tipo} />
                    )}

                    <div className="estMaterialInfo">
                      <div className="estBadgesFila">
                        <span className={tipo === 'VIDEO' ? 'estBadgeYoutube' : tipo === 'PDF' ? 'estBadgePdf' : 'estBadgeCian'}>
                          {tipo === 'VIDEO' ? 'YouTube' : tipo === 'PDF' ? 'PDF' : 'Imagen'}
                        </span>
                        {mat.modeloNombre && (
                          <span className="estBadgeNeutro">
                            {mat.modeloNombre}{mat.estructuraNombre ? ` · ${mat.estructuraNombre}` : ''}
                          </span>
                        )}
                      </div>
                      <h3>{mat.titulo}</h3>
                      <small className="estMetaLinea">
                        {tipo === 'VIDEO'
                          ? 'Video educativo en YouTube'
                          : `${mat.nombreOriginal ?? 'Archivo del curso'}${mat.tamanoBytes ? ` · ${formatearTamano(mat.tamanoBytes)}` : ''}`}
                      </small>
                    </div>
                  </div>

                  <div className="estMaterialAcciones">
                    {tipo === 'PDF' && urlDescarga && (
                      <>
                        <button type="button" className="estBtnPrimario estBtnChico" onClick={() => setVisorMaterial(mat)}>
                          Ver documento
                        </button>
                        <a href={urlDescarga} download className="estBtnSecundario estBtnChico">
                          Descargar
                        </a>
                      </>
                    )}
                    {tipo === 'IMAGEN' && urlDescarga && (
                      <>
                        <button type="button" className="estBtnPrimario estBtnChico" onClick={() => setVisorMaterial(mat)}>
                          Ver imagen
                        </button>
                        <a href={urlDescarga} download className="estBtnSecundario estBtnChico">
                          Descargar
                        </a>
                      </>
                    )}
                    {tipo === 'VIDEO' && (
                      <>
                        <button type="button" className="estBtnPrimario estBtnChico" onClick={() => setVisorMaterial(mat)}>
                          Ver video
                        </button>
                        {mat.urlExterna && (
                          <a
                            href={mat.urlExterna}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="estBtnSecundario estBtnChico"
                          >
                            Abrir en YouTube ↗
                          </a>
                        )}
                      </>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    )}

    {pestana === 'fichas' && (
      <div id="panel-fichas" role="tabpanel" aria-labelledby="tab-fichas" className="estBloqueSeccion">
        {errorFichas && <p className="estAlerta error" role="alert">{errorFichas}</p>}
        {fichas.length === 0 ? (
          <article className="estCard estEstadoVacio compact">
            <h2>Sin fichas asignadas publicadas</h2>
            <p>
              Cuando tu docente publique fichas de retroalimentación o síntesis dirigidas a ti en este curso, podrás consultarlas aquí. Tus apuntes personales permanecen separados en Mis apuntes.
            </p>
          </article>
        ) : (
          <ul className="estListaMateriales">
            {fichas.map(f => (
              <li key={f.id} className="estCard estMaterialFila">
                <div className="estMaterialIzq">
                  <span className="estFichaIcono" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <path d="M14 2v6h6M8 13h8M8 17h5" />
                    </svg>
                  </span>
                  <div className="estMaterialInfo">
                    <div className="estBadgesFila">
                      <span className="estBadgeVioleta">Ficha docente</span>
                      {(f.unidadNombre || f.estructuraNombre) && (
                        <span className="estBadgeCian">
                          {[f.unidadNombre, f.estructuraNombre].filter(Boolean).join(' · ')}
                        </span>
                      )}
                    </div>
                    <h3>{f.titulo}</h3>
                    {f.resumen && <p className="estMaterialDesc">{f.resumen}</p>}
                    <small className="estMetaLinea">
                      Docente: <strong>{f.docenteNombre}</strong> · Publicada el {fecha(f.actualizadoEn)}
                    </small>
                  </div>
                </div>
                <div className="estMaterialAcciones">
                  <button type="button" className="estBtnPrimario estBtnChico" onClick={() => setFichaAbiertaId(f.id)}>
                    Ver ficha
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
        {paginaFichas && paginaFichas.totalPages > 1 && (
          <nav className="estPaginador" aria-label="Paginación de fichas asignadas">
            <button
              type="button"
              className="estBtnSecundario estBtnChico"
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
              className="estBtnSecundario estBtnChico"
              disabled={paginaFichas.page + 1 >= paginaFichas.totalPages}
              onClick={() => { void cambiarPaginaFichas(paginaFichas.page + 1) }}
            >
              Siguiente
            </button>
          </nav>
        )}
      </div>
    )}

    {pestana === 'practicas' && (
      <div id="panel-practicas" role="tabpanel" aria-labelledby="tab-practicas" className="estBloqueSeccion">
        {!curso.practicaCurso.disponible ? (
          <article className="estCard estEstadoVacio compact">
            <h2>Sin práctica configurada</h2>
            <p>Tu docente aún no ha vinculado preguntas de práctica a este curso.</p>
          </article>
        ) : (
          <article className="estCard estExamenPanel">
            <div className="estBadgesFila">
              <span className={(ESTADO_PRACTICA[curso.practicaCurso.estado] ?? ESTADO_PRACTICA.SIN_INTENTOS).clase}>
                {(ESTADO_PRACTICA[curso.practicaCurso.estado] ?? ESTADO_PRACTICA.SIN_INTENTOS).texto}
              </span>
              <span className="estBadgeVioleta">Práctica integrada del curso</span>
              {curso.practicaCurso.modalidades.map(m => (
                <span key={m} className="estBadgeNeutro">{m}</span>
              ))}
            </div>

            <h2>Práctica del curso</h2>
            <p className="estDescripcion">
              Reúne en un solo recorrido continuo todas las preguntas prácticas seleccionadas por tu docente para este curso, con guardado automático y retroalimentación educativa al finalizar.
            </p>

            <dl className="estMetricasGrid">
              <div>
                <dt>Total preguntas</dt>
                <dd>{curso.practicaCurso.totalPreguntas}</dd>
              </div>
              <div>
                <dt>Puntaje máximo</dt>
                <dd>{curso.practicaCurso.puntajeMaximo} pts</dd>
              </div>
              <div>
                <dt>Intentos entregados</dt>
                <dd>{curso.practicaCurso.cantidadIntentos}</dd>
              </div>
              <div>
                <dt>Mejor resultado</dt>
                <dd>
                  {curso.practicaCurso.mejorPorcentaje != null && curso.practicaCurso.mejorPuntaje != null && curso.practicaCurso.puntajeMaximoMejor != null
                    ? `${curso.practicaCurso.mejorPorcentaje}% (${curso.practicaCurso.mejorPuntaje}/${curso.practicaCurso.puntajeMaximoMejor} pts)`
                    : 'Sin entregas'}
                </dd>
              </div>
            </dl>

            <small className="estMetaLinea">
              Compuesta por {curso.practicaCurso.cantidadActividadesOrigen}{' '}
              {curso.practicaCurso.cantidadActividadesOrigen === 1 ? 'actividad vinculada' : 'actividades vinculadas'} por tu docente.
              {curso.practicaCurso.tieneHistorialPrevio ? ' También conserva tus registros históricos previos.' : ''}
            </small>

            <div className="estAcciones">
              {curso.practicaCurso.tieneIntentoActivo ? (
                <button
                  type="button"
                  className="estBtnPrimario"
                  onClick={() => ir(`/cursos/${curso.cursoId}/practica`)}
                >
                  Continuar práctica →
                </button>
              ) : !puedeIniciarEvaluaciones ? (
                <>
                  {curso.practicaCurso.ultimoIntentoEntregadoId && (
                    <button
                      type="button"
                      className="estBtnSecundario"
                      onClick={() => ir(`/cursos/${curso.cursoId}/practica?resultado=${curso.practicaCurso.ultimoIntentoEntregadoId}`)}
                    >
                      Ver resultado
                    </button>
                  )}
                  <span className="estBadgeAviso">Plazo finalizado · Nuevos intentos cerrados</span>
                </>
              ) : curso.practicaCurso.estado === 'COMPLETADA' ? (
                <>
                  {curso.practicaCurso.ultimoIntentoEntregadoId && (
                    <button
                      type="button"
                      className="estBtnSecundario"
                      onClick={() => ir(`/cursos/${curso.cursoId}/practica?resultado=${curso.practicaCurso.ultimoIntentoEntregadoId}`)}
                    >
                      Ver resultado
                    </button>
                  )}
                  <button
                    type="button"
                    className="estBtnPrimario"
                    onClick={() => ir(`/cursos/${curso.cursoId}/practica`)}
                  >
                    Volver a practicar →
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="estBtnPrimario"
                  onClick={() => ir(`/cursos/${curso.cursoId}/practica`)}
                >
                  Comenzar práctica →
                </button>
              )}
            </div>
          </article>
        )}
      </div>
    )}

    {pestana === 'examen' && (
      <div id="panel-examen" role="tabpanel" aria-labelledby="tab-examen">
        {!curso.examenFinal ? (
          <article className="estCard estEstadoVacio compact">
            <h2>Examen final no configurado</h2>
            <p>Tu docente aún no ha habilitado un examen final para este curso.</p>
          </article>
        ) : (
          <article className="estCard estExamenPanel">
            <div className="estBadgesFila">
              <span className={(ESTADO_EXAMEN[curso.examenFinal.estadoReal] ?? ESTADO_EXAMEN.PENDIENTE).clase}>
                {(ESTADO_EXAMEN[curso.examenFinal.estadoReal] ?? ESTADO_EXAMEN.PENDIENTE).texto}
              </span>
              <span className="estBadgeVioleta">Evaluación final del curso</span>
              {curso.examenFinal.tieneIntentoActivo && (
                <span className="estBadgeCian">Intento en curso</span>
              )}
            </div>

            <h2>{curso.examenFinal.titulo}</h2>
            {curso.examenFinal.instrucciones && (
              <p className="estDescripcion">{curso.examenFinal.instrucciones}</p>
            )}

            <dl className="estMetricasGrid">
              <div>
                <dt>Preguntas y puntaje</dt>
                <dd>
                  {curso.examenFinal.cantidadPreguntas} preg.
                  {curso.examenFinal.puntajeMaximo != null ? ` · ${curso.examenFinal.puntajeMaximo} pts` : ''}
                </dd>
              </div>
              <div>
                <dt>Duración</dt>
                <dd>{curso.examenFinal.tiempoLimiteMinutos != null ? `${curso.examenFinal.tiempoLimiteMinutos} min` : 'Sin límite'}</dd>
              </div>
              <div>
                <dt>Intentos (usados / disp.)</dt>
                <dd>
                  {curso.examenFinal.cantidadIntentos} / {curso.examenFinal.intentosPermitidos ?? 1} ({curso.examenFinal.intentosRestantes} disp.)
                </dd>
              </div>
              <div>
                <dt>Aprobación mínima</dt>
                <dd>{curso.examenFinal.porcentajeAprobacion != null ? `${curso.examenFinal.porcentajeAprobacion}%` : '70%'}</dd>
              </div>
            </dl>

            {curso.examenFinal.cantidadIntentos > 0 && curso.examenFinal.mejorPorcentaje != null && (
              <div className={curso.examenFinal.estadoReal === 'APROBADO' ? 'estAvisoExito' : 'estAvisoCian'}>
                Intentos registrados: <strong>{curso.examenFinal.cantidadIntentos}</strong> · Mejor porcentaje obtenido: <strong>{curso.examenFinal.mejorPorcentaje}%</strong>
              </div>
            )}

            <div className="estAcciones">
              {curso.examenFinal.tieneIntentoActivo ? (
                <button
                  type="button"
                  className="estBtnPrimario"
                  onClick={() => ir(`/cursos/${curso.cursoId}/examen`)}
                >
                  Continuar examen →
                </button>
              ) : !puedeIniciarEvaluaciones ? (
                <span className="estBadgeAviso">Plazo finalizado · Nuevos intentos cerrados</span>
              ) : curso.examenFinal.intentosRestantes > 0 && curso.examenFinal.cantidadPreguntas > 0 ? (
                <button
                  type="button"
                  className="estBtnPrimario"
                  onClick={() => ir(`/cursos/${curso.cursoId}/examen`)}
                >
                  {curso.examenFinal.cantidadIntentos > 0 ? 'Ir a nuevo intento →' : 'Comenzar examen →'}
                </button>
              ) : (
                <span className="estBadgeNeutro">
                  {curso.examenFinal.cantidadPreguntas === 0
                    ? 'Sin preguntas configuradas'
                    : 'Sin intentos disponibles'}
                </span>
              )}

              {curso.examenFinal.ultimoIntentoEntregadoId && (
                <button
                  type="button"
                  className="estBtnSecundario"
                  onClick={() => ir(`/cursos/${curso.cursoId}/examen?resultado=${curso.examenFinal!.ultimoIntentoEntregadoId}`)}
                >
                  Ver último resultado
                </button>
              )}
            </div>
          </article>
        )}
      </div>
    )}

    {visorMaterial && <VisorRecurso
      recurso={visorMaterial}
      urlArchivo={visorMaterial.subtipo === 'ARCHIVO' ? urlArchivoEstudiante(curso.cursoId, visorMaterial.id, 'inline') : null}
      urlDescarga={visorMaterial.subtipo === 'ARCHIVO' ? urlArchivoEstudiante(curso.cursoId, visorMaterial.id, 'attachment') : null}
      onCerrar={() => setVisorMaterial(null)}
    />}

    {fichaAbiertaId && createPortal(
      <ModalFichaEstudiante
        key={`${curso.cursoId}-${fichaAbiertaId}`}
        cursoId={curso.cursoId}
        fichaId={fichaAbiertaId}
        onCerrar={() => setFichaAbiertaId(null)}
      />,
      document.body,
    )}

    {modalAmpliacionAbierto && createPortal(
      <div
        className="estModalFondo"
        role="presentation"
        onClick={e => { if (e.target === e.currentTarget && !enviandoAmpliacion) setModalAmpliacionAbierto(false) }}
      >
        <div
          className="estModalCaja estAmpliacionModal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="estAmpliacionModalTitulo"
        >
          <div className="estModalCabecera">
            <div className="estModalTituloGrupo">
              <h2 id="estAmpliacionModalTitulo">Solicitar ampliación de plazo</h2>
              <small>{curso.nombre}</small>
            </div>
            <button
              type="button"
              className="estModalCerrar"
              aria-label="Cerrar solicitud"
              disabled={enviandoAmpliacion}
              onClick={() => setModalAmpliacionAbierto(false)}
            >
              ×
            </button>
          </div>

          <form className="estAmpliacionForm" onSubmit={enviarSolicitudAmpliacion} noValidate>
            {plazo?.fechaLimiteEfectiva && (
              <div className="estAmpliacionActual">
                <span>Fecha límite actual</span>
                <strong>{formatearFechaHora(plazo.fechaLimiteEfectiva)}</strong>
              </div>
            )}
            <p className="estAmpliacionNota">
              Tu solicitud será revisada por tu docente. Mientras esté pendiente, tu plazo actual no cambia automáticamente.
            </p>
            <label className="estAmpliacionCampo">
              <span>Motivo de la solicitud</span>
              <textarea
                rows={4}
                maxLength={1000}
                value={motivoAmpliacion}
                disabled={enviandoAmpliacion}
                onChange={e => { setMotivoAmpliacion(e.target.value); setErrorAmpliacion('') }}
                placeholder="Explica brevemente por qué necesitas más tiempo para completar las evaluaciones."
                required
              />
            </label>
            {errorAmpliacion && <p className="estAlerta error" role="alert">{errorAmpliacion}</p>}
            <div className="estVisorPie estAmpliacionPie">
              <button
                type="button"
                className="estBtnSecundario estBtnChico"
                disabled={enviandoAmpliacion}
                onClick={() => setModalAmpliacionAbierto(false)}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="estBtnPrimario estBtnChico"
                disabled={enviandoAmpliacion}
                aria-busy={enviandoAmpliacion}
              >
                {enviandoAmpliacion ? 'Enviando…' : 'Enviar solicitud'}
              </button>
            </div>
          </form>
        </div>
      </div>,
      document.body,
    )}
  </section>
}

function ModalFichaEstudiante({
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
      .catch(err => { if (vigente) setError(textoError(err, 'No se pudo cargar el curso.')) })
      .finally(() => { if (vigente) setCargando(false) })
    return () => { vigente = false }
  }, [cursoId, fichaId])

  return (
    <div
      className="estModalFondo"
      role="presentation"
      onClick={e => { if (e.target === e.currentTarget) onCerrar() }}
    >
      <div
        className="estModalCaja estFichaModal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="estFichaModalTitulo"
      >
        <div className="estModalCabecera">
          <div className="estModalTituloGrupo">
            <h2 id="estFichaModalTitulo">{detalle?.titulo ?? 'Ficha educativa asignada'}</h2>
            {detalle && (
              <small>
                Docente: {detalle.docenteNombre} · {detalle.cursoNombre} · {fecha(detalle.actualizadoEn)}
              </small>
            )}
          </div>
          <button type="button" className="estModalCerrar" aria-label="Cerrar ficha" onClick={onCerrar}>×</button>
        </div>

        {cargando ? (
          <div className="estEstadoCarga" role="status">Cargando ficha asignada…</div>
        ) : error || !detalle ? (
          <div className="estAvisoCian" role="alert">{error || 'La ficha no está disponible.'}</div>
        ) : (
          <>
            <div className="estFichaMetaCabecera">
              <span className="estBadgeVioleta">Ficha docente asignada</span>
              {(detalle.unidadNombre || detalle.estructuraNombre) && (
                <span className="estBadgeCian">
                  {[detalle.unidadNombre, detalle.estructuraNombre].filter(Boolean).join(' · ')}
                </span>
              )}
            </div>
            <article
              className="estFichaLecturaContenido"
              dangerouslySetInnerHTML={{ __html: sanitizarHtmlApunte(detalle.contenido) }}
            />
          </>
        )}

        <div className="estVisorPie">
          <button type="button" className="estBtnSecundario estBtnChico" onClick={onCerrar}>
            Cerrar
          </button>
        </div>
      </div>
    </div>
  )
}

