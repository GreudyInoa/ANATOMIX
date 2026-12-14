import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  api,
  type InscripcionCurso,
  type InscripcionResumen,
  type Pagina,
  type PresentacionInvitacion,
} from '../../lib/api'
import { textoError } from '../../lib/errores'
import { formatearFechaNumerica } from '../../lib/formato'
import { ModalAccesible } from '../../components/ModalAccesible'
import { useNotificaciones } from '../../components/Notificaciones'
import { IconoLupaPapelera, IconoRecursoPapelera } from '../../components/PapeleraAcciones'
import { AdminEncabezado } from '../admin/AdminEncabezado'
import { infoVisualAnatomia } from './anatomiaVisual'
import iconoLibros from '../../assets/docente/biblioteca.svg'
import '../docente/biblioteca-actividades.css'
import '../docente/papelera-cursos.css'
import './mis-cursos.css'

type FiltroEstadoCurso = 'TODOS' | 'SIN_INICIAR' | 'EN_PROGRESO' | 'COMPLETADOS'

const normalizarCodigo = (valor: string) => valor.trim().replace(/[\s-]+/g, '').toUpperCase()

function categoriaCurso(item: InscripcionResumen): Exclude<FiltroEstadoCurso, 'TODOS'> {
  if (item.progresoEstado === 'CON_PROGRESO' && item.progresoPorcentaje === 100) return 'COMPLETADOS'
  if (item.progresoEstado === 'CON_PROGRESO') return 'EN_PROGRESO'
  return 'SIN_INICIAR'
}

function textoFechaLimite(item: InscripcionResumen): string {
  if (!item.fechaLimiteEfectiva) return 'Sin fecha límite'
  const fechaTexto = formatearFechaNumerica(item.fechaLimiteEfectiva, '')
  if (!fechaTexto) return 'Sin fecha límite'
  if (item.estadoEducativo === 'FINALIZADO') return `Finalizó el ${fechaTexto}`
  if (item.estadoEducativo === 'AMPLIADO' || item.tieneAmpliacionActiva) {
    return `Hasta el ${fechaTexto} · Ampliado`
  }
  return `Hasta el ${fechaTexto}`
}

function progresoVisible(item: InscripcionResumen): number | null {
  if (item.progresoEstado === 'CON_PROGRESO' && item.progresoPorcentaje != null) {
    return item.progresoPorcentaje
  }
  if (item.progresoEstado === 'SIN_ACTIVIDAD') return 0
  return null
}

function IconoEducativo() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
      <path d="M6 12v5c3 3 9 3 12 0v-5" />
    </svg>
  )
}

