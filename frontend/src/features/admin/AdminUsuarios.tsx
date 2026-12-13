import { Fragment, useEffect, useState } from 'react'
import { api, type AdminUsuarioDetalle, type AdminUsuarioItem, type Pagina } from '../../lib/api'
import { textoError } from '../../lib/errores'
import { formatearFechaNumerica } from '../../lib/formato'
import { CargaDiferida } from '../../components/CargaDiferida'
import { AdminEncabezado } from './AdminEncabezado'
import { limpiarInstitucion, limpiarNombrePersona } from './formatoAdmin'
import './admin-usuarios.css'

const TAMANO_PAGINA = 5

const ETIQUETA_ROL: Record<string, { texto: string; clase: string }> = {
  ADMIN: { texto: 'Administrador', clase: 'admin' },
  DOCENTE: { texto: 'Docente', clase: 'docente' },
  ESTUDIANTE: { texto: 'Estudiante', clase: 'estudiante' },
}

const ETIQUETA_ESTADO_USUARIO: Record<string, { texto: string; clase: string }> = {
  ACTIVO: { texto: 'Activo', clase: 'activo' },
  BLOQUEADO: { texto: 'Bloqueado', clase: 'bloqueado' },
  ELIMINADO: { texto: 'Eliminado', clase: 'eliminado' },
}

const ETIQUETA_ESTADO_SOLICITUD: Record<string, { texto: string; clase: string }> = {
  PENDIENTE: { texto: 'Pendiente', clase: 'pendiente' },
  CORRECCION_SOLICITADA: { texto: 'En corrección', clase: 'correccion' },
  APROBADA: { texto: 'Aprobada', clase: 'aprobada' },
  RECHAZADA: { texto: 'Rechazada', clase: 'rechazada' },
}

function tieneAntecedentesComplementarios(usuario: AdminUsuarioItem): boolean {
  return Boolean(usuario.tieneSolicitudDocente)
}

function SelectChevron() {
  return (
    <span className="admUsrSelectChevron" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="6 9 12 15 18 9" />
      </svg>
    </span>
  )
}

