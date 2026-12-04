import { useEffect, useState } from 'react'
import { api, type AdminUsuarioDetalle, type AdminUsuarioItem, type Pagina } from '../../lib/api'
import { textoError } from '../../lib/errores'
import { AdminModal } from './AdminModal'
import {
  ETIQUETA_ESTADO_GENERAL,
  formatearFechaCorta,
  limpiarInstitucion,
  limpiarNombrePersona,
  limpiarTextoAuditoria,
} from './formatoAdmin'

const ETIQUETA_ROL: Record<string, string> = {
  ADMIN: 'Administrador',
  DOCENTE: 'Docente',
  ESTUDIANTE: 'Estudiante',
}

function iniciales(nombre: string) {
  const partes = nombre.trim().split(/\s+/).filter(Boolean)
  if (partes.length === 0) return 'U'
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase()
  return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase()
}

export function AdminUsuarios() {
  const [pagina, setPagina] = useState<Pagina<AdminUsuarioItem> | null>(null)
  const [busqueda, setBusqueda] = useState('')
  const [busquedaAplicada, setBusquedaAplicada] = useState('')
  const [rolFiltro, setRolFiltro] = useState('')
  const [estadoFiltro, setEstadoFiltro] = useState('')
  const [orden, setOrden] = useState('creadoEn,desc')
  const [numeroPagina, setNumeroPagina] = useState(0)
  const [claveCargada, setClaveCargada] = useState('')
  const [error, setError] = useState('')
  const [detalle, setDetalle] = useState<AdminUsuarioDetalle | null>(null)
  const [cargandoDetalle, setCargandoDetalle] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => {
      setBusquedaAplicada(busqueda.trim())
      setNumeroPagina(0)
    }, 260)
    return () => clearTimeout(t)
  }, [busqueda])

  const params = new URLSearchParams({ page: String(numeroPagina), size: '12', sort: orden })
  if (busquedaAplicada) params.set('q', busquedaAplicada)
  if (rolFiltro) params.set('rol', rolFiltro)
  if (estadoFiltro) params.set('estado', estadoFiltro)
  const consulta = params.toString()
  const cargando = claveCargada !== consulta

  useEffect(() => {
    let vigente = true
    api<Pagina<AdminUsuarioItem>>(`/api/admin/usuarios?${consulta}`)
      .then(datos => {
        if (!vigente) return
        setPagina(datos)
        setError('')
      })
      .catch(fallo => {
        if (vigente) setError(textoError(fallo, 'No se pudieron consultar los usuarios.'))
      })
      .finally(() => {
        if (vigente) setClaveCargada(consulta)
      })
    return () => { vigente = false }
  }, [consulta])

  async function abrirDetalle(id: string) {
    setCargandoDetalle(true)
    try {
      setDetalle(await api<AdminUsuarioDetalle>(`/api/admin/usuarios/${id}`))
    } catch (fallo) {
      setError(textoError(fallo, 'No se pudieron consultar los usuarios.'))
    } finally {
      setCargandoDetalle(false)
    }
  }

  return <section className="adminSeccion" aria-label="Consulta de usuarios y roles">
    <header className="adminEncabezado">
      <div className="adminEncabezadoTexto">
        <span className="adminBarraAcento" aria-hidden="true" />
        <div>
          <h1>Usuarios y roles</h1>
          <p>Consulta de cuentas registradas, roles vigentes y estado de acceso.</p>
        </div>
      </div>
    </header>

    <div className="adminNotaDiscreta">
      <span>
        Vista en <strong>consulta autorizada</strong>. El acceso docente se habilita exclusivamente aprobando una solicitud
        en Solicitudes docentes.
      </span>
    </div>

    {error && <div className="adminAlerta error" role="alert"><span>{error}</span></div>}

    <div className="adminPanel">
      <div className="adminFiltros cuatroCols">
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
            aria-label="Buscar usuarios por nombre o correo"
            placeholder="Buscar por nombre o correo…"
            value={busqueda}
            onChange={e => setBusqueda(e.target.value)}
          />
          {busqueda && (
            <button type="button" className="adminBuscadorLimpiar" aria-label="Limpiar búsqueda" onClick={() => setBusqueda('')}>×</button>
          )}
        </div>

        <select className="adminSelect" aria-label="Filtrar por rol" value={rolFiltro} onChange={e => { setRolFiltro(e.target.value); setNumeroPagina(0) }}>
          <option value="">Todos los roles</option>
          <option value="ESTUDIANTE">Estudiante</option>
          <option value="DOCENTE">Docente</option>
          <option value="ADMIN">Administrador</option>
        </select>

        <select className="adminSelect" aria-label="Filtrar por estado" value={estadoFiltro} onChange={e => { setEstadoFiltro(e.target.value); setNumeroPagina(0) }}>
          <option value="">Todos los estados</option>
          <option value="ACTIVO">Activo</option>
          <option value="BLOQUEADO">Bloqueado</option>
          <option value="ELIMINADO">Eliminado</option>
        </select>

        <select className="adminSelect" aria-label="Ordenar usuarios" value={orden} onChange={e => { setOrden(e.target.value); setNumeroPagina(0) }}>
          <option value="creadoEn,desc">Registro más reciente</option>
          <option value="creadoEn,asc">Registro más antiguo</option>
          <option value="nombre,asc">Nombre (A–Z)</option>
          <option value="emailNormalizado,asc">Correo (A–Z)</option>
        </select>
      </div>

      {cargando && !pagina && <p className="axCargaDiferida" role="status" style={{ margin: 0, color: '#aeb8db', fontSize: 13.5 }}>Cargando usuarios…</p>}

      {pagina && pagina.items.length === 0 && !cargando && (
        <div className="adminVacio">
          <span className="adminVacioIcono" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /></svg>
          </span>
          <h3>No se encontraron usuarios</h3>
          <p>Ajusta los filtros o el texto de búsqueda para ver otras cuentas.</p>
        </div>
      )}

      {pagina && pagina.items.length > 0 && (
        <div className="adminTablaWrap">
          <table className="adminTabla">
            <thead>
              <tr>
                <th>Usuario</th>
                <th>Correo</th>
                <th>Roles vigentes</th>
                <th>Estado</th>
                <th>Fecha de registro</th>
                <th style={{ textAlign: 'right' }}>Acción</th>
              </tr>
            </thead>
            <tbody>
              {pagina.items.map(u => {
                const nombreVisible = limpiarNombrePersona(u.nombre, 'Usuario registrado')
                const estadoInfo = ETIQUETA_ESTADO_GENERAL[u.estado] ?? { texto: u.estado, clase: 'neutro' }
                return (
                  <tr key={u.id}>
                    <td>
                      <div className="adminFilaUsuario">
                        <span className="adminAvatar" aria-hidden="true">{iniciales(nombreVisible)}</span>
                        <strong>{nombreVisible}</strong>
                      </div>
                    </td>
                    <td style={{ color: '#c4cce8' }}>{u.email}</td>
                    <td>
                      <div className="adminBadgesLista">
                        {u.roles.map(r => (
                          <span key={r} className={`adminBadge ${r === 'ADMIN' ? 'violeta' : r === 'DOCENTE' ? 'disponible' : 'neutro'}`}>
                            {ETIQUETA_ROL[r] ?? r}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td>
                      <span className={`adminBadge ${estadoInfo.clase}`}>{estadoInfo.texto}</span>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatearFechaCorta(u.creadoEn)}</td>
                    <td>
                      <div className="adminAccionesFila">
                        <button type="button" className="adminBtn secundario compacto" disabled={cargandoDetalle} onClick={() => void abrirDetalle(u.id)}>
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
        <nav className="adminPaginacion" aria-label="Paginación de usuarios">
          <span>{pagina.totalElements} usuario(s) registrado(s)</span>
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
        titulo="Detalle de cuenta"
        subtitulo="Información básica de identidad y roles vigentes"
        onCerrar={() => setDetalle(null)}
        pie={<button type="button" className="adminBtn secundario" onClick={() => setDetalle(null)}>Cerrar</button>}
      >
        <dl className="adminDetalleDl">
          <div>
            <dt>Nombre</dt>
            <dd>{limpiarNombrePersona(detalle.nombre, 'Usuario registrado')}</dd>
          </div>
          <div>
            <dt>Correo</dt>
            <dd>{detalle.email}</dd>
          </div>
          <div>
            <dt>Estado</dt>
            <dd>
              <span className={`adminBadge ${(ETIQUETA_ESTADO_GENERAL[detalle.estado] ?? { clase: 'neutro' }).clase}`}>
                {(ETIQUETA_ESTADO_GENERAL[detalle.estado] ?? { texto: detalle.estado }).texto}
              </span>
            </dd>
          </div>
          <div>
            <dt>Fecha de registro</dt>
            <dd>{formatearFechaCorta(detalle.creadoEn)}</dd>
          </div>
          <div className="ancho">
            <dt>Roles vigentes</dt>
            <dd>
              <div className="adminBadgesLista">
                {detalle.roles.map(r => (
                  <span key={r} className={`adminBadge ${r === 'ADMIN' ? 'violeta' : r === 'DOCENTE' ? 'disponible' : 'neutro'}`}>
                    {ETIQUETA_ROL[r] ?? r}
                  </span>
                ))}
              </div>
            </dd>
          </div>
          {detalle.institucionDocente && (
            <>
              <div>
                <dt>Institución docente</dt>
                <dd>{limpiarInstitucion(detalle.institucionDocente)}</dd>
              </div>
              <div>
                <dt>Docencia aprobada el</dt>
                <dd>{formatearFechaCorta(detalle.docenteAprobadoEn)}</dd>
              </div>
            </>
          )}
        </dl>

        {detalle.solicitudesDocente.length > 0 && (
          <div className="adminPanel">
            <div className="adminPanelCabecera">
              <h2>Solicitudes docentes ({detalle.solicitudesDocente.length})</h2>
            </div>
            <div className="adminTablaWrap">
              <table className="adminTabla">
                <thead>
                  <tr>
                    <th>Institución</th>
                    <th>Estado</th>
                    <th>Enviada</th>
                    <th>Observación</th>
                  </tr>
                </thead>
                <tbody>
                  {detalle.solicitudesDocente.map(s => {
                    const st = ETIQUETA_ESTADO_GENERAL[s.estado] ?? { texto: s.estado, clase: 'neutro' }
                    return (
                      <tr key={s.id}>
                        <td>{limpiarInstitucion(s.institucion)}</td>
                        <td><span className={`adminBadge ${st.clase}`}>{st.texto}</span></td>
                        <td>{formatearFechaCorta(s.creadoEn)}</td>
                        <td>{limpiarTextoAuditoria(s.motivoDecision) || '—'}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </AdminModal>
    )}
  </section>
}