export function MisCursosEstudiante({ ir }: { ir: (destino: string) => void }) {
  const [busqueda, setBusqueda] = useState('')
  const [busquedaAplicada, setBusquedaAplicada] = useState('')
  const [filtro, setFiltro] = useState<FiltroEstadoCurso>('TODOS')
  const [pagina, setPagina] = useState<Pagina<InscripcionResumen> | null>(null)
  const [numero, setNumero] = useState(0)
  const [recarga, setRecarga] = useState(0)
  const [claveCargada, setClaveCargada] = useState('')
  const [error, setError] = useState('')

  const [modalCodigo, setModalCodigo] = useState(false)
  const [codigo, setCodigo] = useState('')
  const [codigoConsultado, setCodigoConsultado] = useState('')
  const [errorCodigo, setErrorCodigo] = useState('')
  const [consultando, setConsultando] = useState(false)
  const [confirmando, setConfirmando] = useState(false)
  const [presentacion, setPresentacion] = useState<PresentacionInvitacion | null>(null)
  const { notificar } = useNotificaciones()

  useEffect(() => {
    const temporizador = setTimeout(() => {
      setBusquedaAplicada(busqueda.trim())
      setNumero(0)
    }, 260)
    return () => clearTimeout(temporizador)
  }, [busqueda])

  const params = new URLSearchParams({ page: String(numero), size: '24' })
  if (busquedaAplicada) params.set('q', busquedaAplicada)
  const consulta = `${params.toString()}|${recarga}`
  const cargando = claveCargada !== consulta

  useEffect(() => {
    let vigente = true
    api<Pagina<InscripcionResumen>>(`/api/me/inscripciones?${params.toString()}`)
      .then(datos => { if (vigente) { setError(''); setPagina(datos) } })
      .catch(fallo => { if (vigente) setError(textoError(fallo, 'No se pudo cargar tus cursos.')) })
      .finally(() => { if (vigente) setClaveCargada(consulta) })
    return () => { vigente = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [consulta])

  const cursosFiltrados = useMemo(() => {
    const lista = pagina?.items ?? []
    if (filtro === 'TODOS') return lista
    return lista.filter(item => categoriaCurso(item) === filtro)
  }, [pagina, filtro])

  function abrirModalCodigo() {
    setCodigo('')
    setCodigoConsultado('')
    setErrorCodigo('')
    setPresentacion(null)
    setConsultando(false)
    setConfirmando(false)
    setModalCodigo(true)
  }

  function cerrarModalCodigo() {
    if (consultando || confirmando) return
    setModalCodigo(false)
  }

  async function consultarInvitacion(evento: FormEvent) {
    evento.preventDefault()
    if (consultando) return
    setErrorCodigo('')
    const limpio = normalizarCodigo(codigo)
    if (!limpio || limpio.length < 6 || !/^[A-Z0-9]{6,32}$/.test(limpio)) {
      setErrorCodigo('Ingresa un código de invitación válido (solo letras y números, mínimo 6 caracteres).')
      return
    }
    setConsultando(true)
    try {
      const datos = await api<PresentacionInvitacion>(`/api/invitaciones/${encodeURIComponent(limpio)}`)
      setCodigoConsultado(limpio)
      setPresentacion(datos)
    } catch (fallo) {
      setErrorCodigo(textoError(fallo, 'No se pudo consultar la invitación.'))
    } finally {
      setConsultando(false)
    }
  }

  async function confirmarInscripcion() {
    if (!codigoConsultado || confirmando) return
    setConfirmando(true)
    setErrorCodigo('')
    try {
      const resultado = await api<InscripcionCurso>('/api/me/inscripciones', {
        method: 'POST',
        body: JSON.stringify({ codigo: codigoConsultado }),
      })
      setModalCodigo(false)
      setRecarga(actual => actual + 1)
      notificar({
        tipo: 'exito',
        mensaje: resultado.yaExistia
          ? `Ya estabas inscrito en ${resultado.cursoNombre}.`
          : `Inscripción confirmada en ${resultado.cursoNombre}.`,
      })
    } catch (fallo) {
      setErrorCodigo(textoError(fallo, 'No se pudo confirmar la inscripción.'))
    } finally {
      setConfirmando(false)
    }
  }

  const tieneFiltrosActivos = Boolean(busquedaAplicada) || filtro !== 'TODOS'
  const sinCursosEnAbsoluto = pagina !== null && pagina.totalElements === 0 && !busquedaAplicada && !error

  const pieModal = !presentacion ? (
    <>
      <button type="button" className="papModalBtn" onClick={cerrarModalCodigo} disabled={consultando}>
        Cancelar
      </button>
      <button type="submit" form="mcFormUnirseCodigo" className="papModalBtn principal" disabled={consultando} aria-busy={consultando}>
        {consultando ? 'Consultando…' : 'Consultar invitación'}
      </button>
    </>
  ) : presentacion.esDocentePropietario ? (
    <>
      <button type="button" className="papModalBtn" onClick={() => { setPresentacion(null); setErrorCodigo('') }}>
        Probar otro código
      </button>
      <button type="button" className="papModalBtn principal" onClick={cerrarModalCodigo}>
        Cerrar
      </button>
    </>
  ) : presentacion.yaInscrito ? (
    <>
      <button type="button" className="papModalBtn" onClick={cerrarModalCodigo}>
        Cerrar
      </button>
      <button
        type="button"
        className="papModalBtn principal"
        onClick={() => { setModalCodigo(false); ir(`/cursos/${presentacion.cursoId}`) }}
      >
        Ver curso →
      </button>
    </>
  ) : (
    <>
      <button type="button" className="papModalBtn" onClick={cerrarModalCodigo} disabled={confirmando}>
        Cancelar
      </button>
      <button
        type="button"
        className="papModalBtn principal"
        disabled={confirmando}
        aria-busy={confirmando}
        onClick={() => void confirmarInscripcion()}
      >
        {confirmando ? 'Confirmando…' : 'Confirmar inscripción'}
      </button>
    </>
  )

  return <section className="mcViewport" aria-label="Mis cursos">
    <div className="mcCurvaDecorativa izq" aria-hidden="true" />
    <div className="mcCurvaDecorativa der" aria-hidden="true" />
    <div className={`mcContenedor papVista${sinCursosEnAbsoluto ? ' mcContenedorVacio' : ''}`}>
      <AdminEncabezado
        titulo="Mis cursos"
        accion={
          !sinCursosEnAbsoluto ? (
            <button type="button" className="bibActNuevaBtn" onClick={abrirModalCodigo}>
              <span aria-hidden="true">+</span>Unirse con código
            </button>
          ) : undefined
        }
      />

      {!sinCursosEnAbsoluto && (
        <div className="mcFiltros" role="search">
          <div className="papBuscadorWrap">
            <span className="papBuscadorIcono" aria-hidden="true"><IconoLupaPapelera /></span>
            <input
              type="search"
              className="papInput"
              aria-label="Buscar cursos"
              placeholder="Buscar cursos..."
              value={busqueda}
              onChange={evento => setBusqueda(evento.target.value)}
            />
          </div>
          <select
            className="papSelect"
            aria-label="Filtrar por estado"
            value={filtro}
            onChange={evento => setFiltro(evento.target.value as FiltroEstadoCurso)}
          >
            <option value="TODOS">Todos los estados</option>
            <option value="SIN_INICIAR">Sin iniciar</option>
            <option value="EN_PROGRESO">En progreso</option>
            <option value="COMPLETADOS">Completados</option>
          </select>
        </div>
      )}

      {error && (
        <div className="mcEstadoError" role="alert">
          <span>{error}</span>
          <button type="button" className="papBtnRestaurar" onClick={() => setRecarga(actual => actual + 1)}>
            Reintentar
          </button>
        </div>
      )}

      {cargando && !pagina && !error && (
        <p className="mcEstadoTexto" role="status">Cargando cursos…</p>
      )}

      {sinCursosEnAbsoluto && (
        <div className="mcSinCursosWrap">
          <div className="mcSinCursosCard">
            <div className="mcSinCursosIcono" aria-hidden="true">
              <img src={iconoLibros} alt="" draggable="false" />
            </div>
            <h2>Aún no tienes cursos</h2>
            <p>Únete a un curso utilizando el código de invitación que te proporcionó tu docente.</p>
            <button type="button" className="bibActNuevaBtn mcSinCursosBtn" onClick={abrirModalCodigo}>
              <span aria-hidden="true">+</span>Unirse con código
            </button>
          </div>
        </div>
      )}

      {!sinCursosEnAbsoluto && !cargando && !error && pagina && cursosFiltrados.length === 0 && (
        <div className="mcEstadoVacio">
          <p>No se encontraron cursos con los filtros actuales.</p>
          {tieneFiltrosActivos && (
            <button
              type="button"
              className="papBtnRestaurar"
              onClick={() => { setBusqueda(''); setBusquedaAplicada(''); setFiltro('TODOS'); setNumero(0) }}
            >
              Limpiar filtros
            </button>
          )}
        </div>
      )}

      {!error && cursosFiltrados.length > 0 && (
        <ul className="mcGrid">
          {cursosFiltrados.map(item => {
            const primerModelo = item.modelosAnatomicos[0]
            const visual = primerModelo
              ? infoVisualAnatomia(primerModelo.unidadSlug, primerModelo.unidadNombre)
              : null
            const extrasModelos = Math.max(0, item.modelosAnatomicos.length - 1)
            const progreso = progresoVisible(item)

            return (
              <li key={item.inscripcionId} className="mcCard">
                <div className="mcCardMedia">
                  {visual ? (
                    <img src={visual.imagen} alt="" draggable="false" />
                  ) : (
                    <div className="mcCardMediaFallback" aria-hidden="true">
                      <IconoRecursoPapelera tipo="curso" />
                    </div>
                  )}
                  {extrasModelos > 0 && (
                    <span
                      className="mcCardExtraOrganos"
                      title={item.modelosAnatomicos.map(m => m.unidadNombre).join(', ')}
                      aria-label={`${item.modelosAnatomicos.length} órganos asociados`}
                    >
                      +{extrasModelos}
                    </span>
                  )}
                </div>

                <div className="mcCardCuerpo">
                  <h2>{item.cursoNombre}</h2>

                  <p className={`mcCardFecha${item.estadoEducativo === 'FINALIZADO' ? ' vencido' : ''}`}>
                    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <rect x="3" y="4" width="18" height="18" rx="2" />
                      <line x1="16" y1="2" x2="16" y2="6" />
                      <line x1="8" y1="2" x2="8" y2="6" />
                      <line x1="3" y1="10" x2="21" y2="10" />
                    </svg>
                    <span>{textoFechaLimite(item)}</span>
                  </p>

                  <div className="mcCardProgreso">
                    <div className="mcProgresoCabecera">
                      <span>Progreso</span>
                      <strong>{progreso != null ? `${progreso}%` : '—'}</strong>
                    </div>
                    <div
                      className="mcProgresoBarra"
                      role="progressbar"
                      aria-label={`Progreso de ${item.cursoNombre}`}
                      aria-valuenow={progreso ?? 0}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuetext={progreso != null ? `${progreso}%` : 'Sin actividades evaluables'}
                    >
                      <span style={{ width: `${progreso ?? 0}%` }} />
                    </div>
                  </div>

                  <button
                    type="button"
                    className="bibActNuevaBtn mcCardBtn"
                    onClick={() => ir(`/cursos/${item.cursoId}`)}
                  >
                    Ver curso <span aria-hidden="true">→</span>
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {!cargando && !error && pagina && pagina.totalPages > 1 && (
        <nav className="mcPaginacion" aria-label="Paginación de mis cursos">
          <button
            type="button"
            className="papPagBtn"
            disabled={pagina.page === 0}
            onClick={() => setNumero(pagina.page - 1)}
          >
            Anterior
          </button>
          <span>Página {pagina.page + 1} de {pagina.totalPages}</span>
          <button
            type="button"
            className="papPagBtn"
            disabled={pagina.page + 1 >= pagina.totalPages}
            onClick={() => setNumero(pagina.page + 1)}
          >
            Siguiente
          </button>
        </nav>
      )}
    </div>

    <ModalAccesible
      abierto={modalCodigo}
      onCerrar={cerrarModalCodigo}
      titulo="Unirse a un curso"
      icono={<IconoEducativo />}
      cerrarBloqueado={consultando || confirmando}
      claseAdicional="papModalConfirmacion papModalRestaurar"
      pie={pieModal}
    >
      {!presentacion ? (
        <>
          <p>Ingresa el código de invitación de tu docente.</p>
          <form id="mcFormUnirseCodigo" className="mcModalForm" onSubmit={evento => void consultarInvitacion(evento)} noValidate>
            <label className="mcModalCampo">
              <span>Código de invitación</span>
              <input
                type="text"
                className="mcModalInput"
                value={codigo}
                onChange={evento => { setCodigo(evento.target.value.toUpperCase()); setErrorCodigo('') }}
                placeholder="Escribe el código..."
                autoComplete="off"
                maxLength={32}
                disabled={consultando}
              />
            </label>
            {errorCodigo && <p className="papModalError" role="alert">{errorCodigo}</p>}
          </form>
        </>
      ) : (
        <div className="mcModalPreview">
          <div className="mcModalCursoCard">
            <strong>{presentacion.cursoNombre}</strong>
            <p className="mcModalCursoMeta">
              Docente: {presentacion.docenteNombre}
              {presentacion.duracionSemanas != null && (
                <> · {presentacion.duracionSemanas} {presentacion.duracionSemanas === 1 ? 'semana' : 'semanas'}</>
              )}
            </p>
            {presentacion.cursoDescripcion && (
              <p className="mcModalCursoDesc">{presentacion.cursoDescripcion}</p>
            )}
            <div className="mcModalResumenLista">
              <span>{presentacion.cantidadModelos} {presentacion.cantidadModelos === 1 ? 'modelo' : 'modelos'}</span>
              <span>{presentacion.cantidadMateriales} {presentacion.cantidadMateriales === 1 ? 'material' : 'materiales'}</span>
              <span>{presentacion.cantidadPracticas} {presentacion.cantidadPracticas === 1 ? 'práctica' : 'prácticas'}</span>
              {presentacion.tieneExamenFinal && <span>Examen final</span>}
            </div>
          </div>

          {presentacion.esDocentePropietario ? (
            <p className="mcModalAviso">
              Eres el docente propietario de este curso y no puedes inscribirte como estudiante.
            </p>
          ) : presentacion.yaInscrito ? (
            <p className="mcModalAviso">
              Ya tienes una inscripción activa en este curso.
            </p>
          ) : (
            <p className="mcModalNota">
              Al confirmar tu inscripción, el docente verá tu nombre y correo en el listado del curso.
            </p>
          )}

          {errorCodigo && <p className="papModalError" role="alert">{errorCodigo}</p>}
        </div>
      )}
    </ModalAccesible>
  </section>
}
