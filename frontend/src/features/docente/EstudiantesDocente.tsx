import { useCallback, useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  api,
  type EstudianteDetalle,
  type EstudianteDocente,
  type EstudiantesDocentePagina,
} from '../../lib/api'
import { FichasAsignadasSeccion } from './FichasAsignadasSeccion'
import './estudiantes-docente.css'

const textoError = (error: unknown) => error instanceof Error ? error.message : 'No se pudo completar la operación.'

const formatearFechaCorta = (valor: string | null) => {
  if (!valor) return '—'
  const fecha = new Date(valor)
  return Number.isNaN(fecha.getTime())
    ? valor
    : new Intl.DateTimeFormat('es-CL', { dateStyle: 'medium', timeZone: 'America/Santiago' }).format(fecha)
}

const formatearFechaHora = (valor: string | null) => {
  if (!valor) return '—'
  const fecha = new Date(valor)
  return Number.isNaN(fecha.getTime())
    ? valor
    : new Intl.DateTimeFormat('es-CL', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Santiago' }).format(fecha)
}

const formatearPuntaje = (puntaje: number | null, maximo: number | null) => {
  if (puntaje === null) return '—'
  const p = Number.isInteger(puntaje) ? String(puntaje) : puntaje.toFixed(1)
  if (maximo === null || maximo <= 0) return `${p} pts`
  const m = Number.isInteger(maximo) ? String(maximo) : maximo.toFixed(1)
  return `${p} / ${m} pts`
}

const ETIQUETA_PRACTICA: Record<string, string> = {
  QUIZ: 'Quiz',
  VERDADERO_FALSO: 'Verdadero / Falso',
  MIXTA: 'Mixta',
}

const AVATAR_TONOS = ['violeta', 'azul', 'indigo', 'turquesa', 'oceano'] as const

function inicialesDe(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean)
  if (partes.length === 0) return 'ES'
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase()
  return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase()
}

function tonoAvatar(id: string): (typeof AVATAR_TONOS)[number] {
  let hash = 0
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0
  }
  return AVATAR_TONOS[hash % AVATAR_TONOS.length]
}

function IconoUsuarios() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
}

function IconoBirrete() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
    <path d="M6 12v5c3 3 9 3 12 0v-5" />
  </svg>
}

function IconoCheckCirculo() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="m9 12 2 2 4-4" />
  </svg>
}

function IconoReloj() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
}

function IconoEquisCirculo() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="m15 9-6 6M9 9l6 6" />
  </svg>
}

function IconoLupa() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.6-3.6" />
  </svg>
}

function IconoOjo() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
}

function BadgeExamen({ estado, porcentaje }: { estado: EstudianteDocente['examenFinalEstado']; porcentaje?: number | null }) {
  if (estado === 'APROBADO') {
    return <span className="estDocPildoraExamen aprobado" title={porcentaje != null ? `Mejor resultado: ${porcentaje}%` : undefined}>
      <IconoCheckCirculo />
      <span>Aprobado</span>
    </span>
  }
  if (estado === 'REPROBADO') {
    return <span className="estDocPildoraExamen reprobado" title={porcentaje != null ? `Mejor resultado: ${porcentaje}%` : undefined}>
      <IconoEquisCirculo />
      <span>Reprobado</span>
    </span>
  }
  if (estado === 'PENDIENTE') {
    return <span className="estDocPildoraExamen pendiente">
      <IconoReloj />
      <span>Pendiente</span>
    </span>
  }
  return <span className="estDocTextoNeutro">No disponible</span>
}

function BadgeEstadoInscripcion({ estado }: { estado: 'ACTIVA' | 'CANCELADA' }) {
  return estado === 'ACTIVA'
    ? <span className="estDocPildoraEstado activa">Inscrito</span>
    : <span className="estDocPildoraEstado cancelada">Cancelada</span>
}

