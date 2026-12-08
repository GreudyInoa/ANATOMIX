import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  api,
  type EstudianteDocente,
  type EstudiantesDocentePagina,
  type SolicitudAmpliacion,
} from '../../lib/api'
import { textoError } from '../../lib/errores'
import { useNotificaciones } from '../../components/Notificaciones'
import { formatearFechaNumerica } from '../../lib/formato'
import { EncabezadoDocente } from './DocenteUI'
import { ModalAmpliacionDocente } from './ModalAmpliacionDocente'
import {
  BadgeEstadoInscripcion,
  BadgeExamen,
  IconoLupa,
  IconoOjo,
  IconoReloj,
  IconoUsuarios,
  inicialesDe,
  tonoAvatar,
} from './estudiantesUi'
import './estudiantes-docente.css'

export type OrdenEstudiantes = 'nombre_asc' | 'nombre_desc' | 'recientes' | 'fecha_limite'

type EstadoFiltrosEstudiantes = {
  q: string
  cursoId: string
  estado: string
  orden: OrdenEstudiantes
  numero: number
}

const CLAVE_FILTROS_ESTUDIANTES = 'anatomix-docente-estudiantes-filtros'

const ORDENES_VALIDOS = new Set<OrdenEstudiantes>(['nombre_asc', 'nombre_desc', 'recientes', 'fecha_limite'])

function leerFiltrosGuardados(): EstadoFiltrosEstudiantes {
  const defecto: EstadoFiltrosEstudiantes = { q: '', cursoId: '', estado: '', orden: 'nombre_asc', numero: 0 }
  try {
    const crudo = sessionStorage.getItem(CLAVE_FILTROS_ESTUDIANTES)
    if (!crudo) return defecto
    const parsed = JSON.parse(crudo) as Partial<EstadoFiltrosEstudiantes>
    const orden = typeof parsed.orden === 'string' && ORDENES_VALIDOS.has(parsed.orden as OrdenEstudiantes)
      ? (parsed.orden as OrdenEstudiantes)
      : 'nombre_asc'
    return {
      q: typeof parsed.q === 'string' ? parsed.q : '',
      cursoId: typeof parsed.cursoId === 'string' ? parsed.cursoId : '',
      estado: parsed.estado === 'ACTIVA' || parsed.estado === 'CANCELADA' ? parsed.estado : '',
      orden,
      numero: typeof parsed.numero === 'number' && parsed.numero >= 0 ? Math.floor(parsed.numero) : 0,
    }
  } catch {
    return defecto
  }
}

function textoProgresoPracticas(item: EstudianteDocente): string {
  if (item.practicasTotal <= 0) return 'Sin prácticas'
  const sustantivo = item.practicasTotal === 1 ? 'práctica' : 'prácticas'
  return `${item.practicasCompletadas} de ${item.practicasTotal} ${sustantivo}`
}

function paginasVisibles(actual: number, total: number): number[] {
  const maxBotones = 5
  if (total <= maxBotones) return Array.from({ length: total }, (_, i) => i)
  let inicio = Math.max(0, actual - 2)
  const fin = Math.min(total - 1, inicio + maxBotones - 1)
  inicio = Math.max(0, fin - maxBotones + 1)
  const lista: number[] = []
  for (let i = inicio; i <= fin; i += 1) lista.push(i)
  return lista
}

