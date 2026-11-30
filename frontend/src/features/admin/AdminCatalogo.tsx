import { useEffect, useState } from 'react'
import { api, type AdminCatalogo } from '../../lib/api'
import ojoImg from '../../assets/catalogo/ojo.png'
import corazonImg from '../../assets/catalogo/corazon.png'
import oidoImg from '../../assets/catalogo/oido.png'
import pulmonesImg from '../../assets/catalogo/pulmones.png'
import craneoImg from '../../assets/catalogo/craneo.png'
import { ETIQUETA_ESTADO_GENERAL } from './formatoAdmin'

const textoError = (error: unknown) => error instanceof Error ? error.message : 'No se pudo cargar el catálogo anatómico.'

function miniaturaUnidad(slug: string) {
  const s = slug.toLowerCase()
  if (s.includes('coraz')) return corazonImg
  if (s.includes('oido')) return oidoImg
  if (s.includes('pulm') || s.includes('respirat')) return pulmonesImg
  if (s.includes('cran') || s.includes('oseo')) return craneoImg
  return ojoImg
}

export function AdminCatalogo() {
  const [catalogo, setCatalogo] = useState<AdminCatalogo | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let vigente = true
    setCargando(true)
    api<AdminCatalogo>('/api/admin/catalogo')
      .then(datos => { if (vigente) { setCatalogo(datos); setError('') } })
      .catch(fallo => { if (vigente) setError(textoError(fallo)) })
      .finally(() => { if (vigente) setCargando(false) })
    return () => { vigente = false }
  }, [])

  return <section className="adminSeccion" aria-label="Catálogo anatómico">
    <header className="adminEncabezado">
      <div className="adminEncabezadoTexto">
        <span className="adminBarraAcento" aria-hidden="true" />
        <div>
          <h1>Catálogo anatómico</h1>
          <p>Unidades anatómicas registradas, versiones de modelos, atribución y estructuras vinculables.</p>
        </div>
      </div>
    </header>

    {error && <div className="adminAlerta error" role="alert"><span>{error}</span></div>}
    {cargando && !catalogo && <p role="status" style={{ margin: 0, color: '#aeb8db', fontSize: 13.5 }}>Cargando catálogo anatómico…</p>}

    {catalogo && catalogo.unidades.length === 0 && (
      <div className="adminPanel">
        <div className="adminVacio">
          <span className="adminVacioIcono" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="3" /></svg>
          </span>
          <h3>Sin unidades registradas</h3>
          <p>Todavía no existen unidades anatómicas disponibles en el catálogo.</p>
        </div>
      </div>
    )}

    {catalogo && catalogo.unidades.length > 0 && (
      <div className="adminCatalogoGrid">
        {catalogo.unidades.map(u => {
          const estadoUnidad = ETIQUETA_ESTADO_GENERAL[u.estado] ?? { texto: u.estado, clase: 'neutro' }
          return (
            <article key={u.id} className="adminUnidadCard">
              <div className="adminUnidadHead">
                <div className="adminUnidadIdentidad">
                  <img className="adminMiniatura" src={miniaturaUnidad(u.slug)} alt="" />
                  <div>
                    <div className="adminBadgesLista" style={{ marginBottom: 4 }}>
                      <span className={`adminBadge ${estadoUnidad.clase}`}>{estadoUnidad.texto}</span>
                      <span className="adminBadge neutro"><code>{u.slug}</code></span>
                    </div>
                    <h2>{u.nombre}</h2>
                  </div>
                </div>

                <div className="adminUnidadResumenStats">
                  <div className="adminStatMini">
                    <span>Actividades publicadas</span>
                    <strong>{u.actividadesPublicadas}</strong>
                  </div>
                  <div className="adminStatMini">
                    <span>Videos publicados</span>
                    <strong>{u.videosPublicados}</strong>
                  </div>
                  <div className="adminStatMini">
                    <span>Modelos</span>
                    <strong>{u.modelos.length}</strong>
                  </div>
                </div>
              </div>

              {u.modelos.length === 0 ? (
                <p style={{ margin: 0, fontSize: 13.5, color: '#aeb8db' }}>
                  Sin modelos registrados actualmente para esta unidad.
                </p>
              ) : (
                u.modelos.map(m => {
                  const estadoModelo = ETIQUETA_ESTADO_GENERAL[m.estado] ?? { texto: m.estado, clase: 'neutro' }
                  return (
                    <div key={m.id} className="adminModeloBox">
                      <div className="adminPanelCabecera">
                        <div className="adminBadgesLista">
                          <span className={`adminBadge ${estadoModelo.clase}`}>{estadoModelo.texto}</span>
                          <span className="adminBadge violeta">Versión {m.versionActivo}</span>
                          <span className="adminBadge neutro">{m.estructuras.length} estructuras</span>
                        </div>
                      </div>

                      <dl className="adminDetalleDl">
                        <div>
                          <dt>Fuente / Autor</dt>
                          <dd>{m.autor}</dd>
                        </div>
                        <div>
                          <dt>Licencia</dt>
                          <dd>{m.licencia}</dd>
                        </div>
                      </dl>

                      <div>
                        <p style={{ margin: '0 0 8px', fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#93a0cd' }}>
                          Estructuras asociadas ({m.estructuras.length})
                        </p>
                        <div className="adminChipsGrid">
                          {m.estructuras.map(e => (
                            <span key={e.id} className="adminChip">
                              <span>{e.nombre}</span>
                              <code>{e.meshKey}</code>
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  )
                })
              )}
            </article>
          )
        })}
      </div>
    )}
  </section>
}