function CeldaProgreso({ item }: { item: EstudianteDocente }) {
  if (item.progresoEstado === 'CON_PROGRESO' && item.progresoPorcentaje !== null) {
    return <div className="estDocProgresoWrap" aria-label={`Progreso ${item.progresoPorcentaje}%`}>
      <div className="estDocProgresoBarra" aria-hidden="true">
        <span style={{ width: `${Math.max(4, Math.min(100, item.progresoPorcentaje))}%` }} />
      </div>
      <span className="estDocProgresoPct">{item.progresoPorcentaje} %</span>
    </div>
  }
  if (item.progresoEstado === 'SIN_ACTIVIDAD') {
    return <span className="estDocTextoNeutro">Sin actividad registrada</span>
  }
  return <span className="estDocTextoNeutro">No disponible</span>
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

function ModalDetalleEstudiante({
  inscripcionId,
  onCerrar,
  onActualizado,
}: {
  inscripcionId: string
  onCerrar: () => void
  onActualizado: (mensaje: string) => void
}) {
  const [detalle, setDetalle] = useState<EstudianteDetalle | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [confirmandoAccion, setConfirmandoAccion] = useState<'CANCELADA' | 'ACTIVA' | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [submodalFichaAbierto, setSubmodalFichaAbierto] = useState(false)

  useEffect(() => {
    let vigente = true
    setCargando(true)
    setError('')
    api<EstudianteDetalle>(`/api/docente/estudiantes/${inscripcionId}`)
      .then(datos => { if (vigente) setDetalle(datos) })
      .catch(fallo => { if (vigente) setError(textoError(fallo)) })
      .finally(() => { if (vigente) setCargando(false) })
    return () => { vigente = false }
  }, [inscripcionId])

  useEffect(() => {
    const alTecla = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape' && !guardando && !submodalFichaAbierto) onCerrar()
    }
    document.addEventListener('keydown', alTecla)
    return () => document.removeEventListener('keydown', alTecla)
  }, [guardando, submodalFichaAbierto, onCerrar])

  async function aplicarCambioEstado(nuevoEstado: 'ACTIVA' | 'CANCELADA') {
    if (!detalle || guardando) return
    setGuardando(true)
    setError('')
    try {
      const actualizado = await api<EstudianteDetalle>(`/api/docente/estudiantes/${detalle.inscripcionId}/estado`, {
        method: 'PATCH',
        body: JSON.stringify({ version: detalle.version, estado: nuevoEstado }),
      })
      setDetalle(actualizado)
      setConfirmandoAccion(null)
      onActualizado(nuevoEstado === 'CANCELADA'
        ? `Inscripción de ${actualizado.nombre} en «${actualizado.cursoNombre}» cancelada.`
        : `Inscripción de ${actualizado.nombre} en «${actualizado.cursoNombre}» reactivada.`)
    } catch (fallo) {
      setError(textoError(fallo))
      setConfirmandoAccion(null)
    } finally {
      setGuardando(false)
    }
  }

  return createPortal(
    <div
      className="estDocModalFondo"
      role="presentation"
      onClick={evento => { if (evento.target === evento.currentTarget && !guardando) onCerrar() }}
    >
      <div
        className="estDocModal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="estDocModalTitulo"
      >
        <header className="estDocModalCabecera">
          <div className="estDocModalIdentidad">
            <span className={`estDocAvatar ${detalle ? tonoAvatar(detalle.estudianteId) : 'violeta'}`} aria-hidden="true">
              {detalle ? inicialesDe(detalle.nombre) : 'ES'}
            </span>
            <div className="estDocModalPersona">
              <h2 id="estDocModalTitulo">{detalle?.nombre ?? 'Detalle del estudiante'}</h2>
              <p>{detalle?.email ?? 'Consultando antecedentes de inscripción…'}</p>
            </div>
          </div>
          <button
            type="button"
            className="estDocModalCerrar"
            aria-label="Cerrar detalle"
            disabled={guardando}
            onClick={onCerrar}
          >
            ×
          </button>
        </header>

        <div className="estDocModalCuerpo">
          {cargando && <p className="estDocModalCarga" role="status">Cargando registros del estudiante…</p>}
          {error && <p className="docenteAlerta estDocModalError" role="alert">{error}</p>}

          {!cargando && detalle && <>
            <section className="estDocModalBloque" aria-label="Inscripción en el curso">
              <div className="estDocModalMetaGrid">
                <div>
                  <span className="estDocMetaEtiqueta">Curso</span>
                  <strong className="estDocMetaValor">{detalle.cursoNombre}</strong>
                </div>
                <div>
                  <span className="estDocMetaEtiqueta">Estado de inscripción</span>
                  <div className="estDocMetaEstado"><BadgeEstadoInscripcion estado={detalle.estadoInscripcion} /></div>
                </div>
                <div>
                  <span className="estDocMetaEtiqueta">Fecha de inscripción</span>
                  <strong className="estDocMetaValor">{formatearFechaHora(detalle.inscritoEn)}</strong>
                </div>
                <div>
                  <span className="estDocMetaEtiqueta">Progreso registrado</span>
                  <strong className="estDocMetaValor">
                    {detalle.progresoEstado === 'CON_PROGRESO' && detalle.progresoPorcentaje !== null
                      ? `${detalle.progresoPorcentaje} %`
                      : detalle.progresoEstado === 'SIN_ACTIVIDAD'
                        ? 'Sin actividad registrada'
                        : 'No disponible'}
                  </strong>
                </div>
              </div>
            </section>

            <section className="estDocModalBloque" aria-label="Práctica unificada del curso">
              <div className="estDocBloqueHeader">
                <h3>Práctica del curso</h3>
                <span className="estDocBloqueContador">
                  {!detalle.practicaUnificada?.disponible
                    ? 'Sin preguntas prácticas'
                    : detalle.practicaUnificada.estado === 'COMPLETADA'
                      ? 'Completada'
                      : detalle.practicaUnificada.estado === 'EN_CURSO'
                        ? 'En curso'
                        : 'Sin entregas'}
                </span>
              </div>
              {!detalle.practicaUnificada?.disponible ? (
                <p className="estDocVacioLinea">Este curso no tiene preguntas de práctica configuradas actualmente.</p>
              ) : (
                <div className="estDocExamenResumen">
                  <div>
                    <span className="estDocMetaEtiqueta">Total preguntas</span>
                    <strong className="estDocMetaValor">{detalle.practicaUnificada.totalPreguntas}</strong>
                  </div>
                  <div>
                    <span className="estDocMetaEtiqueta">Intentos entregados</span>
                    <strong className="estDocMetaValor">{detalle.practicaUnificada.cantidadIntentos}</strong>
                  </div>
                  <div>
                    <span className="estDocMetaEtiqueta">Mejor resultado</span>
                    <strong className="estDocMetaValor">
                      {detalle.practicaUnificada.cantidadIntentos > 0
                        ? `${formatearPuntaje(detalle.practicaUnificada.mejorPuntaje, detalle.practicaUnificada.puntajeMaximo)}${detalle.practicaUnificada.mejorPorcentaje != null ? ` (${detalle.practicaUnificada.mejorPorcentaje} %)` : ''}`
                        : 'Sin entregas registradas'}
                    </strong>
                  </div>
                  <div>
                    <span className="estDocMetaEtiqueta">Última entrega</span>
                    <strong className="estDocMetaValor">
                      {detalle.practicaUnificada.ultimoIntentoEn ? formatearFechaCorta(detalle.practicaUnificada.ultimoIntentoEn) : '—'}
                    </strong>
                  </div>
                </div>
              )}
              {detalle.practicas.some(p => p.cantidadIntentos > 0) && (
                <ul className="estDocPracticasLista" style={{ marginTop: 10 }}>
                  {detalle.practicas.filter(p => p.cantidadIntentos > 0).map(p => (
                    <li key={p.actividadId} className="estDocPracticaItem">
                      <div className="estDocPracticaInfo">
                        <strong>{p.titulo}</strong>
                        <small>
                          Registro previo · {ETIQUETA_PRACTICA[p.tipoPractica] ?? p.tipoPractica}
                          {p.ultimoIntentoEn ? ` · ${formatearFechaCorta(p.ultimoIntentoEn)}` : ''}
                        </small>
                      </div>
                      <div className="estDocPracticaResultado">
                        <span className="estDocPuntajeTag">{formatearPuntaje(p.mejorPuntaje, p.puntajeMaximo)}</span>
                        <small>{p.cantidadIntentos} {p.cantidadIntentos === 1 ? 'intento' : 'intentos'}</small>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="estDocModalBloque" aria-label="Examen final">
              <div className="estDocBloqueHeader">
                <h3>Examen final</h3>
                <BadgeExamen estado={detalle.examenFinal.estado} porcentaje={detalle.examenFinal.mejorPorcentaje} />
              </div>
              {!detalle.examenFinal.configurado ? (
                <p className="estDocVacioLinea">No disponible · Este curso no tiene un examen final configurado.</p>
              ) : (
                <div className="estDocExamenResumen">
                  <div>
                    <span className="estDocMetaEtiqueta">Evaluación</span>
                    <strong className="estDocMetaValor">{detalle.examenFinal.titulo ?? 'Examen final'}</strong>
                  </div>
                  <div>
                    <span className="estDocMetaEtiqueta">Intentos entregados</span>
                    <strong className="estDocMetaValor">
                      {detalle.examenFinal.cantidadIntentos}
                      {detalle.examenFinal.intentosPermitidos != null ? ` / ${detalle.examenFinal.intentosPermitidos}` : ''}
                    </strong>
                  </div>
                  <div>
                    <span className="estDocMetaEtiqueta">Mejor resultado</span>
                    <strong className="estDocMetaValor">
                      {detalle.examenFinal.cantidadIntentos > 0
                        ? `${formatearPuntaje(detalle.examenFinal.mejorPuntaje, detalle.examenFinal.puntajeMaximo)}${detalle.examenFinal.mejorPorcentaje != null ? ` (${detalle.examenFinal.mejorPorcentaje} %)` : ''}`
                        : 'Sin entregas registradas'}
                    </strong>
                  </div>
                  <div>
                    <span className="estDocMetaEtiqueta">Aprobación mínima</span>
                    <strong className="estDocMetaValor">
                      {detalle.examenFinal.porcentajeAprobacion != null ? `${detalle.examenFinal.porcentajeAprobacion} %` : '—'}
                    </strong>
                  </div>
                </div>
              )}
            </section>

            <FichasAsignadasSeccion
              inscripcionId={detalle.inscripcionId}
              estudianteNombre={detalle.nombre}
              estudianteEmail={detalle.email}
              cursoNombre={detalle.cursoNombre}
              inscripcionActiva={detalle.estadoInscripcion === 'ACTIVA'}
              onAvisoGlobal={onActualizado}
              onSubmodalAbiertoChange={setSubmodalFichaAbierto}
            />

            {confirmandoAccion && (
              <div className="estDocConfirmacionInline" role="region" aria-label="Confirmar cambio de inscripción">
                <p>
                  {confirmandoAccion === 'CANCELADA'
                    ? `¿Cancelar la inscripción de ${detalle.nombre} en «${detalle.cursoNombre}»? Dejará de tener acceso a este curso privado, sin modificar su cuenta ni sus inscripciones en otros cursos.`
                    : `¿Reactivar la inscripción de ${detalle.nombre} en «${detalle.cursoNombre}»? Recuperará el acceso al curso mientras permanezca publicado.`}
                </p>
                <div className="estDocConfirmacionAcciones">
                  <button type="button" className="estDocBtnSecundario" disabled={guardando} onClick={() => setConfirmandoAccion(null)}>
                    Volver
                  </button>
                  <button
                    type="button"
                    className={confirmandoAccion === 'CANCELADA' ? 'estDocBtnPeligro' : 'estDocBtnPrimario'}
                    disabled={guardando}
                    onClick={() => aplicarCambioEstado(confirmandoAccion)}
                  >
                    {guardando ? 'Guardando…' : confirmandoAccion === 'CANCELADA' ? 'Confirmar cancelación' : 'Confirmar reactivación'}
                  </button>
                </div>
              </div>
            )}
          </>}
        </div>

        <footer className="estDocModalPie">
          {detalle && !confirmandoAccion && (
            detalle.estadoInscripcion === 'ACTIVA' ? (
              <button
                type="button"
                className="estDocBtnPeligroSutil"
                disabled={guardando}
                onClick={() => setConfirmandoAccion('CANCELADA')}
              >
                Cancelar inscripción
              </button>
            ) : (
              <button
                type="button"
                className="estDocBtnPrimario"
                disabled={guardando}
                onClick={() => setConfirmandoAccion('ACTIVA')}
              >
                Reactivar inscripción
              </button>
            )
          )}
          <button type="button" className="estDocBtnSecundario estDocModalBtnDerecha" disabled={guardando} onClick={onCerrar}>
            Cerrar
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  )
}

export function EstudiantesDocente() {
  const [q, setQ] = useState('')
  const [cursoId, setCursoId] = useState('')
  const [estado, setEstado] = useState('')
  const [numero, setNumero] = useState(0)
  const [pagina, setPagina] = useState<EstudiantesDocentePagina | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const [recarga, setRecarga] = useState(0)
  const [seleccionada, setSeleccionada] = useState<string | null>(null)

  const recargar = useCallback(() => setRecarga(v => v + 1), [])

  useEffect(() => {
    let vigente = true
    setCargando(true)
    const params = new URLSearchParams({ page: String(numero), size: '8' })
    if (q.trim()) params.set('q', q.trim())
    if (cursoId) params.set('cursoId', cursoId)
    if (estado) params.set('estado', estado)

    const temporizador = setTimeout(() => {
      api<EstudiantesDocentePagina>(`/api/docente/estudiantes?${params}`)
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
        .finally(() => { if (vigente) setCargando(false) })
    }, q ? 220 : 0)

    return () => { vigente = false; clearTimeout(temporizador) }
  }, [q, cursoId, estado, numero, recarga])

  const resumen = pagina?.resumen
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

  return <section className="estDocVista" aria-label="Estudiantes">
    <header className="estDocEncabezado">
      <span className="estDocAcento" aria-hidden="true" />
      <div>
        <h1>Estudiantes</h1>
        <p>Consulta los participantes y su progreso en tus cursos.</p>
      </div>
    </header>

    <div className="estDocMetricas" aria-label="Resumen de estudiantes">
      <article className="estDocMetrica violeta">
        <span className="estDocMetricaIcono violeta"><IconoUsuarios /></span>
        <div className="estDocMetricaTexto">
          <h2>Estudiantes inscritos</h2>
          <p className="estDocMetricaValor">{resumen ? resumen.estudiantesUnicos : '—'}</p>
          <small className="estDocMetricaSub">
            {resumen
              ? `Únicos · ${resumen.inscripcionesActivas} ${resumen.inscripcionesActivas === 1 ? 'inscripción activa' : 'inscripciones activas'}`
              : 'Consultando…'}
          </small>
        </div>
      </article>

      <article className="estDocMetrica azul">
        <span className="estDocMetricaIcono azul"><IconoBirrete /></span>
        <div className="estDocMetricaTexto">
          <h2>Cursos activos</h2>
          <p className="estDocMetricaValor">{resumen ? resumen.cursosActivos : '—'}</p>
          <small className="estDocMetricaSub">
            {resumen
              ? `${resumen.cursosTotales} ${resumen.cursosTotales === 1 ? 'curso' : 'cursos'} en Mis cursos`
              : 'Consultando…'}
          </small>
        </div>
      </article>

      <article className="estDocMetrica verde">
        <span className="estDocMetricaIcono verde"><IconoCheckCirculo /></span>
        <div className="estDocMetricaTexto">
          <h2>Aprobados</h2>
          <p className="estDocMetricaValor">{resumen ? resumen.aprobados : '—'}</p>
          <small className="estDocMetricaSub">Examen final aprobado</small>
        </div>
      </article>
    </div>

    <div className="estDocFiltros" role="search" aria-label="Filtrar estudiantes">
      <label className="estDocCampoFiltro">
        <span>Buscar</span>
        <div className="estDocBuscadorWrap">
          <span className="estDocBuscadorIcono" aria-hidden="true"><IconoLupa /></span>
          <input
            type="search"
            className="estDocInput"
            value={q}
            onChange={e => { setQ(e.target.value); setNumero(0) }}
            placeholder="Buscar por nombre o correo..."
          />
        </div>
      </label>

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
              {c.nombre}{c.estado === 'BORRADOR' ? ' (Borrador)' : ''}
            </option>
          ))}
        </select>
      </label>

      <label className="estDocCampoFiltro">
        <span>Estado</span>
        <select
          className="estDocSelect"
          value={estado}
          onChange={e => { setEstado(e.target.value); setNumero(0) }}
        >
          <option value="">Todos</option>
          <option value="ACTIVA">Inscrito</option>
          <option value="CANCELADA">Cancelada</option>
        </select>
      </label>
    </div>

    {aviso && (
      <div className="estDocAviso" role="status">
        <span>{aviso}</span>
        <button type="button" aria-label="Cerrar aviso" onClick={() => setAviso('')}>×</button>
      </div>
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
                <th>Estado</th>
                <th className="estDocColAccion"><span className="estDocSrOnly">Detalle</span></th>
              </tr>
            </thead>
            <tbody>
              {pagina.items.map(item => (
                <tr key={item.inscripcionId}>
                  <td>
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
                  <td>
                    <div className="estDocCeldaCurso">
                      <span className="estDocCursoIcono" aria-hidden="true"><IconoOjo /></span>
                      <span className="estDocCursoNombre" title={item.cursoNombre}>{item.cursoNombre}</span>
                      {item.cursoEstado === 'BORRADOR' && <span className="estDocCursoBorrador">Borrador</span>}
                    </div>
                  </td>
                  <td><CeldaProgreso item={item} /></td>
                  <td><BadgeExamen estado={item.examenFinalEstado} porcentaje={item.examenFinalPorcentaje} /></td>
                  <td><BadgeEstadoInscripcion estado={item.estadoInscripcion} /></td>
                  <td className="estDocColAccion">
                    <button
                      type="button"
                      className="estDocBtnVer"
                      aria-label={`Ver detalle de ${item.nombre} en ${item.cursoNombre}`}
                      title="Ver detalle"
                      onClick={() => setSeleccionada(item.inscripcionId)}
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

    {seleccionada && (
      <ModalDetalleEstudiante
        inscripcionId={seleccionada}
        onCerrar={() => setSeleccionada(null)}
        onActualizado={msg => {
          setAviso(msg)
          recargar()
        }}
      />
    )}
  </section>
}
