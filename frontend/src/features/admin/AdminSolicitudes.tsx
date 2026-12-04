import { useEffect, useState } from 'react'
import {
  api,
  type AdminResumenSolicitudes,
  type AdminSolicitud,
  type Pagina,
} from '../../lib/api'
import { textoError } from '../../lib/errores'
import { AdminModal } from './AdminModal'
import {
  ETIQUETA_ESTADO_GENERAL,
  formatearFechaHora,
  limpiarInstitucion,
  limpiarNombrePersona,
  limpiarTextoAuditoria,
} from './formatoAdmin'

type AccionDecision = 'aprobar' | 'rechazar' | 'correccion'

export function AdminSolicitudes({ onPendientesActualizadas }: { onPendientesActualizadas?: (n: number) => void }) {
  const [resumen, setResumen] = useState<AdminResumenSolicitudes | null>(null)
  const [pagina, setPagina] = useState<Pagina<AdminSolicitud> | null>(null)
  const [busqueda, setBusqueda] = useState('')
  const [busquedaAplicada, setBusquedaAplicada] = useState('')
  const [estadoFiltro, setEstadoFiltro] = useState<string>('')
  const [orden, setOrden] = useState('creadoEn,desc')
  const [numeroPagina, setNumeroPagina] = useState(0)
  const [recarga, setRecarga] = useState(0)
  const [claveCargada, setClaveCargada] = useState('')
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')

  const [detalle, setDetalle] = useState<AdminSolicitud | null>(null)
  const [cargandoDetalle, setCargandoDetalle] = useState(false)
  const [vistaComprobante, setVistaComprobante] = useState<{ id: string; url: string; cargando: boolean; error: string } | null>(null)
  const [modalDecision, setModalDecision] = useState<{ solicitud: AdminSolicitud; accion: AccionDecision } | null>(null)
  const [motivoDecision, setMotivoDecision] = useState('')
  const [procesando, setProcesando] = useState(false)
  const [errorModal, setErrorModal] = useState('')

  useEffect(() => {
    const t = setTimeout(() => {
      setBusquedaAplicada(busqueda.trim())
      setNumeroPagina(0)
    }, 260)
    return () => clearTimeout(t)
  }, [busqueda])

  const params = new URLSearchParams({
    page: String(numeroPagina),
    size: '10',
    sort: orden,
  })
  if (estadoFiltro) params.set('estado', estadoFiltro)
  if (busquedaAplicada) params.set('q', busquedaAplicada)
  const consulta = params.toString()
  const claveConsulta = `${consulta}|${recarga}`
  const cargando = claveCargada !== claveConsulta

  useEffect(() => {
    let vigente = true
    api<AdminResumenSolicitudes>('/api/admin/solicitudes-docente/resumen')
      .then(datos => {
        if (!vigente) return
        setResumen(datos)
        onPendientesActualizadas?.(datos.pendientes)
      })
      .catch(() => {
        // Mantiene el último estado si ocurre un fallo transitorio
      })
    return () => { vigente = false }
  }, [onPendientesActualizadas, recarga])

  useEffect(() => {
    let vigente = true
    api<Pagina<AdminSolicitud>>(`/api/admin/solicitudes-docente?${consulta}`)
      .then(datos => {
        if (!vigente) return
        setPagina(datos)
        setError('')
      })
      .catch(fallo => {
        if (vigente) setError(textoError(fallo))
      })
      .finally(() => {
        if (vigente) setClaveCargada(claveConsulta)
      })
    return () => { vigente = false }
  }, [consulta, claveConsulta])

  useEffect(() => {
    return () => {
      if (vistaComprobante?.url) URL.revokeObjectURL(vistaComprobante.url)
    }
  }, [vistaComprobante])

  async function abrirDetalle(id: string) {
    setCargandoDetalle(true)
    setError('')
    try {
      const datos = await api<AdminSolicitud>(`/api/admin/solicitudes-docente/${id}`)
      setDetalle(datos)
    } catch (fallo) {
      setError(textoError(fallo))
    } finally {
      setCargandoDetalle(false)
    }
  }

  async function abrirComprobante(id: string) {
    if (vistaComprobante?.url) URL.revokeObjectURL(vistaComprobante.url)
    setVistaComprobante({ id, url: '', cargando: true, error: '' })
    try {
      const res = await fetch(`/api/admin/solicitudes-docente/${id}/documento?inline=true`, {
        credentials: 'same-origin',
      })
      if (!res.ok) throw new Error('No se pudo cargar el comprobante adjunto.')
      const blob = await res.blob()
      const objectUrl = URL.createObjectURL(blob)
      setVistaComprobante({ id, url: objectUrl, cargando: false, error: '' })
    } catch (fallo) {
      setVistaComprobante({ id, url: '', cargando: false, error: textoError(fallo) })
    }
  }

  function cerrarComprobante() {
    if (vistaComprobante?.url) URL.revokeObjectURL(vistaComprobante.url)
    setVistaComprobante(null)
  }

  function abrirDecision(solicitud: AdminSolicitud, accion: AccionDecision) {
    setModalDecision({ solicitud, accion })
    setMotivoDecision('')
    setErrorModal('')
  }

  async function confirmarDecision() {
    if (!modalDecision) return
    const { solicitud, accion } = modalDecision
    const comentario = motivoDecision.trim()
    if (accion !== 'aprobar' && !comentario) {
      setErrorModal(accion === 'rechazar'
        ? 'Ingresa el motivo del rechazo antes de confirmar.'
        : 'Ingresa las observaciones de corrección para el solicitante.')
      return
    }
    setProcesando(true)
    setErrorModal('')
    try {
      const actualizada = await api<AdminSolicitud>(
        `/api/admin/solicitudes-docente/${solicitud.id}/${accion}`,
        { method: 'POST', body: JSON.stringify({ motivo: comentario || null }) },
      )
      setModalDecision(null)
      if (detalle?.id === solicitud.id) {
        setDetalle(actualizada)
      }
      const nombreLimpio = limpiarNombrePersona(solicitud.solicitanteNombre, 'la cuenta solicitante')
      setAviso(
        accion === 'aprobar'
          ? `Solicitud aprobada. Se habilitó el rol docente para ${nombreLimpio}.`
          : accion === 'rechazar'
            ? 'Solicitud rechazada y registrada en el historial.'
            : 'Corrección solicitada. El solicitante podrá enviar un nuevo expediente desde Mi solicitud.',
      )
      setRecarga(actual => actual + 1)
    } catch (fallo) {
      setErrorModal(textoError(fallo))
    } finally {
      setProcesando(false)
    }
  }

  return <section className="adminSeccion" aria-label="Solicitudes de acceso docente">
    <header className="adminEncabezado">
      <div className="adminEncabezadoTexto">
        <span className="adminBarraAcento" aria-hidden="true" />
        <div>
          <h1>Solicitudes docentes</h1>
          <p>Evalúa expedientes de verificación docente, revisa el comprobante adjunto y registra tu decisión.</p>
        </div>
      </div>
    </header>

    <div className="adminMetricasGrid cuatro" aria-label="Resumen de solicitudes por estado">
      <article className={`adminMetricaCard${(resumen?.pendientes ?? 0) > 0 ? ' destacada' : ''}`}>
        <span className="adminMetricaIcono ambar" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9" /><polyline points="12 7 12 12 15 14" /></svg>
        </span>
        <div className="adminMetricaTexto">
          <span>Pendientes</span>
          <strong>{resumen ? resumen.pendientes : '…'}</strong>
        </div>
      </article>
      <article className="adminMetricaCard">
        <span className="adminMetricaIcono cian" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" /></svg>
        </span>
        <div className="adminMetricaTexto">
          <span>Corrección solicitada</span>
          <strong>{resumen ? resumen.correccionSolicitada : '…'}</strong>
        </div>
      </article>
      <article className="adminMetricaCard">
        <span className="adminMetricaIcono verde" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12" /></svg>
        </span>
        <div className="adminMetricaTexto">
          <span>Aprobadas</span>
          <strong>{resumen ? resumen.aprobadas : '…'}</strong>
        </div>
      </article>
      <article className="adminMetricaCard">
        <span className="adminMetricaIcono rojo" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
        </span>
        <div className="adminMetricaTexto">
          <span>Rechazadas</span>
          <strong>{resumen ? resumen.rechazadas : '…'}</strong>
        </div>
      </article>
    </div>

    {aviso && (
      <div className="adminAlerta exito" role="status">
        <span>{aviso}</span>
        <button type="button" className="adminBtn secundario compacto" onClick={() => setAviso('')}>Cerrar</button>
      </div>
    )}
    {error && <div className="adminAlerta error" role="alert"><span>{error}</span></div>}

    <div className="adminPanel">
      <div className="adminFiltros">
        <div className="adminBuscador">
          <span className="adminBuscadorIcono" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="7" />
              <line x1="20" y1="20" x2="16.65" y2="16.65" />
            </svg>
          </span>
          <input
            type="search"
            className="adminInput"
            aria-label="Buscar solicitudes por solicitante, correo o institución"
            placeholder="Buscar solicitante, correo o institución…"
            value={busqueda}
            onChange={e => setBusqueda(e.target.value)}
          />
          {busqueda && (
            <button type="button" className="adminBuscadorLimpiar" aria-label="Limpiar búsqueda" onClick={() => setBusqueda('')}>×</button>
          )}
        </div>

        <select
          className="adminSelect"
          aria-label="Filtrar por estado"
          value={estadoFiltro}
          onChange={e => { setEstadoFiltro(e.target.value); setNumeroPagina(0) }}
        >
          <option value="">Todos los estados</option>
          <option value="PENDIENTE">Pendientes</option>
          <option value="CORRECCION_SOLICITADA">Corrección solicitada</option>
          <option value="APROBADA">Aprobadas</option>
          <option value="RECHAZADA">Rechazadas</option>
        </select>

        <select
          className="adminSelect"
          aria-label="Ordenar solicitudes"
          value={orden}
          onChange={e => { setOrden(e.target.value); setNumeroPagina(0) }}
        >
          <option value="creadoEn,desc">Más recientes primero</option>
          <option value="creadoEn,asc">Más antiguas primero</option>
          <option value="institucion,asc">Institución (A–Z)</option>
          <option value="estado,asc">Estado</option>
        </select>
      </div>

      {cargando && !pagina && <p className="axCargaDiferida" role="status" style={{ margin: 0, color: '#aeb8db', fontSize: 13.5 }}>Cargando solicitudes docentes…</p>}

      {pagina && pagina.items.length === 0 && !cargando && (
        <div className="adminVacio">
          <span className="adminVacioIcono" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><polyline points="16 11 18 13 22 9" /></svg>
          </span>
          <h3>Sin solicitudes que coincidan</h3>
          <p>
            {estadoFiltro || busquedaAplicada
              ? 'Ajusta los filtros o el término de búsqueda para ver otros expedientes.'
              : 'Todavía no existen solicitudes de acceso docente registradas.'}
          </p>
        </div>
      )}

      {pagina && pagina.items.length > 0 && (
        <div className="adminTablaWrap">
          <table className="adminTabla">
            <thead>
              <tr>
                <th>Solicitante</th>
                <th>Institución educativa</th>
                <th>Fecha de envío</th>
                <th>Estado</th>
                <th style={{ textAlign: 'right' }}>Acción</th>
              </tr>
            </thead>
            <tbody>
              {pagina.items.map(s => {
                const badge = ETIQUETA_ESTADO_GENERAL[s.estado] ?? { texto: s.estado, clase: 'neutro' }
                return (
                  <tr key={s.id}>
                    <td>
                      <div className="adminCeldaPrincipal">
                        <strong>{limpiarNombrePersona(s.solicitanteNombre, 'Solicitante')}</strong>
                        <small>{s.solicitanteEmail ?? s.correoInstitucional}</small>
                      </div>
                    </td>
                    <td>
                      <div className="adminCeldaPrincipal">
                        <strong>{limpiarInstitucion(s.institucion)}</strong>
                        <small>{s.correoInstitucional}</small>
                      </div>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatearFechaHora(s.creadoEn)}</td>
                    <td><span className={`adminBadge ${badge.clase}`}>{badge.texto}</span></td>
                    <td>
                      <div className="adminAccionesFila">
                        <button
                          type="button"
                          className={`adminBtn compacto ${s.estado === 'PENDIENTE' ? 'primario' : 'secundario'}`}
                          disabled={cargandoDetalle}
                          onClick={() => void abrirDetalle(s.id)}
                        >
                          {s.estado === 'PENDIENTE' ? 'Revisar' : 'Ver detalle'}
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {pagina && pagina.totalPages > 1 && (
        <nav className="adminPaginacion" aria-label="Paginación de solicitudes">
          <span>{pagina.totalElements} solicitud(es) en total</span>
          <div className="adminPaginacionControles">
            <button type="button" className="adminBtn secundario compacto" disabled={pagina.page === 0} onClick={() => setNumeroPagina(p => p - 1)}>
              Anterior
            </button>
            <span>Página {pagina.page + 1} de {pagina.totalPages}</span>
            <button type="button" className="adminBtn secundario compacto" disabled={pagina.page + 1 >= pagina.totalPages} onClick={() => setNumeroPagina(p => p + 1)}>
              Siguiente
            </button>
          </div>
        </nav>
      )}
    </div>

    {detalle && (
      <AdminModal
        titulo="Revisión de solicitud docente"
        subtitulo={`${limpiarNombrePersona(detalle.solicitanteNombre, 'Solicitante')} · ${ETIQUETA_ESTADO_GENERAL[detalle.estado]?.texto ?? detalle.estado}`}
        tamano="ancho"
        onCerrar={() => setDetalle(null)}
        pie={
          <>
            <button type="button" className="adminBtn secundario" onClick={() => setDetalle(null)}>Cerrar</button>
            {detalle.estado === 'PENDIENTE' && (
              <>
                <button type="button" className="adminBtn alerta" onClick={() => abrirDecision(detalle, 'correccion')}>
                  Solicitar corrección
                </button>
                <button type="button" className="adminBtn peligro" onClick={() => abrirDecision(detalle, 'rechazar')}>
                  Rechazar
                </button>
                <button type="button" className="adminBtn exito" onClick={() => abrirDecision(detalle, 'aprobar')}>
                  Aprobar docente
                </button>
              </>
            )}
          </>
        }
      >
        <dl className="adminDetalleDl">
          <div>
            <dt>Solicitante</dt>
            <dd>{limpiarNombrePersona(detalle.solicitanteNombre, 'Solicitante')}</dd>
          </div>
          <div>
            <dt>Estado actual</dt>
            <dd>
              <span className={`adminBadge ${ETIQUETA_ESTADO_GENERAL[detalle.estado]?.clase ?? 'neutro'}`}>
                {ETIQUETA_ESTADO_GENERAL[detalle.estado]?.texto ?? detalle.estado}
              </span>
            </dd>
          </div>
          <div>
            <dt>Correo de cuenta</dt>
            <dd>{detalle.solicitanteEmail ?? '—'}</dd>
          </div>
          <div>
            <dt>Correo institucional</dt>
            <dd>{detalle.correoInstitucional}</dd>
          </div>
          <div>
            <dt>Institución educativa</dt>
            <dd>{limpiarInstitucion(detalle.institucion)}</dd>
          </div>
          <div>
            <dt>Fecha de envío</dt>
            <dd>{formatearFechaHora(detalle.creadoEn)}</dd>
          </div>
          <div className="ancho">
            <dt>Motivo declarado</dt>
            <dd>{limpiarTextoAuditoria(detalle.motivo) || detalle.motivo}</dd>
          </div>
          {detalle.decididoEn && (
            <>
              <div>
                <dt>Resuelto por</dt>
                <dd>{limpiarNombrePersona(detalle.decididoPorNombre, 'Administrador')}</dd>
              </div>
              <div>
                <dt>Fecha de decisión</dt>
                <dd>{formatearFechaHora(detalle.decididoEn)}</dd>
              </div>
              {detalle.motivoDecision && (
                <div className="ancho">
                  <dt>Observación registrada</dt>
                  <dd>{limpiarTextoAuditoria(detalle.motivoDecision)}</dd>
                </div>
              )}
            </>
          )}
        </dl>

        <div className="adminPanel">
          <div className="adminPanelCabecera">
            <h2>Comprobante adjunto</h2>
            <div className="adminAccionesFila">
              <button type="button" className="adminBtn secundario compacto" onClick={() => void abrirComprobante(detalle.id)}>
                Ver vista previa
              </button>
              <a
                href={`/api/admin/solicitudes-docente/${detalle.id}/documento`}
                className="adminBtn primario compacto"
                style={{ textDecoration: 'none' }}
              >
                Descargar PNG
              </a>
            </div>
          </div>
          <p style={{ margin: 0, fontSize: 12.5, color: '#aeb8db' }}>
            Documento privado en formato PNG accesible únicamente para revisión administrativa.
          </p>
        </div>

        {detalle.historialPrevio && detalle.historialPrevio.length > 0 && (
          <div className="adminPanel">
            <div className="adminPanelCabecera">
              <h2>Historial previo ({detalle.historialPrevio.length})</h2>
            </div>
            <div className="adminTablaWrap">
              <table className="adminTabla">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Institución</th>
                    <th>Estado</th>
                    <th>Observación</th>
                  </tr>
                </thead>
                <tbody>
                  {detalle.historialPrevio.map(h => (
                    <tr key={h.id}>
                      <td>{formatearFechaHora(h.creadoEn)}</td>
                      <td>{limpiarInstitucion(h.institucion)}</td>
                      <td>
                        <span className={`adminBadge ${ETIQUETA_ESTADO_GENERAL[h.estado]?.clase ?? 'neutro'}`}>
                          {ETIQUETA_ESTADO_GENERAL[h.estado]?.texto ?? h.estado}
                        </span>
                      </td>
                      <td>{limpiarTextoAuditoria(h.motivoDecision) || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </AdminModal>
    )}

    {vistaComprobante && (
      <AdminModal
        titulo="Vista previa del comprobante"
        subtitulo="Documento privado adjunto a la solicitud"
        tamano="ancho"
        onCerrar={cerrarComprobante}
        pie={
          <>
            <button type="button" className="adminBtn secundario" onClick={cerrarComprobante}>Cerrar</button>
            <a
              href={`/api/admin/solicitudes-docente/${vistaComprobante.id}/documento`}
              className="adminBtn primario"
              style={{ textDecoration: 'none' }}
            >
              Descargar PNG
            </a>
          </>
        }
      >
        <div className="adminComprobanteBox">
          {vistaComprobante.cargando && <p className="axCargaDiferida" role="status">Cargando comprobante…</p>}
          {vistaComprobante.error && <p role="alert" style={{ color: '#ff9fa9' }}>{vistaComprobante.error}</p>}
          {vistaComprobante.url && (
            <img
              className="adminComprobanteImg"
              src={vistaComprobante.url}
              alt="Comprobante privado enviado por el solicitante"
            />
          )}
        </div>
      </AdminModal>
    )}

    {modalDecision && (
      <AdminModal
        titulo={
          modalDecision.accion === 'aprobar' ? 'Confirmar aprobación docente'
            : modalDecision.accion === 'rechazar' ? 'Confirmar rechazo de solicitud'
              : 'Solicitar corrección'
        }
        subtitulo={`${limpiarNombrePersona(modalDecision.solicitud.solicitanteNombre, 'Solicitante')} · ${limpiarInstitucion(modalDecision.solicitud.institucion)}`}
        tamano="compacto"
        onCerrar={() => !procesando && setModalDecision(null)}
        pie={
          <>
            <button type="button" className="adminBtn secundario" disabled={procesando} onClick={() => setModalDecision(null)}>
              Cancelar
            </button>
            <button
              type="button"
              className={`adminBtn ${modalDecision.accion === 'aprobar' ? 'exito' : modalDecision.accion === 'rechazar' ? 'peligro' : 'alerta'}`}
              disabled={procesando}
              onClick={() => void confirmarDecision()}
            >
              {procesando
                ? 'Guardando…'
                : modalDecision.accion === 'aprobar'
                  ? 'Confirmar aprobación'
                  : modalDecision.accion === 'rechazar'
                    ? 'Confirmar rechazo'
                    : 'Solicitar corrección'}
            </button>
          </>
        }
      >
        {modalDecision.accion === 'aprobar' ? (
          <div className="adminAlerta info">
            <span>
              Se habilitará el rol <strong>DOCENTE</strong> en la misma cuenta de{' '}
              <strong>{limpiarNombrePersona(modalDecision.solicitud.solicitanteNombre, 'este usuario')}</strong>,
              conservando su rol estudiantil e historial.
            </span>
          </div>
        ) : modalDecision.accion === 'rechazar' ? (
          <div className="adminAlerta error">
            <span>El rechazo no concede acceso docente y quedará registrado en el historial.</span>
          </div>
        ) : (
          <div className="adminAlerta info">
            <span>
              La solicitud pasará a <strong>Corrección solicitada</strong> para que el solicitante pueda reenviar sus antecedentes.
            </span>
          </div>
        )}

        <label className="adminCampo">
          <span>
            {modalDecision.accion === 'aprobar'
              ? 'Observación (opcional)'
              : modalDecision.accion === 'rechazar'
                ? 'Motivo del rechazo (obligatorio)'
                : 'Observaciones de corrección (obligatorio)'}
          </span>
          <textarea
            className="adminTextarea"
            value={motivoDecision}
            onChange={e => setMotivoDecision(e.target.value)}
            maxLength={2000}
            placeholder={
              modalDecision.accion === 'aprobar'
                ? 'Ej.: Antecedentes y comprobante verificados.'
                : modalDecision.accion === 'rechazar'
                  ? 'Indica el motivo del rechazo…'
                  : 'Indica qué debe corregir o adjuntar nuevamente…'
            }
          />
          {errorModal && <small role="alert">{errorModal}</small>}
        </label>
      </AdminModal>
    )}
  </section>
}
