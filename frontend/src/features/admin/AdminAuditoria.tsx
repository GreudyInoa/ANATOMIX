import { useEffect, useState } from 'react'
import { api, type AdminAuditoriaItem, type Pagina } from '../../lib/api'
import { textoError } from '../../lib/errores'
import { AdminModal } from './AdminModal'
import {
  ETIQUETA_ACCION,
  ETIQUETA_ESTADO_GENERAL,
  ETIQUETA_RECURSO,
  formatearFechaHora,
  limpiarNombrePersona,
  limpiarTextoAuditoria,
} from './formatoAdmin'

const ACCIONES_FILTRO = [
  'SOLICITUD_APROBADA',
  'SOLICITUD_RECHAZADA',
  'SOLICITUD_CORRECCION',
  'ACTIVIDAD_CREADA',
  'ACTIVIDAD_EDITADA',
  'ACTIVIDAD_PUBLICADA',
  'ACTIVIDAD_BORRADOR',
  'ACTIVIDAD_ARCHIVADA',
  'ACTIVIDAD_RESTAURADA',
  'ACTIVIDAD_ELIMINADA',
  'ACTIVIDAD_RECUPERADA',
  'VIDEO_CREADO',
  'VIDEO_EDITADO',
  'VIDEO_PUBLICADO',
  'VIDEO_BORRADOR',
  'VIDEO_ARCHIVADO',
  'VIDEO_RESTAURADO',
  'VIDEO_ELIMINADO',
  'VIDEO_RECUPERADO',
  'RECUPERACION_ADMIN',
  'ENVIADO_PAPELERA',
  'RESTAURADO',
]

