import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  api,
  type EstudianteDetalle,
  type SolicitudAmpliacion,
} from '../../lib/api'
import { textoError } from '../../lib/errores'
import { useNotificaciones } from '../../components/Notificaciones'
import { formatearFechaHora, formatearFechaNumerica } from '../../lib/formato'
import { infoVisualAnatomia } from '../estudiantes/anatomiaVisual'
import { EncabezadoDocente } from './DocenteUI'
import { FichasAsignadasSeccion } from './FichasAsignadasSeccion'
import { ModalAmpliacionDocente } from './ModalAmpliacionDocente'
import {
  BadgeEstadoInscripcion,
  BadgeExamen,
  IconoBirrete,
  IconoCalendario,
  IconoCheckCirculo,
  IconoChevron,
  IconoDocumento,
  IconoPracticas,
  IconoPuntosVertical,
  formatearPuntaje,
  inicialesDe,
  tonoAvatar,
} from './estudiantesUi'
import './editor-curso-079.css'
import './estudiantes-docente.css'

type ClaveSeccion = 'practicas' | 'examen' | 'material' | 'plazos'

type Props = {
  inscripcionId: string
  ir: (destino: string) => void
}

function leerSeccionInicial(): Record<ClaveSeccion, boolean> {
  let abrirPlazos = false
  try {
    abrirPlazos = new URLSearchParams(window.location.search).get('seccion') === 'plazos'
  } catch {
    // Sin acceso a location.search
  }
  return {
    practicas: false,
    examen: false,
    material: false,
    plazos: abrirPlazos,
  }
}

