import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { api, type InscripcionResumen, type Pagina } from '../../lib/api'
import { textoError } from '../../lib/errores'
import { formatearFechaCorta as fecha } from '../../lib/formato'
import { infoVisualAnatomia } from './anatomiaVisual'
import './invitacion-estudiante.css'

type FiltroEstadoCurso = 'TODOS' | 'EN_PROGRESO' | 'SIN_INICIAR' | 'COMPLETADOS'

const normalizarCodigo = (valor: string) => valor.trim().replace(/[\s-]+/g, '').toUpperCase()

function clasificarCurso(item: InscripcionResumen): {
  categoria: Exclude<FiltroEstadoCurso, 'TODOS'>
  etiqueta: string
  claseBadge: string
} {
  if (item.progresoEstado === 'CON_PROGRESO' && item.progresoPorcentaje === 100) {
    return { categoria: 'COMPLETADOS', etiqueta: 'Completado', claseBadge: 'estBadgeExito' }
  }
  if (item.progresoEstado === 'CON_PROGRESO') {
    return { categoria: 'EN_PROGRESO', etiqueta: 'En progreso', claseBadge: 'estBadgeCian' }
  }
  if (item.progresoEstado === 'SIN_ACTIVIDAD') {
    return { categoria: 'SIN_INICIAR', etiqueta: 'Sin iniciar', claseBadge: 'estBadgeVioleta' }
  }
  return { categoria: 'SIN_INICIAR', etiqueta: 'Inscrito', claseBadge: 'estBadgeNeutro' }
}

function textoEstadoExamen(estado: InscripcionResumen['examenFinalEstado']): string | null {
  if (estado === 'APROBADO') return 'Examen aprobado'
  if (estado === 'REPROBADO') return 'Examen no aprobado'
  if (estado === 'PENDIENTE') return 'Examen pendiente'
  return null
}