export function AdminUsuarios({ ir }: { ir?: (destino: string) => void } = {}) {
  const [pagina, setPagina] = useState<Pagina<AdminUsuarioItem> | null>(null)
  const [busqueda, setBusqueda] = useState('')
  const [busquedaAplicada, setBusquedaAplicada] = useState('')
  const [rolFiltro, setRolFiltro] = useState('')
  const [estadoFiltro, setEstadoFiltro] = useState('')
  const [orden, setOrden] = useState('creadoEn,desc')
  const [numeroPagina, setNumeroPagina] = useState(0)
  const [recarga, setRecarga] = useState(0)
  const [claveCargada, setClaveCargada] = useState('')
  const [error, setError] = useState('')

  const [expandidoId, setExpandidoId] = useState<string | null>(null)
  const [detallesPorId, setDetallesPorId] = useState<Record<string, AdminUsuarioDetalle>>({})
  const [cargandoDetalleId, setCargandoDetalleId] = useState<string | null>(null)
  const [errorDetalle, setErrorDetalle] = useState('')

  useEffect(() => {
    const limpio = busqueda.trim()
    if (limpio === busquedaAplicada) return
    const timer = setTimeout(() => {
      setBusquedaAplicada(limpio)
      setNumeroPagina(0)
    }, 240)
    return () => clearTimeout(timer)
  }, [busqueda, busquedaAplicada])

  const params = new URLSearchParams({
    page: String(numeroPagina),
    size: String(TAMANO_PAGINA),
    sort: orden,
  })
  if (busquedaAplicada) params.set('q', busquedaAplicada)
  if (rolFiltro) params.set('rol', rolFiltro)
  if (estadoFiltro) params.set('estado', estadoFiltro)
  const consulta = params.toString()
  const claveConsulta = `${consulta}|${recarga}`
  const cargando = claveCargada !== claveConsulta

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
        if (vigente) setClaveCargada(claveConsulta)
      })
    return () => { vigente = false }
  }, [consulta, claveConsulta])

  async function alternarDetalle(usuarioId: string) {
    if (expandidoId === usuarioId) {
      setExpandidoId(null)
      setErrorDetalle('')
      return
    }
    setExpandidoId(usuarioId)
    setErrorDetalle('')
    if (detallesPorId[usuarioId]) return

    setCargandoDetalleId(usuarioId)
    try {
      const detalle = await api<AdminUsuarioDetalle>(`/api/admin/usuarios/${usuarioId}`)
      setDetallesPorId(actual => ({ ...actual, [usuarioId]: detalle }))
    } catch (fallo) {
      setErrorDetalle(textoError(fallo, 'No se pudieron consultar los antecedentes de la cuenta.'))
    } finally {
      setCargandoDetalleId(actual => (actual === usuarioId ? null : actual))
    }
  }

  function renderPanelContextual(usuario: AdminUsuarioItem) {
    const detalle = detallesPorId[usuario.id]
    const cargandoItem = cargandoDetalleId === usuario.id
    const tieneInstitucion = Boolean(detalle?.institucionDocente)
    const solicitudes = detalle?.solicitudesDocente ?? []
    const hayContenido = tieneInstitucion || solicitudes.length > 0

    return (
      <div className="admUsrContextoPanel">
        {cargandoItem && (
          <p className="admUsrDetalleEstado" role="status">
            <CargaDiferida>Consultando antecedentes…</CargaDiferida>
          </p>
        )}
        {!cargandoItem && errorDetalle && (
          <p className="admUsrDetalleError" role="alert">{errorDetalle}</p>
        )}
        {!cargandoItem && !errorDetalle && detalle && !hayContenido && (
          <p className="admUsrDetalleEstado">Sin antecedentes administrativos adicionales registrados.</p>
        )}
        {!cargandoItem && !errorDetalle && detalle && hayContenido && (
          <ul className="admUsrContextoLista">
            {detalle.institucionDocente && (
              <li className="admUsrContextoFila">
                <div className="admUsrContextoIzq">
                  <span className="admUsrContextoIcono" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3 21h18" />
                      <path d="M5 21V7l7-4 7 4v14" />
                      <path d="M9 21v-6h6v6" />
                    </svg>
                  </span>
                  <span className="admUsrContextoEtiqueta">Institución educativa</span>
                  <span className="admUsrContextoValor">{limpiarInstitucion(detalle.institucionDocente)}</span>
                </div>
                {detalle.docenteAprobadoEn && (
                  <span className="admUsrContextoMeta">
                    Docencia aprobada el {formatearFechaNumerica(detalle.docenteAprobadoEn, '—')}
                  </span>
                )}
              </li>
            )}

            {solicitudes.map(s => {
              const estadoSol = ETIQUETA_ESTADO_SOLICITUD[s.estado] ?? { texto: s.estado, clase: 'estudiante' }
              return (
                <li key={s.id} className="admUsrContextoFila">
                  <div className="admUsrContextoIzq">
                    <span className="admUsrContextoIcono" aria-hidden="true">
                      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                        <circle cx="9" cy="7" r="4" />
                        <polyline points="16 11 18 13 22 9" />
                      </svg>
                    </span>
                    <span className="admUsrContextoEtiqueta">Solicitud docente</span>
                    <span className="admUsrContextoValor">{limpiarInstitucion(s.institucion)}</span>
                    <span className={`admUsrBadge ${estadoSol.clase}`}>{estadoSol.texto}</span>
                  </div>
                  <div className="admUsrContextoDer">
                    <span className="admUsrContextoMeta">{formatearFechaNumerica(s.creadoEn, '—')}</span>
                    {ir && (
                      <button
                        type="button"
                        className="admUsrVerSolicitudBtn"
                        onClick={() => ir(`/admin/solicitudes/${s.id}`)}
                      >
                        Ver solicitud →
                      </button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    )
  }

  return <section className="admUsrPagina" aria-label="Usuarios">
    <AdminEncabezado titulo="Usuarios" />

    <div className="admUsrFiltros">
      <div className="admUsrBuscador">
        <span className="admUsrBuscadorIcono" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="7" />
            <line x1="20" y1="20" x2="16.65" y2="16.65" />
          </svg>
        </span>
        <input
          type="search"
          className="admUsrBuscadorInput"
          aria-label="Buscar usuarios por nombre o correo"
          placeholder="Buscar por nombre o correo..."
          value={busqueda}
          onChange={e => setBusqueda(e.target.value)}
        />
        {busqueda && (
          <button
            type="button"
            className="admUsrBuscadorLimpiar"
            aria-label="Limpiar búsqueda"
            onClick={() => {
              setBusqueda('')
              setBusquedaAplicada('')
              setNumeroPagina(0)
            }}
          >
            ×
          </button>
        )}
      </div>

      <div className="admUsrSelectWrap">
        <select
          className="admUsrSelect"
          aria-label="Filtrar por rol"
          value={rolFiltro}
          onChange={e => {
            setRolFiltro(e.target.value)
            setNumeroPagina(0)
            setExpandidoId(null)
          }}
        >
          <option value="">Todos los roles</option>
          <option value="ESTUDIANTE">Estudiante</option>
          <option value="DOCENTE">Docente</option>
          <option value="ADMIN">Administrador</option>
        </select>
        <SelectChevron />
      </div>

      <div className="admUsrSelectWrap">
        <select
          className="admUsrSelect"
          aria-label="Filtrar por estado"
          value={estadoFiltro}
          onChange={e => {
            setEstadoFiltro(e.target.value)
            setNumeroPagina(0)
            setExpandidoId(null)
          }}
        >
          <option value="">Todos los estados</option>
          <option value="ACTIVO">Activo</option>
          <option value="BLOQUEADO">Bloqueado</option>
          <option value="ELIMINADO">Eliminado</option>
        </select>
        <SelectChevron />
      </div>

      <div className="admUsrSelectWrap">
        <select
          className="admUsrSelect"
          aria-label="Ordenar usuarios"
          value={orden}
          onChange={e => {
            setOrden(e.target.value)
            setNumeroPagina(0)
            setExpandidoId(null)
          }}
        >
          <option value="creadoEn,desc">Más recientes</option>
          <option value="creadoEn,asc">Más antiguos</option>
          <option value="nombre,asc">Nombre (A–Z)</option>
          <option value="emailNormalizado,asc">Correo (A–Z)</option>
        </select>
        <SelectChevron />
      </div>
    </div>

    {error && (
      <div className="adminAlerta error" role="alert">
        <span>{error}</span>
        <button
          type="button"
          className="adminBtn secundario compacto"
          onClick={() => {
            setError('')
            setRecarga(actual => actual + 1)
          }}
        >
          Reintentar
        </button>
      </div>
    )}

    <div className="admUsrSuperficie">
      {cargando && !pagina && (
        <div className="admUsrVacio" role="status">
          <p><CargaDiferida>Cargando usuarios…</CargaDiferida></p>
        </div>
      )}

      {!error && pagina && pagina.items.length === 0 && !cargando && (
        <div className="admUsrVacio">
          <strong>No se encontraron usuarios</strong>
          <p>Ajusta los filtros o el texto de búsqueda para ver otras cuentas.</p>
        </div>
      )}

      {pagina && pagina.items.length > 0 && (
        <>
          <div className="admUsrTablaWrap">
            <table className="admUsrTabla">
              <colgroup>
                <col className="colUsuario" />
                <col className="colRoles" />
                <col className="colEstado" />
                <col className="colFecha" />
                <col className="colAccion" />
              </colgroup>
              <thead>
                <tr>
                  <th scope="col">Usuario</th>
                  <th scope="col">Roles vigentes</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Registro</th>
                  <th scope="col" className="colDer" aria-label="Antecedentes" />
                </tr>
              </thead>
              <tbody>
                {pagina.items.map(u => {
                  const nombreVisible = limpiarNombrePersona(u.nombre, 'Usuario registrado')
                  const estadoInfo = ETIQUETA_ESTADO_USUARIO[u.estado] ?? { texto: u.estado, clase: 'estudiante' }
                  const expandible = tieneAntecedentesComplementarios(u)
                  const expandido = expandible && expandidoId === u.id
                  return (
                    <Fragment key={u.id}>
                      <tr className={expandido ? 'admUsrFilaExpandida' : undefined}>
                        <td>
                          <div className="admUsrCeldaPersona">
                            <strong>{nombreVisible}</strong>
                            <span>{u.email}</span>
                          </div>
                        </td>
                        <td>
                          <div className="admUsrRoles">
                            {u.roles.map(r => {
                              const info = ETIQUETA_ROL[r] ?? { texto: r, clase: 'estudiante' }
                              return (
                                <span key={r} className={`admUsrBadge ${info.clase}`}>
                                  {info.texto}
                                </span>
                              )
                            })}
                          </div>
                        </td>
                        <td>
                          <span className={`admUsrBadge ${estadoInfo.clase}`}>{estadoInfo.texto}</span>
                        </td>
                        <td className="admUsrFecha">{formatearFechaNumerica(u.creadoEn, '—')}</td>
                        <td className="colDer">
                          {expandible && (
                            <button
                              type="button"
                              className="admUsrChevronBtn"
                              aria-expanded={expandido}
                              aria-label={expandido ? `Ocultar antecedentes de ${nombreVisible}` : `Ver antecedentes de ${nombreVisible}`}
                              onClick={() => void alternarDetalle(u.id)}
                            >
                              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <polyline points="6 9 12 15 18 9" />
                              </svg>
                            </button>
                          )}
                        </td>
                      </tr>
                      {expandido && (
                        <tr className="admUsrFilaDetalle">
                          <td colSpan={5}>{renderPanelContextual(u)}</td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>

          <div className="admUsrCardsMovil">
            {pagina.items.map(u => {
              const nombreVisible = limpiarNombrePersona(u.nombre, 'Usuario registrado')
              const estadoInfo = ETIQUETA_ESTADO_USUARIO[u.estado] ?? { texto: u.estado, clase: 'estudiante' }
              const expandible = tieneAntecedentesComplementarios(u)
              const expandido = expandible && expandidoId === u.id
              return (
                <article key={u.id} className="admUsrCardMovil">
                  <div className="admUsrCardCabecera">
                    <div className="admUsrCeldaPersona">
                      <strong>{nombreVisible}</strong>
                      <span>{u.email}</span>
                    </div>
                    <span className={`admUsrBadge ${estadoInfo.clase}`}>{estadoInfo.texto}</span>
                  </div>
                  <div className="admUsrRoles">
                    {u.roles.map(r => {
                      const info = ETIQUETA_ROL[r] ?? { texto: r, clase: 'estudiante' }
                      return (
                        <span key={r} className={`admUsrBadge ${info.clase}`}>
                          {info.texto}
                        </span>
                      )
                    })}
                  </div>
                  <div className="admUsrCardPie">
                    <span className="admUsrFecha">{formatearFechaNumerica(u.creadoEn, '—')}</span>
                    {expandible && (
                      <button
                        type="button"
                        className="admUsrChevronBtn"
                        aria-expanded={expandido}
                        aria-label={expandido ? `Ocultar antecedentes de ${nombreVisible}` : `Ver antecedentes de ${nombreVisible}`}
                        onClick={() => void alternarDetalle(u.id)}
                      >
                        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <polyline points="6 9 12 15 18 9" />
                        </svg>
                      </button>
                    )}
                  </div>
                  {expandido && renderPanelContextual(u)}
                </article>
              )
            })}
          </div>
        </>
      )}

      {pagina && pagina.totalPages > 1 && (
        <nav className="admUsrPaginacion" aria-label="Paginación de usuarios">
          <button
            type="button"
            className="admUsrPagBtn"
            disabled={pagina.page === 0}
            onClick={() => {
              setNumeroPagina(p => Math.max(0, p - 1))
              setExpandidoId(null)
            }}
          >
            ← Anterior
          </button>
          <span className="admUsrPagActual">Página {pagina.page + 1}</span>
          <button
            type="button"
            className="admUsrPagBtn"
            disabled={pagina.page + 1 >= pagina.totalPages}
            onClick={() => {
              setNumeroPagina(p => p + 1)
              setExpandidoId(null)
            }}
          >
            Siguiente →
          </button>
        </nav>
      )}
    </div>
  </section>
}
