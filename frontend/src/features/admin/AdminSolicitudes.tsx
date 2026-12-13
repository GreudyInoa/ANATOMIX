import { useEffect, useState } from 'react'
import {
  api,
  type AdminResumenSolicitudes,
  type AdminSolicitud,
  type Pagina,
} from '../../lib/api'
import { textoError } from '../../lib/errores'
import { formatearFechaNumerica } from '../../lib/formato'
import { CargaDiferida } from '../../components/CargaDiferida'
import { AdminEncabezado } from './AdminEncabezado'
import { limpiarInstitucion, limpiarNombrePersona } from './formatoAdmin'
import './admin-solicitudes.css'

const CLAVE_FILTROS = 'anatomix-admin-solicitudes-filtros'

type FiltroEstado = '' | 'PENDIENTE' | 'CORRECCION_SOLICITADA' | 'APROBADA' | 'RECHAZADA'

type FiltrosPersistidos = {
  estado: FiltroEstado
  busqueda: string
  orden: string
  pagina: number
}

const FILTROS_INICIALES: FiltrosPersistidos = {
  estado: 'PENDIENTE',
  busqueda: '',
  orden: 'creadoEn,desc',
  pagina: 0,
}

const ESTADOS_VALIDOS = new Set<string>(['', 'PENDIENTE', 'CORRECCION_SOLICITADA', 'APROBADA', 'RECHAZADA'])
const ORDENES_VALIDOS = new Set<string>(['creadoEn,desc', 'creadoEn,asc', 'institucion,asc', 'estado,asc'])

function leerFiltros(): FiltrosPersistidos {
  const estadoUrl = new URLSearchParams(window.location.search).get('estado')
  if (estadoUrl && ESTADOS_VALIDOS.has(estadoUrl)) {
    return { ...FILTROS_INICIALES, estado: estadoUrl as FiltroEstado }
  }
  try {
    const bruto = sessionStorage.getItem(CLAVE_FILTROS)
    if (!bruto) return FILTROS_INICIALES
    const datos = JSON.parse(bruto) as Partial<FiltrosPersistidos>
    return {
      estado: typeof datos.estado === 'string' && ESTADOS_VALIDOS.has(datos.estado) ? (datos.estado as FiltroEstado) : 'PENDIENTE',
      busqueda: typeof datos.busqueda === 'string' ? datos.busqueda : '',
      orden: typeof datos.orden === 'string' && ORDENES_VALIDOS.has(datos.orden) ? datos.orden : 'creadoEn,desc',
      pagina: typeof datos.pagina === 'number' && Number.isInteger(datos.pagina) && datos.pagina >= 0 ? datos.pagina : 0,
    }
  } catch {
    return FILTROS_INICIALES
  }
}

function guardarFiltros(filtros: FiltrosPersistidos) {
  try {
    sessionStorage.setItem(CLAVE_FILTROS, JSON.stringify(filtros))
  } catch {
    // sessionStorage puede no estar disponible en entornos restringidos
  }
}

export function etiquetaEstadoSolicitud(estado: AdminSolicitud['estado']): { texto: string; clase: string } {
  if (estado === 'PENDIENTE') return { texto: 'Pendiente', clase: 'pendiente' }
  if (estado === 'CORRECCION_SOLICITADA') return { texto: 'En corrección', clase: 'correccion' }
  if (estado === 'APROBADA') return { texto: 'Aprobada', clase: 'aprobada' }
  return { texto: 'Rechazada', clase: 'rechazada' }
}

const PESTANAS: { valor: FiltroEstado; etiqueta: string; claveContador: keyof AdminResumenSolicitudes }[] = [
  { valor: '', etiqueta: 'Todas', claveContador: 'total' },
  { valor: 'PENDIENTE', etiqueta: 'Pendientes', claveContador: 'pendientes' },
  { valor: 'CORRECCION_SOLICITADA', etiqueta: 'En corrección', claveContador: 'correccionSolicitada' },
  { valor: 'APROBADA', etiqueta: 'Aprobadas', claveContador: 'aprobadas' },
  { valor: 'RECHAZADA', etiqueta: 'Rechazadas', claveContador: 'rechazadas' },
]