export function MisCursosEstudiante({ ir }: { ir: (destino: string) => void }) {
  const [busqueda, setBusqueda] = useState('')
  const [busquedaAplicada, setBusquedaAplicada] = useState('')
  const [filtro, setFiltro] = useState<FiltroEstadoCurso>('TODOS')
  const [pagina, setPagina] = useState<Pagina<InscripcionResumen> | null>(null)
  const [numero, setNumero] = useState(0)
  const [claveCargada, setClaveCargada] = useState('')
  const [error, setError] = useState('')
  const [modalCodigo, setModalCodigo] = useState(false)
  const [codigo, setCodigo] = useState('')
  const [errorCodigo, setErrorCodigo] = useState('')

  useEffect(() => {
    const temporizador = setTimeout(() => {
      setBusquedaAplicada(busqueda.trim())
      setNumero(0)
    }, 260)
    return () => clearTimeout(temporizador)
  }, [busqueda])

  const params = new URLSearchParams({ page: String(numero), size: '24' })
  if (busquedaAplicada) params.set('q', busquedaAplicada)
  const consulta = params.toString()
  const cargando = claveCargada !== consulta

  useEffect(() => {
    let vigente = true
    api<Pagina<InscripcionResumen>>(`/api/me/inscripciones?${consulta}`)
      .then(datos => { if (vigente) { setError(''); setPagina(datos) } })
      .catch(fallo => { if (vigente) setError(textoError(fallo, 'No se pudo cargar tus cursos.')) })
      .finally(() => { if (vigente) setClaveCargada(consulta) })
    return () => { vigente = false }
  }, [consulta])

  useEffect(() => {
    if (!modalCodigo) return
    const alEscape = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') setModalCodigo(false)
    }
    document.addEventListener('keydown', alEscape)
    return () => document.removeEventListener('keydown', alEscape)
  }, [modalCodigo])

  const conteos = useMemo(() => {
    const lista = pagina?.items ?? []
    const res = { TODOS: lista.length, EN_PROGRESO: 0, SIN_INICIAR: 0, COMPLETADOS: 0 }
    for (const item of lista) {
      res[clasificarCurso(item).categoria]++
    }
    return res
  }, [pagina])

  const cursosFiltrados = useMemo(() => {
    const lista = pagina?.items ?? []
    if (filtro === 'TODOS') return lista
    return lista.filter(item => clasificarCurso(item).categoria === filtro)
  }, [pagina, filtro])

  function abrirModalCodigo() {
    setCodigo('')
    setErrorCodigo('')
    setModalCodigo(true)
  }

  function enviarCodigo(evento: FormEvent) {
    evento.preventDefault()
    setErrorCodigo('')
    const limpio = normalizarCodigo(codigo)
    if (!limpio || limpio.length < 6 || !/^[A-Z0-9]{6,32}$/.test(limpio)) {
      setErrorCodigo('Ingresa un código de invitación válido (solo letras y números, mínimo 6 caracteres).')
      return
    }
    setModalCodigo(false)
    ir(`/unirse/${limpio}`)
  }

  const tieneFiltrosActivos = Boolean(busquedaAplicada) || filtro !== 'TODOS'
  const sinCursosEnAbsoluto = pagina !== null && pagina.totalElements === 0 && !busquedaAplicada

  return <section className="estContenedor" aria-label="Mis cursos privados">
    <header className="estEncabezado">
      <div className="estEncabezadoIzq">
        <span className="estBarraAcento" aria-hidden="true" />
        <div>
          <h1>Mis cursos privados</h1>
          <p>Accede a tus cursos inscritos, consulta tus materiales y sigue tu avance real.</p>
        </div>
      </div>
      <div className="estEncabezadoAcciones">
        <button type="button" className="estBtnPrimario" onClick={abrirModalCodigo}>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          Unirse con código
        </button>
      </div>
    </header>

    {!sinCursosEnAbsoluto && (
      <div className="estBarraFiltros">
        <div className="estCampoConIcono estBuscadorCursos">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <line x1="20" y1="20" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="search"
            className="estInput"
            aria-label="Buscar en mis cursos privados"
            value={busqueda}
            onChange={e => setBusqueda(e.target.value)}
            placeholder="Buscar curso por nombre, descripción o docente…"
          />
          {busqueda && (
            <button
              type="button"
              className="estLimpiarInput"
              aria-label="Limpiar búsqueda"
              onClick={() => setBusqueda('')}
            >
              ×
            </button>
          )}
        </div>

        <div className="estFiltrosPildoras" role="group" aria-label="Filtrar cursos por estado">
          {([
            ['TODOS', 'Todos'],
            ['EN_PROGRESO', 'En progreso'],
            ['SIN_INICIAR', 'Sin iniciar'],
            ['COMPLETADOS', 'Completados'],
          ] as [FiltroEstadoCurso, string][]).map(([clave, texto]) => (
            <button
              key={clave}
              type="button"
              className={`estFiltroBtn${filtro === clave ? ' activo' : ''}`}
              aria-pressed={filtro === clave}
              onClick={() => setFiltro(clave)}
            >
              <span>{texto}</span>
              <span className="estFiltroConteo">{conteos[clave]}</span>
            </button>
          ))}
        </div>
      </div>
    )}

    {error && <div className="estCard estCardError" role="alert"><p>{error}</p></div>}

    {cargando && !pagina && (
      <div className="estCard estEstadoCarga" role="status">Cargando tus cursos privados…</div>
    )}

    {sinCursosEnAbsoluto && (
      <article className="estCard estEstadoVacio">
        <div className="estIconoVacio" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
            <path d="M8 7h8" />
            <path d="M8 11h5" />
          </svg>
        </div>
        <h2>Aún no estás inscrito en cursos privados</h2>
        <p>
          Cuando tu docente comparta un código o enlace de invitación, ingrésalo aquí para revisar la presentación del curso y confirmar tu inscripción.
        </p>
        <div className="estAccionesCentradas">
          <button type="button" className="estBtnPrimario" onClick={abrirModalCodigo}>
            Unirse con código de invitación
          </button>
          <button type="button" className="estBtnSecundario" onClick={() => ir('/catalogo')}>
            Explorar catálogo público
          </button>
        </div>
      </article>
    )}

    {!sinCursosEnAbsoluto && pagina && cursosFiltrados.length === 0 && !cargando && (
      <article className="estCard estEstadoVacio compact">
        <h2>No encontramos cursos con estos filtros</h2>
        <p>Prueba con otra palabra clave o vuelve a mostrar todos tus cursos inscritos.</p>
        {tieneFiltrosActivos && (
          <button
            type="button"
            className="estBtnSecundario"
            onClick={() => { setBusqueda(''); setBusquedaAplicada(''); setFiltro('TODOS') }}
          >
            Limpiar filtros
          </button>
        )}
      </article>
    )}

    {cursosFiltrados.length > 0 && (
      <ul className="estGridCursos">
        {cursosFiltrados.map(item => {
          const estado = clasificarCurso(item)
          const primerModelo = item.modelosAnatomicos[0]
          const visual = primerModelo
            ? infoVisualAnatomia(primerModelo.unidadSlug, primerModelo.unidadNombre)
            : null
          const extrasModelos = Math.max(0, item.modelosAnatomicos.length - 1)
          const etiquetaCta = item.progresoEstado === 'CON_PROGRESO' ? 'Continuar curso →' : 'Ver curso →'

          return (
            <li key={item.inscripcionId} className="estCursoTarjeta">
              <div className="estCursoMedia">
                {visual ? (
                  <img src={visual.imagen} alt="" draggable="false" />
                ) : (
                  <div className="estCursoMediaFallback" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" strokeWidth="1.6">
                      <circle cx="12" cy="12" r="9" />
                      <path d="M12 7v5l3 2" />
                    </svg>
                  </div>
                )}
                <span className={`estCursoEstadoPill ${estado.claseBadge}`}>{estado.etiqueta}</span>
                {primerModelo && (
                  <span className="estCursoModeloPill">
                    {primerModelo.unidadNombre}{extrasModelos > 0 ? ` +${extrasModelos}` : ''}
                  </span>
                )}
              </div>

              <div className="estCursoCuerpo">
                <h2>{item.cursoNombre}</h2>
                <p className="estCursoDocente">
                  Docente: <strong>{item.docenteNombre}</strong>
                  {item.duracionSemanas != null && (
                    <> · {item.duracionSemanas} {item.duracionSemanas === 1 ? 'semana' : 'semanas'}</>
                  )}
                </p>
                {item.fechaLimiteEfectiva && (
                  <p className="estCursoPlazoLinea">
                    <span className={`estPlazoChip ${(item.estadoEducativo ?? 'VIGENTE').toLowerCase()}`}>
                      {item.estadoEducativo === 'FINALIZADO'
                        ? 'Finalizado'
                        : item.estadoEducativo === 'AMPLIADO'
                          ? 'Plazo ampliado'
                          : 'Vigente'}
                    </span>
                    <span>
                      {item.estadoEducativo === 'FINALIZADO'
                        ? `Finalizó el ${fecha(item.fechaLimiteEfectiva)}`
                        : `Hasta el ${fecha(item.fechaLimiteEfectiva)}`}
                    </span>
                  </p>
                )}
                {item.cursoDescripcion && (
                  <p className="estCursoDesc">{item.cursoDescripcion}</p>
                )}

                <div className="estCursoContadores">
                  <span>{item.modelosAnatomicos.length} {item.modelosAnatomicos.length === 1 ? 'modelo' : 'modelos'}</span>
                  <span>{item.cantidadMateriales} {item.cantidadMateriales === 1 ? 'material' : 'materiales'}</span>
                  <span>{item.practicasTotal > 0 ? 'Práctica integrada' : 'Sin práctica'}</span>
                  {item.tieneExamenFinal && <span>Examen final</span>}
                </div>

                <div className="estCursoProgreso">
                  {item.progresoEstado === 'CON_PROGRESO' && item.progresoPorcentaje != null ? (
                    <>
                      <div className="estProgresoCabecera">
                        <span>Progreso real</span>
                        <strong>{item.progresoPorcentaje}%</strong>
                      </div>
                      <div className="estProgresoBarra" role="progressbar" aria-valuenow={item.progresoPorcentaje} aria-valuemin={0} aria-valuemax={100}>
                        <span style={{ width: `${item.progresoPorcentaje}%` }} />
                      </div>
                      <small>
                        {[
                          item.practicasTotal > 0
                            ? (item.practicasCompletadas > 0 ? 'Práctica completada' : 'Práctica pendiente')
                            : null,
                          item.tieneExamenFinal ? textoEstadoExamen(item.examenFinalEstado) : null,
                        ].filter(Boolean).join(' · ') || 'Avance registrado'}
                      </small>
                    </>
                  ) : item.progresoEstado === 'SIN_ACTIVIDAD' ? (
                    <div className="estProgresoSinDatos">
                      <span>Sin actividad registrada todavía</span>
                      <small>Inscrito el {fecha(item.inscritoEn)}</small>
                    </div>
                  ) : (
                    <div className="estProgresoSinDatos">
                      <span>Sin actividades evaluables aún</span>
                      <small>Inscrito el {fecha(item.inscritoEn)}</small>
                    </div>
                  )}
                </div>

                <div className="estCursoPie">
                  <button
                    type="button"
                    className="estBtnPrimario estBtnAncho"
                    onClick={() => ir(`/cursos/${item.cursoId}`)}
                  >
                    {etiquetaCta}
                  </button>
                </div>
              </div>
            </li>
          )
        })}
      </ul>
    )}

    {pagina && pagina.totalPages > 1 && (
      <nav className="estPaginador" aria-label="Paginación de mis cursos">
        <button
          type="button"
          className="estBtnSecundario"
          disabled={pagina.page === 0}
          onClick={() => setNumero(pagina.page - 1)}
        >
          Anterior
        </button>
        <span>Página {pagina.page + 1} de {pagina.totalPages}</span>
        <button
          type="button"
          className="estBtnSecundario"
          disabled={pagina.page + 1 >= pagina.totalPages}
          onClick={() => setNumero(pagina.page + 1)}
        >
          Siguiente
        </button>
      </nav>
    )}

    {modalCodigo && createPortal(
      <div
        className="estModalFondo"
        role="presentation"
        onClick={e => { if (e.target === e.currentTarget) setModalCodigo(false) }}
      >
        <div
          className="estModalCaja estModalPequeno"
          role="dialog"
          aria-modal="true"
          aria-labelledby="estModalUnirseTitulo"
        >
          <div className="estModalCabecera">
            <h2 id="estModalUnirseTitulo">Unirse a un curso privado</h2>
            <button
              type="button"
              className="estModalCerrar"
              aria-label="Cerrar modal"
              onClick={() => setModalCodigo(false)}
            >
              ×
            </button>
          </div>
          <p className="estModalTexto">
            Ingresa el código de invitación que te compartió tu docente. Podrás revisar los datos del curso antes de confirmar tu inscripción.
          </p>
          <form className="estModalForm" onSubmit={enviarCodigo} noValidate>
            <label className="estLabelCampo">
              <span>Código de invitación</span>
              <input
                type="text"
                className="estInput"
                value={codigo}
                onChange={e => { setCodigo(e.target.value.toUpperCase()); setErrorCodigo('') }}
                placeholder="Ej. AX7K2P9M"
                autoComplete="off"
                autoFocus
                maxLength={32}
              />
            </label>
            {errorCodigo && <small className="estErrorCampo" role="alert">{errorCodigo}</small>}
            <div className="estModalAcciones">
              <button type="button" className="estBtnSecundario" onClick={() => setModalCodigo(false)}>
                Cancelar
              </button>
              <button type="submit" className="estBtnPrimario">
                Consultar invitación →
              </button>
            </div>
          </form>
        </div>
      </div>,
      document.body,
    )}
  </section>
}