export function EstudianteDetalleDocente({ inscripcionId, ir }: Props) {
  const { notificar } = useNotificaciones()
  const [detalle, setDetalle] = useState<EstudianteDetalle | null>(null)
  const [claveCargada, setClaveCargada] = useState('')
  const [error, setError] = useState('')
  const [recarga, setRecarga] = useState(0)

  const [abiertas, setAbiertas] = useState<Record<ClaveSeccion, boolean>>(leerSeccionInicial)
  const [totalFichasActivas, setTotalFichasActivas] = useState<number | null>(null)

  const [menuAbierto, setMenuAbierto] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const [modalEstado, setModalEstado] = useState<'ACTIVA' | 'CANCELADA' | null>(null)
  const [guardandoEstado, setGuardandoEstado] = useState(false)
  const [errorModalEstado, setErrorModalEstado] = useState('')

  const [modalAmpliacion, setModalAmpliacion] = useState<
    | null
    | { tipo: 'directa' }
    | { tipo: 'solicitud'; solicitud: SolicitudAmpliacion }
  >(null)

  const claveConsulta = `${inscripcionId}|${recarga}`
  const cargando = claveCargada !== claveConsulta

  useEffect(() => {
    let vigente = true
    api<EstudianteDetalle>(`/api/docente/estudiantes/${inscripcionId}`)
      .then(datos => {
        if (vigente) {
          setDetalle(datos)
          setError('')
        }
      })
      .catch(fallo => {
        if (vigente) setError(textoError(fallo))
      })
      .finally(() => {
        if (vigente) setClaveCargada(claveConsulta)
      })
    return () => { vigente = false }
  }, [inscripcionId, claveConsulta])

  useEffect(() => {
    if (!menuAbierto) return
    const alClickFuera = (ev: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(ev.target as Node)) {
        setMenuAbierto(false)
      }
    }
    const alTecla = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setMenuAbierto(false)
    }
    document.addEventListener('mousedown', alClickFuera)
    document.addEventListener('keydown', alTecla)
    return () => {
      document.removeEventListener('mousedown', alClickFuera)
      document.removeEventListener('keydown', alTecla)
    }
  }, [menuAbierto])

  useEffect(() => {
    if (!modalEstado) return
    const alTecla = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' && !guardandoEstado) {
        setModalEstado(null)
        setErrorModalEstado('')
      }
    }
    document.addEventListener('keydown', alTecla)
    return () => document.removeEventListener('keydown', alTecla)
  }, [modalEstado, guardandoEstado])

  const alternarSeccion = useCallback((clave: ClaveSeccion) => {
    setAbiertas(actual => ({ ...actual, [clave]: !actual[clave] }))
  }, [])

  async function confirmarCambioEstado() {
    if (!detalle || !modalEstado || guardandoEstado) return
    setGuardandoEstado(true)
    setErrorModalEstado('')
    try {
      const actualizado = await api<EstudianteDetalle>(`/api/docente/estudiantes/${detalle.inscripcionId}/estado`, {
        method: 'PATCH',
        body: JSON.stringify({ version: detalle.version, estado: modalEstado }),
      })
      setDetalle(actualizado)
      const mensaje = modalEstado === 'CANCELADA'
        ? `Inscripción cancelada para ${actualizado.nombre}.`
        : `Inscripción reactivada para ${actualizado.nombre}.`
      setModalEstado(null)
      notificar({ tipo: 'exito', mensaje })
    } catch (fallo) {
      setErrorModalEstado(textoError(fallo))
    } finally {
      setGuardandoEstado(false)
    }
  }

  const solicitudes = detalle?.solicitudesAmpliacion ?? []
  const solicitudesPendientes = solicitudes.filter(s => s.estado === 'PENDIENTE')
  const solicitudesResueltas = solicitudes.filter(s => s.estado !== 'PENDIENTE')
  const puedeAmpliar = Boolean(detalle && detalle.estadoInscripcion === 'ACTIVA' && detalle.cursoEstado !== 'BORRADOR')

  const resumenPracticas = detalle
    ? detalle.practicasTotal <= 0
      ? 'Sin prácticas'
      : `${detalle.practicasCompletadas} de ${detalle.practicasTotal} ${detalle.practicasTotal === 1 ? 'completada' : 'completadas'}`
    : ''

  const resumenMaterial = totalFichasActivas === null
    ? '…'
    : totalFichasActivas === 0
      ? 'Sin fichas'
      : totalFichasActivas === 1
        ? '1 ficha'
        : `${totalFichasActivas} fichas`

  return (
    <section className="estDetVista" aria-label="Detalle del estudiante">
      <EncabezadoDocente
        titulo="Detalle del estudiante"
        descripcion="Seguimiento académico"
        accion={
          <button
            type="button"
            className="doc079Boton estDetBtnVolver"
            onClick={() => ir('/docente/estudiantes')}
          >
            <span aria-hidden="true">←</span>
            <span>Volver</span>
          </button>
        }
      />

      {cargando && !detalle && (
        <p className="docenteCarga" role="status">Cargando información académica…</p>
      )}

      {error && !detalle && (
        <div className="estDetErrorBloque">
          <p className="docenteAlerta" role="alert">{error}</p>
        </div>
      )}

      {detalle && (
        <>
          <article className="estDetResumenCard" aria-label="Información del estudiante y del curso">
            <div className="estDetResumenFilaPersona">
              <div className="estDetPersonaIzq">
                <span className={`estDetAvatar ${tonoAvatar(detalle.estudianteId)}`} aria-hidden="true">
                  {inicialesDe(detalle.nombre)}
                </span>
                <div className="estDetIdentidadTexto">
                  <div className="estDetNombreFila">
                    <h2>{detalle.nombre}</h2>
                    <BadgeEstadoInscripcion estado={detalle.estadoInscripcion} />
                  </div>
                  <p>{detalle.email}</p>
                </div>
              </div>

              <div className="estDetMenuWrap" ref={menuRef}>
                <button
                  type="button"
                  className="estDetMenuBtn"
                  aria-label="Opciones de inscripción"
                  aria-haspopup="menu"
                  aria-expanded={menuAbierto}
                  onClick={() => setMenuAbierto(actual => !actual)}
                >
                  <IconoPuntosVertical />
                </button>
                {menuAbierto && (
                  <div className="estDetMenuDropdown" role="menu">
                    {detalle.estadoInscripcion === 'ACTIVA' ? (
                      <button
                        type="button"
                        role="menuitem"
                        className="estDetMenuItem peligro"
                        onClick={() => {
                          setMenuAbierto(false)
                          setErrorModalEstado('')
                          setModalEstado('CANCELADA')
                        }}
                      >
                        Cancelar inscripción
                      </button>
                    ) : (
                      <button
                        type="button"
                        role="menuitem"
                        className="estDetMenuItem positivo"
                        onClick={() => {
                          setMenuAbierto(false)
                          setErrorModalEstado('')
                          setModalEstado('ACTIVA')
                        }}
                      >
                        Reactivar inscripción
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="estDetResumenFilaCurso">
              <div className="estDetCursoPrincipal">
                <span className="estDetCursoIcono" aria-hidden="true"><IconoBirrete /></span>
                <div className="estDetCursoTitular">
                  <strong>{detalle.cursoNombre}</strong>
                  {detalle.cursoEstado === 'FINALIZADO' && <span className="estDocCursoFinalizado">Finalizado</span>}
                  {detalle.cursoEstado === 'BORRADOR' && <span className="estDocCursoBorrador">Borrador</span>}
                </div>
              </div>

              <div className="estDetFechaInscripcion">
                <span>Fecha de inscripción</span>
                <strong title={formatearFechaHora(detalle.inscritoEn)}>
                  {formatearFechaNumerica(detalle.inscritoEn, '—')}
                </strong>
              </div>
            </div>
          </article>

          <div className="estDetSeccionesLista">
            {/* 1. Prácticas del curso */}
            <section className="estDetPlegableCard" aria-label="Prácticas del curso">
              <button
                type="button"
                className="estDetPlegableHeader"
                aria-expanded={abiertas.practicas}
                aria-controls="estDetCuerpoPracticas"
                onClick={() => alternarSeccion('practicas')}
              >
                <span className="estDetPlegableIzq">
                  <span className="estDetPlegableIcono" aria-hidden="true"><IconoPracticas /></span>
                  <span className="estDetPlegableTitulo">Prácticas del curso</span>
                </span>
                <span className="estDetPlegableDer">
                  <span className="estDetPlegableResumen">{resumenPracticas}</span>
                  <IconoChevron abierto={abiertas.practicas} />
                </span>
              </button>

              <div id="estDetCuerpoPracticas" className="estDetPlegableCuerpo" hidden={!abiertas.practicas}>
                {detalle.practicas.length === 0 ? (
                  <p className="estDetVacioSimple">Este curso no tiene prácticas configuradas.</p>
                ) : (
                  <ul className="estDetPracticasLista">
                    {detalle.practicas.map(p => {
                      const cantPreg = p.cantidadPreguntas ?? 0
                      const tieneModelo = Boolean(p.unidadSlug || p.modeloNombre)
                      const visual = tieneModelo ? infoVisualAnatomia(p.unidadSlug ?? '', p.modeloNombre ?? '') : null
                      const sinEntregas = p.cantidadIntentos === 0
                      return (
                        <li key={p.actividadId} className="estDetPracticaFila">
                          <div className="estDetPracticaPrincipal">
                            <span className="estDetPracticaThumb" aria-hidden="true">
                              {visual ? <img src={visual.imagen} alt="" /> : <IconoDocumento />}
                            </span>
                            <div className="estDetPracticaMeta">
                              <strong>{p.titulo}</strong>
                              <span>
                                {p.modeloNombre ? `${p.modeloNombre} · ` : ''}
                                {cantPreg} {cantPreg === 1 ? 'pregunta' : 'preguntas'}
                              </span>
                            </div>
                          </div>

                          <div className="estDetPracticaDerecha">
                            {sinEntregas ? (
                              <span className={`estDetEstadoTexto${p.estado === 'EN_CURSO' ? ' enCurso' : ''}`}>
                                {p.estado === 'EN_CURSO' ? 'En curso' : 'Sin entregas'}
                              </span>
                            ) : (
                              <>
                                <div className="estDetPracticaEstado">
                                  <span className="estDetEstadoTexto completada">Completada</span>
                                  <small>
                                    {p.cantidadIntentos} {p.cantidadIntentos === 1 ? 'entrega' : 'entregas'}
                                  </small>
                                </div>
                                <div className="estDetPracticaResultado">
                                  <span className="estDetMetaChica">Mejor resultado</span>
                                  <strong className="estDetResultadoValor">
                                    {p.mejorPorcentaje != null
                                      ? `${p.mejorPorcentaje} %`
                                      : formatearPuntaje(p.mejorPuntaje, p.puntajeMaximo)}
                                    {p.mejorPorcentaje != null && p.mejorPuntaje != null && (
                                      <small>{formatearPuntaje(p.mejorPuntaje, p.puntajeMaximo)}</small>
                                    )}
                                  </strong>
                                </div>
                              </>
                            )}
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
            </section>

            {/* 2. Examen final */}
            <section className="estDetPlegableCard" aria-label="Examen final">
              <button
                type="button"
                className="estDetPlegableHeader"
                aria-expanded={abiertas.examen}
                aria-controls="estDetCuerpoExamen"
                onClick={() => alternarSeccion('examen')}
              >
                <span className="estDetPlegableIzq">
                  <span className="estDetPlegableIcono" aria-hidden="true"><IconoCheckCirculo /></span>
                  <span className="estDetPlegableTitulo">Examen final</span>
                </span>
                <span className="estDetPlegableDer">
                  <BadgeExamen estado={detalle.examenFinal.estado} porcentaje={detalle.examenFinal.mejorPorcentaje} />
                  <IconoChevron abierto={abiertas.examen} />
                </span>
              </button>

              <div id="estDetCuerpoExamen" className="estDetPlegableCuerpo" hidden={!abiertas.examen}>
                {!detalle.examenFinal.configurado ? (
                  <p className="estDetVacioSimple">Este curso no tiene un examen final configurado.</p>
                ) : (
                  <div className="estDetExamenFila">
                    <div className="estDetExamenPrincipal">
                      <strong>{detalle.examenFinal.titulo ?? 'Examen final'}</strong>
                    </div>

                    <div className="estDetExamenMetricas">
                      <div className="estDetExamenDato">
                        <span className="estDetMetaChica">Intentos</span>
                        <strong>
                          {detalle.examenFinal.cantidadIntentos}
                          {detalle.examenFinal.intentosPermitidos != null ? ` / ${detalle.examenFinal.intentosPermitidos}` : ''}
                        </strong>
                      </div>

                      {detalle.examenFinal.cantidadIntentos > 0 && (
                        <div className="estDetExamenDato">
                          <span className="estDetMetaChica">Mejor resultado</span>
                          <strong>
                            {detalle.examenFinal.mejorPorcentaje != null
                              ? `${detalle.examenFinal.mejorPorcentaje} %`
                              : formatearPuntaje(detalle.examenFinal.mejorPuntaje, detalle.examenFinal.puntajeMaximo)}
                          </strong>
                        </div>
                      )}

                      <div className="estDetExamenDato">
                        <span className="estDetMetaChica">Aprobación mínima</span>
                        <strong>{detalle.examenFinal.porcentajeAprobacion ?? 70} %</strong>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* 3. Material de refuerzo */}
            <section className="estDetPlegableCard" aria-label="Material de refuerzo">
              <button
                type="button"
                className="estDetPlegableHeader"
                aria-expanded={abiertas.material}
                aria-controls="estDetCuerpoMaterial"
                onClick={() => alternarSeccion('material')}
              >
                <span className="estDetPlegableIzq">
                  <span className="estDetPlegableIcono" aria-hidden="true"><IconoDocumento /></span>
                  <span className="estDetPlegableTitulo">Material de refuerzo</span>
                </span>
                <span className="estDetPlegableDer">
                  <span className="estDetPlegableResumen">{resumenMaterial}</span>
                  <IconoChevron abierto={abiertas.material} />
                </span>
              </button>

              <div id="estDetCuerpoMaterial" className="estDetPlegableCuerpo" hidden={!abiertas.material}>
                <FichasAsignadasSeccion
                  inscripcionId={detalle.inscripcionId}
                  estudianteNombre={detalle.nombre}
                  estudianteEmail={detalle.email}
                  cursoNombre={detalle.cursoNombre}
                  inscripcionActiva={detalle.estadoInscripcion === 'ACTIVA'}
                  ocultarTitulo
                  onTotalActivasChange={setTotalFichasActivas}
                />
              </div>
            </section>

            {/* 4. Plazo educativo */}
            <section className="estDetPlegableCard" aria-label="Plazo educativo">
              <button
                type="button"
                className="estDetPlegableHeader"
                aria-expanded={abiertas.plazos}
                aria-controls="estDetCuerpoPlazos"
                onClick={() => alternarSeccion('plazos')}
              >
                <span className="estDetPlegableIzq">
                  <span className="estDetPlegableIcono" aria-hidden="true"><IconoCalendario /></span>
                  <span className="estDetPlegableTitulo">Plazo educativo</span>
                </span>
                <span className="estDetPlegableDer">
                  {solicitudesPendientes.length > 0 && (
                    <span className="estDocTagPendiente">
                      {solicitudesPendientes.length === 1
                        ? '1 solicitud pendiente'
                        : `${solicitudesPendientes.length} solicitudes pendientes`}
                    </span>
                  )}
                  {detalle.tieneAmpliacionActiva && (
                    <span className="estDocTagAmpliado">Ampliado</span>
                  )}
                  <span
                    className="estDetPlegableResumen estDetPlegableFecha"
                    title={detalle.fechaLimiteEfectiva ? formatearFechaHora(detalle.fechaLimiteEfectiva) : undefined}
                  >
                    {formatearFechaNumerica(detalle.fechaLimiteEfectiva, 'Sin fecha límite')}
                  </span>
                  <IconoChevron abierto={abiertas.plazos} />
                </span>
              </button>

              <div id="estDetCuerpoPlazos" className="estDetPlegableCuerpo" hidden={!abiertas.plazos}>
                <div className="estDetPlazoCuerpoTop">
                  {detalle.tieneAmpliacionActiva ? (
                    <div className="estDetPlazoParDatos">
                      <div className="estDetPlazoDato">
                        <span className="estDetMetaChica">Fecha límite general</span>
                        <strong>{formatearFechaHora(detalle.fechaLimiteGeneral, 'Sin fecha límite')}</strong>
                      </div>
                      <div className="estDetPlazoDato">
                        <span className="estDetMetaChica">Fecha límite individual</span>
                        <strong className="estDetPlazoIndividualValor">
                          <span>{formatearFechaHora(detalle.fechaLimiteIndividual ?? detalle.fechaLimiteEfectiva, 'Sin fecha límite')}</span>
                          <span className="estDocTagAmpliado">Ampliado</span>
                        </strong>
                      </div>
                    </div>
                  ) : (
                    <div className="estDetPlazoUnico">
                      <span className="estDetMetaChica">Fecha límite</span>
                      <strong title={detalle.fechaLimiteEfectiva ? formatearFechaHora(detalle.fechaLimiteEfectiva) : undefined}>
                        {formatearFechaNumerica(detalle.fechaLimiteEfectiva, 'Sin fecha límite')}
                      </strong>
                      <span className="estDetPlazoSubNota">Sin ampliaciones individuales.</span>
                    </div>
                  )}

                  <button
                    type="button"
                    className="estDocBtnPrimario estDocBtnPeq estDetBtnAmpliar"
                    disabled={!puedeAmpliar}
                    title={!puedeAmpliar ? 'Disponible únicamente para inscripciones activas en cursos publicados o finalizados.' : undefined}
                    onClick={() => setModalAmpliacion({ tipo: 'directa' })}
                  >
                    <IconoCalendario />
                    <span>Ampliar plazo</span>
                  </button>
                </div>

                {detalle.ampliacionComentario && (
                  <p className="estDetNotaPlazo">Comentario docente: {detalle.ampliacionComentario}</p>
                )}

                <div className="estDetSolicitudesBloque">
                  <h3 className="estDetSubtituloBloque">Solicitudes de ampliación</h3>
                  {solicitudesPendientes.length === 0 ? (
                    <p className="estDetVacioSimple">Sin solicitudes pendientes.</p>
                  ) : (
                    <ul className="estDocSolicitudesLista">
                      {solicitudesPendientes.map(sol => (
                        <li key={sol.id} className="estDocSolicitudItem">
                          <div className="estDocSolicitudTop">
                            <span className="estDocSolicitudEstado pendiente">Pendiente</span>
                            <small>{formatearFechaHora(sol.creadoEn)}</small>
                            <button
                              type="button"
                              className="estDocBtnPrimario estDocBtnPeq"
                              onClick={() => setModalAmpliacion({ tipo: 'solicitud', solicitud: sol })}
                            >
                              Revisar solicitud
                            </button>
                          </div>
                          <p className="estDocSolicitudMotivo">{sol.motivo}</p>
                        </li>
                      ))}
                    </ul>
                  )}

                  {solicitudesResueltas.length > 0 && (
                    <div className="estDetHistorialSolicitudes">
                      <h4>Historial resuelto</h4>
                      <ul className="estDocSolicitudesLista">
                        {solicitudesResueltas.map(sol => (
                          <li key={sol.id} className="estDocSolicitudItem">
                            <div className="estDocSolicitudTop">
                              <span className={`estDocSolicitudEstado ${sol.estado.toLowerCase()}`}>
                                {sol.estado === 'APROBADA' ? 'Aprobada' : 'Rechazada'}
                              </span>
                              <small>{formatearFechaHora(sol.resueltoEn ?? sol.creadoEn)}</small>
                            </div>
                            <p className="estDocSolicitudMotivo">{sol.motivo}</p>
                            {sol.fechaLimiteOtorgada && (
                              <small className="estDocSolicitudDetalle">
                                Nuevo plazo otorgado: {formatearFechaHora(sol.fechaLimiteOtorgada)}
                              </small>
                            )}
                            {sol.comentarioDocente && (
                              <small className="estDocSolicitudDetalle">Resolución: {sol.comentarioDocente}</small>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            </section>
          </div>

          {modalEstado && createPortal(
            <div
              className="estDocModalFondo estDocSubmodalFondo"
              role="presentation"
              onClick={ev => {
                if (ev.target === ev.currentTarget && !guardandoEstado) {
                  setModalEstado(null)
                  setErrorModalEstado('')
                }
              }}
            >
              <div
                className="editorCurso079 axDocModal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="estDetModalEstadoTitulo"
              >
                <div className="axDocModalTop">
                  <span className={`axDocModalIcono ${modalEstado === 'CANCELADA' ? 'peligro' : 'violeta'}`} aria-hidden="true">
                    {modalEstado === 'CANCELADA' ? (
                      <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="9" />
                        <path d="m15 9-6 6M9 9l6 6" />
                      </svg>
                    ) : (
                      <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="9" />
                        <path d="m9 12 2 2 4-4" />
                      </svg>
                    )}
                  </span>
                  <button
                    type="button"
                    className="axDocModalCerrar"
                    aria-label="Cerrar ventana"
                    disabled={guardandoEstado}
                    onClick={() => {
                      setModalEstado(null)
                      setErrorModalEstado('')
                    }}
                  >
                    ×
                  </button>
                </div>

                <h2 id="estDetModalEstadoTitulo" className="axDocModalTitulo">
                  {modalEstado === 'CANCELADA' ? 'Cancelar inscripción' : 'Reactivar inscripción'}
                </h2>

                <div className="axDocModalRecurso">
                  <div className="axAmpResumenPar">
                    <div>
                      <span className="axDocModalRecursoEtiqueta">Estudiante</span>
                      <strong className="axDocModalRecursoNombre">{detalle.nombre}</strong>
                    </div>
                    <div>
                      <span className="axDocModalRecursoEtiqueta">Curso</span>
                      <strong className="axDocModalRecursoNombre">{detalle.cursoNombre}</strong>
                    </div>
                  </div>
                </div>

                <p className="axDocModalCuerpo">
                  {modalEstado === 'CANCELADA'
                    ? 'El estudiante perderá el acceso a este curso privado, sin afectar su cuenta ni sus demás inscripciones.'
                    : 'El estudiante recuperará el acceso a este curso y conservará su historial académico previo.'}
                </p>

                {errorModalEstado && <p className="axDocModalError" role="alert">{errorModalEstado}</p>}

                <hr className="axDocModalDivisor" />
                <div className="axDocModalAcciones">
                  <button
                    type="button"
                    className="docenteBoton secundario"
                    disabled={guardandoEstado}
                    onClick={() => {
                      setModalEstado(null)
                      setErrorModalEstado('')
                    }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    className={`docenteBoton${modalEstado === 'CANCELADA' ? ' cursosPeligro' : ''}`}
                    disabled={guardandoEstado}
                    aria-busy={guardandoEstado}
                    onClick={confirmarCambioEstado}
                  >
                    {guardandoEstado
                      ? 'Guardando…'
                      : modalEstado === 'CANCELADA'
                        ? 'Cancelar inscripción'
                        : 'Reactivar inscripción'}
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )}

          {modalAmpliacion?.tipo === 'directa' && (
            <ModalAmpliacionDocente
              modo="directa"
              detalle={detalle}
              onCerrar={() => setModalAmpliacion(null)}
              onResuelto={(msg, actualizado) => {
                setDetalle(actualizado)
                setModalAmpliacion(null)
                notificar({ tipo: 'exito', mensaje: msg })
              }}
            />
          )}

          {modalAmpliacion?.tipo === 'solicitud' && (
            <ModalAmpliacionDocente
              modo="solicitud"
              solicitud={modalAmpliacion.solicitud}
              onCerrar={() => setModalAmpliacion(null)}
              onResuelto={msg => {
                setModalAmpliacion(null)
                setRecarga(v => v + 1)
                notificar({ tipo: 'exito', mensaje: msg })
              }}
            />
          )}
        </>
      )}
    </section>
  )
}