export function AdminSolicitudes({
  ir,
  onPendientesActualizadas,
}: {
  ir: (destino: string) => void
  onPendientesActualizadas?: (n: number) => void
}) {
  const iniciales = leerFiltros()
  const [resumen, setResumen] = useState<AdminResumenSolicitudes | null>(null)
  const [pagina, setPagina] = useState<Pagina<AdminSolicitud> | null>(null)
  const [estadoFiltro, setEstadoFiltro] = useState<FiltroEstado>(iniciales.estado)
  const [busqueda, setBusqueda] = useState(iniciales.busqueda)
  const [busquedaAplicada, setBusquedaAplicada] = useState(iniciales.busqueda.trim())
  const [orden, setOrden] = useState(iniciales.orden)
  const [numeroPagina, setNumeroPagina] = useState(iniciales.pagina)
  const [recarga, setRecarga] = useState(0)
  const [claveCargada, setClaveCargada] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    guardarFiltros({
      estado: estadoFiltro,
      busqueda,
      orden,
      pagina: numeroPagina,
    })
  }, [estadoFiltro, busqueda, orden, numeroPagina])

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
      .catch(() => {})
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
        if (vigente) setError(textoError(fallo, 'No se pudieron consultar las solicitudes docentes.'))
      })
      .finally(() => {
        if (vigente) setClaveCargada(claveConsulta)
      })
    return () => { vigente = false }
  }, [consulta, claveConsulta])

  function seleccionarEstado(nuevoEstado: FiltroEstado) {
    if (nuevoEstado === estadoFiltro) return
    setEstadoFiltro(nuevoEstado)
    setNumeroPagina(0)
  }

  function reintentar() {
    setError('')
    setRecarga(actual => actual + 1)
  }

  const totalResultados = pagina?.totalElements ?? 0

  return <section className="admSolPagina" aria-label="Solicitudes de acceso docente">
    <AdminEncabezado
      titulo="Solicitudes docentes"
      descripcion="Gestiona las solicitudes de acceso docente."
    />

    <div className="admSolTabsWrap">
      <div className="admSolTabs" role="tablist" aria-label="Filtrar solicitudes por estado">
        {PESTANAS.map(tab => {
          const activa = estadoFiltro === tab.valor
          const contador = resumen ? resumen[tab.claveContador] : null
          return (
            <button
              key={tab.etiqueta}
              type="button"
              role="tab"
              aria-selected={activa}
              className={`admSolTab${activa ? ' activa' : ''}`}
              onClick={() => seleccionarEstado(tab.valor)}
            >
              <span>{tab.etiqueta}</span>
              {contador !== null && <span className="admSolTabContador">{contador}</span>}
            </button>
          )
        })}
      </div>
    </div>

    <div className="admSolFiltros">
      <div className="admSolBuscador">
        <span className="admSolBuscadorIcono" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="7" />
            <line x1="20" y1="20" x2="16.65" y2="16.65" />
          </svg>
        </span>
        <input
          type="search"
          className="admSolBuscadorInput"
          aria-label="Buscar solicitante, correo o institución"
          placeholder="Buscar solicitante, correo o institución..."
          value={busqueda}
          onChange={e => setBusqueda(e.target.value)}
        />
        {busqueda && (
          <button
            type="button"
            className="admSolBuscadorLimpiar"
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

      <div className="admSolSelectWrap">
        <select
          className="admSolSelect"
          aria-label="Ordenar solicitudes"
          value={orden}
          onChange={e => {
            setOrden(e.target.value)
            setNumeroPagina(0)
          }}
        >
          <option value="creadoEn,desc">Más recientes primero</option>
          <option value="creadoEn,asc">Más antiguas primero</option>
          <option value="institucion,asc">Institución (A–Z)</option>
          <option value="estado,asc">Estado</option>
        </select>
        <span className="admSolSelectChevron" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </span>
      </div>
    </div>

    {error && (
      <div className="adminAlerta error" role="alert">
        <span>{error}</span>
        <button type="button" className="adminBtn secundario compacto" onClick={reintentar}>
          Reintentar
        </button>
      </div>
    )}

    <div className="admSolTablaSuperficie">
      {cargando && !pagina && (
        <div className="admSolVacio" role="status">
          <p><CargaDiferida>Cargando solicitudes docentes…</CargaDiferida></p>
        </div>
      )}

      {!error && pagina && pagina.items.length === 0 && !cargando && (
        <div className="admSolVacio">
          <strong>No hay solicitudes para mostrar</strong>
          <p>
            {busquedaAplicada
              ? 'No se encontraron expedientes que coincidan con tu búsqueda.'
              : estadoFiltro === 'PENDIENTE'
                ? 'No existen solicitudes pendientes de revisión en este momento.'
                : 'No hay solicitudes registradas en este estado.'}
          </p>
        </div>
      )}

      {pagina && pagina.items.length > 0 && (
        <>
          <div className="admSolTablaWrap">
            <table className="admSolTabla">
              <colgroup>
                <col className="colSolicitante" />
                <col className="colInstitucion" />
                <col className="colFecha" />
                <col className="colEstado" />
                <col className="colAccion" />
              </colgroup>
              <thead>
                <tr>
                  <th scope="col">Solicitante</th>
                  <th scope="col">Institución educativa</th>
                  <th scope="col">Fecha de envío</th>
                  <th scope="col">Estado</th>
                  <th scope="col" className="colDer">Acción</th>
                </tr>
              </thead>
              <tbody>
                {pagina.items.map(s => {
                  const badge = etiquetaEstadoSolicitud(s.estado)
                  const esPendiente = s.estado === 'PENDIENTE'
                  return (
                    <tr key={s.id}>
                      <td>
                        <div className="admSolCeldaPersona">
                          <strong>{limpiarNombrePersona(s.solicitanteNombre, 'Solicitante')}</strong>
                          <span>{s.solicitanteEmail ?? '—'}</span>
                        </div>
                      </td>
                      <td>
                        <span className="admSolInstitucion">{limpiarInstitucion(s.institucion)}</span>
                      </td>
                      <td className="admSolFecha">{formatearFechaNumerica(s.creadoEn, '—')}</td>
                      <td>
                        <span className={`admSolBadge ${badge.clase}`}>{badge.texto}</span>
                      </td>
                      <td className="colDer">
                        <button
                          type="button"
                          className={`admSolBtnFila ${esPendiente ? 'revisar' : 'detalle'}`}
                          onClick={() => ir(`/admin/solicitudes/${s.id}`)}
                        >
                          {esPendiente ? 'Revisar' : 'Ver detalle'}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <div className="admSolCardsMovil">
            {pagina.items.map(s => {
              const badge = etiquetaEstadoSolicitud(s.estado)
              const esPendiente = s.estado === 'PENDIENTE'
              return (
                <article key={s.id} className="admSolCardMovil">
                  <div className="admSolCardMovilCabecera">
                    <div className="admSolCeldaPersona">
                      <strong>{limpiarNombrePersona(s.solicitanteNombre, 'Solicitante')}</strong>
                      <span>{s.solicitanteEmail ?? '—'}</span>
                    </div>
                    <span className={`admSolBadge ${badge.clase}`}>{badge.texto}</span>
                  </div>
                  <div className="admSolCardMovilMeta">
                    <span>{limpiarInstitucion(s.institucion)}</span>
                    <span className="admSolFecha">{formatearFechaNumerica(s.creadoEn, '—')}</span>
                  </div>
                  <div className="admSolCardMovilAccion">
                    <button
                      type="button"
                      className={`admSolBtnFila ${esPendiente ? 'revisar' : 'detalle'}`}
                      onClick={() => ir(`/admin/solicitudes/${s.id}`)}
                    >
                      {esPendiente ? 'Revisar' : 'Ver detalle'}
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        </>
      )}

      {pagina && pagina.totalPages > 1 && (
        <nav className="admSolPaginacion" aria-label="Paginación de solicitudes">
          <span>
            Mostrando {pagina.items.length} de {totalResultados} {totalResultados === 1 ? 'solicitud' : 'solicitudes'}
          </span>
          <div className="admSolPaginacionBotones">
            <button
              type="button"
              className="admSolBtnSecundario"
              disabled={pagina.page === 0}
              onClick={() => setNumeroPagina(p => Math.max(0, p - 1))}
            >
              Anterior
            </button>
            <span>Página {pagina.page + 1} de {pagina.totalPages}</span>
            <button
              type="button"
              className="admSolBtnSecundario"
              disabled={pagina.page + 1 >= pagina.totalPages}
              onClick={() => setNumeroPagina(p => p + 1)}
            >
              Siguiente
            </button>
          </div>
        </nav>
      )}
    </div>
  </section>
}