export function AdminAuditoria() {
  const [pagina, setPagina] = useState<Pagina<AdminAuditoriaItem> | null>(null)
  const [busqueda, setBusqueda] = useState('')
  const [busquedaAplicada, setBusquedaAplicada] = useState('')
  const [accionFiltro, setAccionFiltro] = useState('')
  const [tipoFiltro, setTipoFiltro] = useState('')
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [numeroPagina, setNumeroPagina] = useState(0)
  const [claveCargada, setClaveCargada] = useState('')
  const [error, setError] = useState('')
  const [detalle, setDetalle] = useState<AdminAuditoriaItem | null>(null)

  const hayFiltros = Boolean(busqueda || accionFiltro || tipoFiltro || desde || hasta)

  useEffect(() => {
    const t = setTimeout(() => {
      setBusquedaAplicada(busqueda.trim())
      setNumeroPagina(0)
    }, 260)
    return () => clearTimeout(t)
  }, [busqueda])

  const params = new URLSearchParams({ page: String(numeroPagina), size: '15' })
  if (busquedaAplicada) params.set('q', busquedaAplicada)
  if (accionFiltro) params.set('accion', accionFiltro)
  if (tipoFiltro) params.set('recursoTipo', tipoFiltro)
  if (desde) params.set('desde', new Date(`${desde}T00:00:00`).toISOString())
  if (hasta) params.set('hasta', new Date(`${hasta}T23:59:59`).toISOString())
  const consulta = params.toString()
  const cargando = claveCargada !== consulta

  useEffect(() => {
    let vigente = true
    api<Pagina<AdminAuditoriaItem>>(`/api/admin/auditoria?${consulta}`)
      .then(datos => {
        if (!vigente) return
        setPagina(datos)
        setError('')
      })
      .catch(fallo => {
        if (vigente) setError(textoError(fallo, 'No se pudo consultar la auditoría.'))
      })
      .finally(() => {
        if (vigente) setClaveCargada(consulta)
      })
    return () => { vigente = false }
  }, [consulta])

  function limpiarFiltros() {
    setBusqueda('')
    setBusquedaAplicada('')
    setAccionFiltro('')
    setTipoFiltro('')
    setDesde('')
    setHasta('')
    setNumeroPagina(0)
  }

  return <section className="adminSeccion" aria-label="Auditoría administrativa">
    <header className="adminEncabezado">
      <div className="adminEncabezadoTexto">
        <span className="adminBarraAcento" aria-hidden="true" />
        <div>
          <h1>Auditoría</h1>
          <p>Historial inmutable de operaciones y decisiones administrativas en solo lectura.</p>
        </div>
      </div>
    </header>

    {error && <div className="adminAlerta error" role="alert"><span>{error}</span></div>}

    <div className="adminPanel">
      <div className="adminFiltrosAuditoria">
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
            aria-label="Buscar en auditoría"
            placeholder="Buscar actor, recurso u observación…"
            value={busqueda}
            onChange={e => setBusqueda(e.target.value)}
          />
          {busqueda && (
            <button type="button" className="adminBuscadorLimpiar" aria-label="Limpiar búsqueda" onClick={() => setBusqueda('')}>×</button>
          )}
        </div>

        <select className="adminSelect" aria-label="Filtrar por tipo de recurso" value={tipoFiltro} onChange={e => { setTipoFiltro(e.target.value); setNumeroPagina(0) }}>
          <option value="">Todos los recursos</option>
          <option value="SOLICITUD_DOCENTE">Solicitudes docentes</option>
          <option value="ACTIVIDAD_GENERAL">Actividades educativas</option>
          <option value="VIDEO_GENERAL">Videos educativos</option>
          <option value="CUENTA_ADMIN">Cuenta administrativa</option>
          <option value="PAPELERA_CURSO">Papelera de cursos</option>
        </select>

        <select className="adminSelect" aria-label="Filtrar por acción" value={accionFiltro} onChange={e => { setAccionFiltro(e.target.value); setNumeroPagina(0) }}>
          <option value="">Todas las acciones</option>
          {ACCIONES_FILTRO.map(a => <option key={a} value={a}>{ETIQUETA_ACCION[a] ?? a}</option>)}
        </select>

        <label className="adminFechaCampo">
          <span className="adminFechaEtiqueta">Desde</span>
          <input
            type="date"
            className="adminFechaInput"
            aria-label="Fecha desde"
            value={desde}
            onChange={e => { setDesde(e.target.value); setNumeroPagina(0) }}
          />
        </label>

        <label className="adminFechaCampo">
          <span className="adminFechaEtiqueta">Hasta</span>
          <input
            type="date"
            className="adminFechaInput"
            aria-label="Fecha hasta"
            value={hasta}
            onChange={e => { setHasta(e.target.value); setNumeroPagina(0) }}
          />
        </label>

        {hayFiltros && (
          <button type="button" className="adminBtn secundario" onClick={limpiarFiltros}>
            Limpiar
          </button>
        )}
      </div>

      {cargando && !pagina && <p className="axCargaDiferida" role="status" style={{ margin: 0, color: '#aeb8db', fontSize: 13.5 }}>Cargando registros de auditoría…</p>}

      {pagina && pagina.items.length === 0 && !cargando && (
        <div className="adminVacio">
          <span className="adminVacioIcono" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="8" y1="13" x2="16" y2="13" /></svg>
          </span>
          <h3>Sin registros de auditoría</h3>
          <p>
            {hayFiltros
              ? 'No existen eventos que coincidan con los filtros aplicados.'
              : 'Los eventos y cambios operativos aparecerán registrados aquí.'}
          </p>
        </div>
      )}

      {pagina && pagina.items.length > 0 && (
        <div className="adminTablaWrap">
          <table className="adminTabla">
            <thead>
              <tr>
                <th>Fecha y hora</th>
                <th>Actor</th>
                <th>Acción</th>
                <th>Recurso</th>
                <th>Estado</th>
                <th style={{ textAlign: 'right' }}>Detalle</th>
              </tr>
            </thead>
            <tbody>
              {pagina.items.map(ev => {
                const actor = ev.actorNombre
                  ? limpiarNombrePersona(ev.actorNombre, 'Administrador')
                  : (ev.actorSistema ?? 'Sistema')
                const estadoInfo = ev.estadoNuevo ? ETIQUETA_ESTADO_GENERAL[ev.estadoNuevo] : null
                const recursoTexto = limpiarTextoAuditoria(ev.recursoNombre) || ETIQUETA_RECURSO[ev.recursoTipo] || ev.recursoTipo
                return (
                  <tr key={`${ev.origenRegistro}-${ev.id}`}>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatearFechaHora(ev.ocurridoEn)}</td>
                    <td>{actor}</td>
                    <td><span className="adminBadge violeta">{ETIQUETA_ACCION[ev.accion] ?? ev.accion}</span></td>
                    <td>
                      <div className="adminCeldaPrincipal">
                        <strong>{recursoTexto}</strong>
                        <small>{ETIQUETA_RECURSO[ev.recursoTipo] ?? ev.recursoTipo}</small>
                      </div>
                    </td>
                    <td>
                      {estadoInfo
                        ? <span className={`adminBadge ${estadoInfo.clase}`}>{estadoInfo.texto}</span>
                        : ev.estadoNuevo
                          ? <span className="adminBadge neutro">{ev.estadoNuevo}</span>
                          : '—'}
                    </td>
                    <td>
                      <div className="adminAccionesFila">
                        <button type="button" className="adminBtn secundario compacto" onClick={() => setDetalle(ev)}>
                          Ver detalle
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
        <nav className="adminPaginacion" aria-label="Paginación de auditoría">
          <span>{pagina.totalElements} evento(s) registrado(s)</span>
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
        titulo="Detalle del registro de auditoría"
        subtitulo="Consulta de solo lectura"
        onCerrar={() => setDetalle(null)}
        pie={<button type="button" className="adminBtn secundario" onClick={() => setDetalle(null)}>Cerrar</button>}
      >
        <dl className="adminDetalleDl">
          <div className="ancho">
            <dt>Identificador del evento</dt>
            <dd><code>{detalle.id}</code></dd>
          </div>
          <div>
            <dt>Fecha y hora</dt>
            <dd>{formatearFechaHora(detalle.ocurridoEn)}</dd>
          </div>
          <div>
            <dt>Actor</dt>
            <dd>
              {detalle.actorNombre
                ? limpiarNombrePersona(detalle.actorNombre, 'Administrador')
                : (detalle.actorSistema ?? 'Sistema')}
            </dd>
          </div>
          <div>
            <dt>Acción</dt>
            <dd><span className="adminBadge violeta">{ETIQUETA_ACCION[detalle.accion] ?? detalle.accion}</span></dd>
          </div>
          <div>
            <dt>Tipo de recurso</dt>
            <dd>{ETIQUETA_RECURSO[detalle.recursoTipo] ?? detalle.recursoTipo}</dd>
          </div>
          <div className="ancho">
            <dt>Recurso afectado</dt>
            <dd>{limpiarTextoAuditoria(detalle.recursoNombre) || detalle.recursoId || '—'}</dd>
          </div>
          <div>
            <dt>Estado anterior</dt>
            <dd>{detalle.estadoAnterior ? (ETIQUETA_ESTADO_GENERAL[detalle.estadoAnterior]?.texto ?? detalle.estadoAnterior) : '—'}</dd>
          </div>
          <div>
            <dt>Estado nuevo</dt>
            <dd>{detalle.estadoNuevo ? (ETIQUETA_ESTADO_GENERAL[detalle.estadoNuevo]?.texto ?? detalle.estadoNuevo) : '—'}</dd>
          </div>
          <div className="ancho">
            <dt>Observación</dt>
            <dd>{limpiarTextoAuditoria(detalle.observacion) || 'Sin observaciones adicionales.'}</dd>
          </div>
        </dl>
      </AdminModal>
    )}
  </section>
}