export function EstudiantesDocente({ ir }: { ir?: (destino: string) => void }) {
  const { notificar } = useNotificaciones()
  const [inicial] = useState<EstadoFiltrosEstudiantes>(() => leerFiltrosGuardados())
  const [q, setQ] = useState(inicial.q)
  const [cursoId, setCursoId] = useState(inicial.cursoId)
  const [estado, setEstado] = useState(inicial.estado)
  const [orden, setOrden] = useState<OrdenEstudiantes>(inicial.orden)
  const [numero, setNumero] = useState(inicial.numero)

  const [pagina, setPagina] = useState<EstudiantesDocentePagina | null>(null)
  const [solicitudesPendientes, setSolicitudesPendientes] = useState<SolicitudAmpliacion[]>([])
  const [solicitudEnRevision, setSolicitudEnRevision] = useState<SolicitudAmpliacion | null>(null)
  const [claveCargada, setClaveCargada] = useState('')
  const [error, setError] = useState('')
  const [recarga, setRecarga] = useState(0)

  const recargar = useCallback(() => setRecarga(v => v + 1), [])

  useEffect(() => {
    try {
      const payload: EstadoFiltrosEstudiantes = { q, cursoId, estado, orden, numero }
      sessionStorage.setItem(CLAVE_FILTROS_ESTUDIANTES, JSON.stringify(payload))
    } catch {
      // Ignorar si sessionStorage no está disponible
    }
  }, [q, cursoId, estado, orden, numero])

  useEffect(() => {
    let vigente = true
    const qs = new URLSearchParams({ estado: 'PENDIENTE' })
    if (cursoId) qs.set('cursoId', cursoId)
    api<SolicitudAmpliacion[]>(`/api/docente/ampliaciones?${qs}`)
      .then(lista => { if (vigente && Array.isArray(lista)) setSolicitudesPendientes(lista) })
      .catch(() => { if (vigente) setSolicitudesPendientes([]) })
    return () => { vigente = false }
  }, [cursoId, recarga])

  const params = new URLSearchParams({ page: String(numero), size: '10', orden })
  if (q.trim()) params.set('q', q.trim())
  if (cursoId) params.set('cursoId', cursoId)
  if (estado) params.set('estado', estado)
  const consulta = params.toString()
  const claveConsulta = `${consulta}|${recarga}`
  const cargando = claveCargada !== claveConsulta

  useEffect(() => {
    let vigente = true
    const temporizador = setTimeout(() => {
      api<EstudiantesDocentePagina>(`/api/docente/estudiantes?${consulta}`)
        .then(datos => {
          if (!vigente) return
          setError('')
          if (datos.totalPages > 0 && datos.page >= datos.totalPages) {
            setNumero(datos.totalPages - 1)
          } else {
            setPagina(datos)
          }
        })
        .catch(fallo => { if (vigente) setError(textoError(fallo)) })
        .finally(() => { if (vigente) setClaveCargada(claveConsulta) })
    }, q ? 200 : 0)

    return () => { vigente = false; clearTimeout(temporizador) }
  }, [consulta, claveConsulta, q])

  const hayFiltros = Boolean(q.trim() || cursoId || estado)
  const numerosPagina = useMemo(
    () => (pagina && pagina.totalPages > 1 ? paginasVisibles(pagina.page, pagina.totalPages) : []),
    [pagina],
  )

  const textoConteo = useMemo(() => {
    if (!pagina) return ''
    const total = pagina.totalElements
    if (total === 0) return 'Mostrando 0 inscripciones'
    const mostrados = pagina.items.length
    const etiqueta = total === 1 ? 'inscripción' : 'inscripciones'
    return `Mostrando ${mostrados} de ${total} ${etiqueta}`
  }, [pagina])

  function abrirDetalle(inscripcionId: string) {
    const destino = `/docente/estudiantes/${inscripcionId}`
    if (ir) {
      ir(destino)
    } else {
      window.history.pushState(null, '', destino)
      window.dispatchEvent(new PopStateEvent('popstate'))
    }
  }

  return (
    <section className="estDocVista" aria-label="Estudiantes">
      <EncabezadoDocente
        titulo="Estudiantes"
        descripcion="Consulta el progreso académico de tus estudiantes."
        accion={solicitudesPendientes.length > 0 ? (
          <button
            type="button"
            className="estDocResumenPendientesPill"
            onClick={() => setSolicitudEnRevision(solicitudesPendientes[0])}
          >
            <IconoReloj />
            <span>
              {solicitudesPendientes.length === 1
                ? '1 solicitud de ampliación pendiente'
                : `${solicitudesPendientes.length} solicitudes de ampliación pendientes`}
            </span>
          </button>
        ) : undefined}
      />

      <div className="estDocFiltros" role="search" aria-label="Filtrar y ordenar estudiantes">
        <div className="estDocCampoFiltro estDocCampoBusqueda">
          <span className="estDocFiltroEtiquetaOculta" aria-hidden="true">Buscar</span>
          <div className="estDocBuscadorWrap">
            <span className="estDocBuscadorIcono" aria-hidden="true"><IconoLupa /></span>
            <input
              type="search"
              className="estDocInput"
              aria-label="Buscar por nombre o correo"
              value={q}
              onChange={e => { setQ(e.target.value); setNumero(0) }}
              placeholder="Buscar por nombre o correo..."
            />
          </div>
        </div>

        <label className="estDocCampoFiltro">
          <span>Curso</span>
          <select
            className="estDocSelect"
            value={cursoId}
            onChange={e => { setCursoId(e.target.value); setNumero(0) }}
          >
            <option value="">Todos los cursos</option>
            {(pagina?.cursosDisponibles ?? []).map(c => (
              <option key={c.id} value={c.id}>
                {c.nombre}{c.estado === 'BORRADOR' ? ' (Borrador)' : c.estado === 'FINALIZADO' ? ' (Finalizado)' : ''}
              </option>
            ))}
          </select>
        </label>

        <label className="estDocCampoFiltro">
          <span>Inscripción</span>
          <select
            className="estDocSelect"
            value={estado}
            onChange={e => { setEstado(e.target.value); setNumero(0) }}
          >
            <option value="">Todas</option>
            <option value="ACTIVA">Inscrito</option>
            <option value="CANCELADA">Cancelada</option>
          </select>
        </label>

        <label className="estDocCampoFiltro">
          <span>Orden</span>
          <select
            className="estDocSelect"
            value={orden}
            onChange={e => { setOrden(e.target.value as OrdenEstudiantes); setNumero(0) }}
          >
            <option value="nombre_asc">Nombre A–Z</option>
            <option value="nombre_desc">Nombre Z–A</option>
            <option value="recientes">Más recientes</option>
            <option value="fecha_limite">Fecha límite</option>
          </select>
        </label>
      </div>

      {solicitudesPendientes.length > 0 && (
        <section className="estDocPendientesBanda" aria-label="Solicitudes de ampliación pendientes">
          <ul className="estDocPendientesLista">
            {solicitudesPendientes.map(sol => (
              <li key={sol.id}>
                <div className="estDocPendienteInfo">
                  <div className="estDocPendienteCabeceraLinea">
                    <span className="estDocTagPendiente">Ampliación pendiente</span>
                    <strong>{sol.estudianteNombre}</strong>
                    <span className="estDocPendienteSeparador">·</span>
                    <span className="estDocPendienteCurso">{sol.cursoNombre}</span>
                  </div>
                  <small>{sol.motivo}</small>
                </div>
                <button
                  type="button"
                  className="estDocBtnPrimario estDocBtnPeq"
                  onClick={() => setSolicitudEnRevision(sol)}
                >
                  Revisar solicitud
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {error && <p className="docenteAlerta estDocError" role="alert">{error}</p>}
      {cargando && !pagina && <p className="docenteCarga" role="status">Cargando estudiantes…</p>}

      {pagina && pagina.items.length === 0 && (
        <article className="estDocVacio">
          <span className="estDocVacioIcono"><IconoUsuarios /></span>
          <h2>{hayFiltros ? 'Sin resultados' : 'Aún no tienes estudiantes inscritos'}</h2>
          <p>
            {hayFiltros
              ? 'Ninguna inscripción coincide con los filtros aplicados.'
              : 'Cuando tus estudiantes confirmen su inscripción mediante el código o enlace de tus cursos publicados aparecerán aquí.'}
          </p>
        </article>
      )}

      {pagina && pagina.items.length > 0 && (
        <div className="estDocTablaCard">
          <div className="estDocTablaScroll">
            <table className="estDocTabla">
              <thead>
                <tr>
                  <th>Estudiante</th>
                  <th>Curso</th>
                  <th>Progreso</th>
                  <th>Examen final</th>
                  <th>Inscripción</th>
                  <th>Fecha límite</th>
                  <th className="estDocColAccion">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {pagina.items.map(item => (
                  <tr key={item.inscripcionId}>
                    <td data-etiqueta="Estudiante">
                      <div className="estDocCeldaEstudiante">
                        <span className={`estDocAvatar ${tonoAvatar(item.estudianteId)}`} aria-hidden="true">
                          {inicialesDe(item.nombre)}
                        </span>
                        <div className="estDocIdentidad">
                          <strong>{item.nombre}</strong>
                          <small>{item.email}</small>
                        </div>
                      </div>
                    </td>
                    <td data-etiqueta="Curso">
                      <div className="estDocCeldaCurso">
                        <span className="estDocCursoNombre" title={item.cursoNombre}>{item.cursoNombre}</span>
                        {(item.cursoEstado === 'BORRADOR' || item.cursoEstado === 'FINALIZADO' || item.tieneSolicitudPendiente) && (
                          <div className="estDocCursoEtiquetas">
                            {item.cursoEstado === 'BORRADOR' && <span className="estDocCursoBorrador">Borrador</span>}
                            {item.cursoEstado === 'FINALIZADO' && <span className="estDocCursoFinalizado">Finalizado</span>}
                            {item.tieneSolicitudPendiente && (
                              <button
                                type="button"
                                className="estDocTagPendiente estDocTagPendienteBtn"
                                onClick={() => abrirDetalle(`${item.inscripcionId}?seccion=plazos`)}
                              >
                                Solicitud pendiente
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </td>
                    <td data-etiqueta="Progreso">
                      <span className={item.practicasTotal > 0 ? 'estDocProgresoTexto' : 'estDocTextoNeutro'}>
                        {textoProgresoPracticas(item)}
                      </span>
                    </td>
                    <td data-etiqueta="Examen final">
                      <BadgeExamen estado={item.examenFinalEstado} porcentaje={item.examenFinalPorcentaje} />
                    </td>
                    <td data-etiqueta="Inscripción">
                      <BadgeEstadoInscripcion estado={item.estadoInscripcion} />
                    </td>
                    <td data-etiqueta="Fecha límite">
                      <div className="estDocCeldaFecha">
                        <span className={item.fechaLimiteEfectiva ? 'estDocFechaValor' : 'estDocTextoNeutro'}>
                          {formatearFechaNumerica(item.fechaLimiteEfectiva, 'Sin fecha límite')}
                        </span>
                        {item.tieneAmpliacionActiva && <span className="estDocTagAmpliado">Ampliado</span>}
                      </div>
                    </td>
                    <td className="estDocColAccion" data-etiqueta="Acciones">
                      <button
                        type="button"
                        className="estDocBtnVer"
                        aria-label={`Ver detalle de ${item.nombre} en ${item.cursoNombre}`}
                        title="Ver detalle académico"
                        onClick={() => abrirDetalle(item.inscripcionId)}
                      >
                        <IconoOjo />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <footer className="estDocPaginacion">
            <span className="estDocPaginacionInfo">{textoConteo}</span>
            {pagina.totalPages > 1 && (
              <nav className="estDocPaginacionBotones" aria-label="Paginación de estudiantes">
                <button
                  type="button"
                  className="estDocPagBtn"
                  aria-label="Página anterior"
                  disabled={pagina.page === 0}
                  onClick={() => setNumero(pagina.page - 1)}
                >
                  ‹
                </button>
                {numerosPagina.map(idx => (
                  <button
                    key={idx}
                    type="button"
                    className={`estDocPagBtn${idx === pagina.page ? ' activa' : ''}`}
                    aria-current={idx === pagina.page ? 'page' : undefined}
                    onClick={() => setNumero(idx)}
                  >
                    {idx + 1}
                  </button>
                ))}
                <button
                  type="button"
                  className="estDocPagBtn"
                  aria-label="Página siguiente"
                  disabled={pagina.page + 1 >= pagina.totalPages}
                  onClick={() => setNumero(pagina.page + 1)}
                >
                  ›
                </button>
              </nav>
            )}
          </footer>
        </div>
      )}

      {solicitudEnRevision && (
        <ModalAmpliacionDocente
          modo="solicitud"
          solicitud={solicitudEnRevision}
          onCerrar={() => setSolicitudEnRevision(null)}
          onResuelto={msg => {
            setSolicitudEnRevision(null)
            notificar({ tipo: 'exito', mensaje: msg })
            recargar()
          }}
        />
      )}
    </section>
  )
}
