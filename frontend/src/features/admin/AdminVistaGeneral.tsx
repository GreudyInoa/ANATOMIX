import { useEffect, useState } from 'react'
import { api, type AdminResumen } from '../../lib/api'
import {
  ETIQUETA_ACCION,
  ETIQUETA_ESTADO_GENERAL,
  ETIQUETA_RECURSO,
  formatearFechaHora,
  limpiarNombrePersona,
  limpiarTextoAuditoria,
} from './formatoAdmin'

const textoError = (error: unknown) => error instanceof Error ? error.message : 'No se pudo cargar el resumen administrativo.'

export function AdminVistaGeneral({
  ir,
  onResumenCargado,
}: {
  ir: (ruta: string) => void
  onResumenCargado?: (pendientes: number) => void
}) {
  const [resumen, setResumen] = useState<AdminResumen | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let vigente = true
    setCargando(true)
    api<AdminResumen>('/api/admin/resumen')
      .then(datos => {
        if (!vigente) return
        setResumen(datos)
        setError('')
        onResumenCargado?.(datos.solicitudesPendientes)
      })
      .catch(fallo => { if (vigente) setError(textoError(fallo)) })
      .finally(() => { if (vigente) setCargando(false) })
    return () => { vigente = false }
  }, [onResumenCargado])

  return <section className="adminSeccion" aria-label="Administración general">
    <header className="adminEncabezado">
      <div className="adminEncabezadoTexto">
        <span className="adminBarraAcento" aria-hidden="true" />
        <div>
          <h1>Administración general</h1>
          <p>Resumen operativo de solicitudes docentes, contenidos educativos y trazabilidad de la plataforma.</p>
        </div>
      </div>
    </header>

    {error && <div className="adminAlerta error" role="alert"><span>{error}</span></div>}

    <div className="adminMetricasGrid cinco" aria-label="Indicadores de la plataforma">
      <article className="adminMetricaCard">
        <span className="adminMetricaIcono cian" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
        </span>
        <div className="adminMetricaTexto">
          <span>Usuarios registrados</span>
          <strong>{cargando ? '…' : resumen?.usuariosRegistrados ?? 0}</strong>
          <small>Cuentas activas e históricas</small>
        </div>
      </article>

      <article className="adminMetricaCard">
        <span className="adminMetricaIcono verde" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
            <path d="M6 12v5c3 3 9 3 12 0v-5" />
          </svg>
        </span>
        <div className="adminMetricaTexto">
          <span>Docentes vigentes</span>
          <strong>{cargando ? '…' : resumen?.docentesVigentes ?? 0}</strong>
          <small>{cargando ? '—' : `${resumen?.solicitudesAprobadas ?? 0} solicitudes aprobadas`}</small>
        </div>
      </article>

      <article className={`adminMetricaCard${(resumen?.solicitudesPendientes ?? 0) > 0 ? ' destacada' : ''}`}>
        <span className="adminMetricaIcono ambar" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
          </svg>
        </span>
        <div className="adminMetricaTexto">
          <span>Solicitudes pendientes</span>
          <strong>{cargando ? '…' : resumen?.solicitudesPendientes ?? 0}</strong>
          <small>{cargando ? '—' : `${resumen?.solicitudesCorreccion ?? 0} en corrección`}</small>
        </div>
      </article>

      <article className="adminMetricaCard">
        <span className="adminMetricaIcono violeta" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M9 11l3 3L22 4" />
            <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
          </svg>
        </span>
        <div className="adminMetricaTexto">
          <span>Actividades publicadas</span>
          <strong>{cargando ? '…' : resumen?.actividadesGeneralesPublicadas ?? 0}</strong>
          <small>{cargando ? '—' : `${resumen?.actividadesGeneralesTotal ?? 0} generales activas`}</small>
        </div>
      </article>

      <article className="adminMetricaCard">
        <span className="adminMetricaIcono cian" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2">
            <polygon points="5 3 19 12 5 21 5 3" />
          </svg>
        </span>
        <div className="adminMetricaTexto">
          <span>Videos disponibles</span>
          <strong>{cargando ? '…' : resumen?.videosPublicados ?? 0}</strong>
          <small>{cargando ? '—' : `${resumen?.videosTotal ?? 0} registrados`}</small>
        </div>
      </article>
    </div>

    <div className="adminAccesosGrid" aria-label="Accesos rápidos">
      <button type="button" className="adminAccesoCard" onClick={() => ir('/admin/solicitudes')}>
        <span className="adminAccesoIcono" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><polyline points="16 11 18 13 22 9" /></svg>
        </span>
        <span className="adminAccesoCuerpo">
          <strong>Solicitudes docentes</strong>
          <span>Revisa expedientes pendientes, comprobantes y decisiones.</span>
        </span>
      </button>

      <button type="button" className="adminAccesoCard" onClick={() => ir('/admin/actividades')}>
        <span className="adminAccesoIcono" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 11l3 3L22 4" /><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" /></svg>
        </span>
        <span className="adminAccesoCuerpo">
          <strong style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            Actividades educativas <span className="adminBadge neutro" style={{ height: 20, fontSize: 10.5 }}>Próximamente</span>
          </strong>
          <span>Módulo de contenidos generales en preparación para una próxima iteración.</span>
        </span>
      </button>

      <button type="button" className="adminAccesoCard" onClick={() => ir('/admin/videos')}>
        <span className="adminAccesoIcono" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="23 7 16 12 23 17 23 7" /><rect x="1" y="5" width="15" height="14" rx="2" /></svg>
        </span>
        <span className="adminAccesoCuerpo">
          <strong style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            Videos educativos <span className="adminBadge neutro" style={{ height: 20, fontSize: 10.5 }}>Próximamente</span>
          </strong>
          <span>Módulo de videos generales en preparación para una próxima iteración.</span>
        </span>
      </button>

      <button type="button" className="adminAccesoCard" onClick={() => ir('/admin/auditoria')}>
        <span className="adminAccesoIcono" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="8" y1="13" x2="16" y2="13" /><line x1="8" y1="17" x2="13" y2="17" /></svg>
        </span>
        <span className="adminAccesoCuerpo">
          <strong>Auditoría</strong>
          <span>Consulta el registro de cambios y decisiones operativas.</span>
        </span>
      </button>

      <button type="button" className="adminAccesoCard" onClick={() => ir('/admin/usuarios')}>
        <span className="adminAccesoIcono" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>
        </span>
        <span className="adminAccesoCuerpo">
          <strong>Usuarios</strong>
          <span>Consulta identidades registradas, roles vigentes y estado.</span>
        </span>
      </button>

      <button type="button" className="adminAccesoCard" onClick={() => ir('/admin/catalogo')}>
        <span className="adminAccesoIcono" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="3" /></svg>
        </span>
        <span className="adminAccesoCuerpo">
          <strong>Catálogo anatómico</strong>
          <span>Inspecciona unidades, modelos, licencias y estructuras.</span>
        </span>
      </button>
    </div>

    <section className="adminPanel" aria-labelledby="adminActividadRecienteTitulo">
      <div className="adminPanelCabecera">
        <h2 id="adminActividadRecienteTitulo">Actividad reciente</h2>
        <button type="button" className="adminBtn secundario compacto" onClick={() => ir('/admin/auditoria')}>
          Ver historial completo →
        </button>
      </div>

      {cargando && !resumen && <p role="status" style={{ margin: 0, color: '#aeb8db', fontSize: 13.5 }}>Cargando actividad reciente…</p>}

      {resumen && resumen.actividadReciente.length === 0 && (
        <div className="adminVacio">
          <span className="adminVacioIcono" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9"><circle cx="12" cy="12" r="9" /><polyline points="12 7 12 12 15 14" /></svg>
          </span>
          <h3>Sin actividad reciente</h3>
          <p>Las decisiones sobre solicitudes docentes y cambios de contenidos aparecerán registrados aquí.</p>
        </div>
      )}

      {resumen && resumen.actividadReciente.length > 0 && (
        <div className="adminTablaWrap">
          <table className="adminTabla">
            <thead>
              <tr>
                <th>Fecha y hora</th>
                <th>Actor</th>
                <th>Acción</th>
                <th>Recurso</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {resumen.actividadReciente.map(ev => {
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
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  </section>
}
