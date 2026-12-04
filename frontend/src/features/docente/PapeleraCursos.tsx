import { useCallback, useEffect, useMemo, useState } from 'react'
import { api, type Curso, type Pagina } from '../../lib/api'
import { textoError } from '../../lib/errores'
import './papelera-cursos.css'

const HORAS_RETENCION = 168
const MS_RETENCION = HORAS_RETENCION * 60 * 60 * 1000
const MS_ADVERTENCIA = 24 * 60 * 60 * 1000

function formatearFechaPartes(valor: string | null): { fecha: string; hora: string } {
  if (!valor) return { fecha: '—', hora: '' }
  const d = new Date(valor)
  if (Number.isNaN(d.getTime())) return { fecha: valor, hora: '' }
  const fecha = new Intl.DateTimeFormat('es-CL', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'America/Santiago',
  }).format(d)
  const hora = new Intl.DateTimeFormat('es-CL', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'America/Santiago',
  }).format(d)
  return { fecha, hora }
}

type EstadoPlazo = {
  vencido: boolean
  proximo: boolean
  etiqueta: string
  porcentaje: number
}

function calcularPlazo(curso: Curso, ahoraMs: number): EstadoPlazo {
  const expiraMs = curso.expiraEn
    ? Date.parse(curso.expiraEn)
    : curso.eliminadoEn
      ? Date.parse(curso.eliminadoEn) + MS_RETENCION
      : Number.NaN

  if (curso.restauracionVencida || Number.isNaN(expiraMs) || expiraMs <= ahoraMs) {
    return { vencido: true, proximo: true, etiqueta: 'Plazo vencido', porcentaje: 0 }
  }

  const restanteMs = expiraMs - ahoraMs
  const totalMinutos = Math.max(1, Math.floor(restanteMs / 60_000))
  const dias = Math.floor(totalMinutos / (24 * 60))
  const horas = Math.floor((totalMinutos % (24 * 60)) / 60)
  const minutos = totalMinutos % 60

  let etiqueta: string
  if (dias >= 1) {
    const dTexto = `${dias} ${dias === 1 ? 'día' : 'días'}`
    etiqueta = horas > 0 ? `${dTexto} ${horas} h` : dTexto
  } else if (horas >= 1) {
    const hTexto = `${horas} ${horas === 1 ? 'hora' : 'horas'}`
    etiqueta = minutos > 0 ? `${hTexto} ${minutos} min` : hTexto
  } else {
    etiqueta = `${minutos} ${minutos === 1 ? 'minuto' : 'minutos'}`
  }

  const porcentaje = Math.max(4, Math.min(100, Math.round((restanteMs / MS_RETENCION) * 100)))
  return {
    vencido: false,
    proximo: restanteMs < MS_ADVERTENCIA,
    etiqueta,
    porcentaje,
  }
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

function IconoReloj() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
}

function IconoLupa() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.6-3.6" />
  </svg>
}

function IconoBirrete() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
    <path d="M6 12v5c3 3 9 3 12 0v-5" />
  </svg>
}

function IconoCalendario() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="4" width="18" height="18" rx="2" />
    <path d="M16 2v4M8 2v4M3 10h18" />
  </svg>
}

function IconoAlerta() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
    <path d="M12 9v4M12 17h.01" />
  </svg>
}

function IconoRestaurar() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
    <path d="M3 3v5h5" />
  </svg>
}

function IconoInfo() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 16v-4M12 8h.01" />
  </svg>
}

export function PapeleraCursos() {
  const [q, setQ] = useState('')
  const [orden, setOrden] = useState('eliminadoEn,desc')
  const [numero, setNumero] = useState(0)
  const [pagina, setPagina] = useState<Pagina<Curso> | null>(null)
  const [claveCargada, setClaveCargada] = useState('')
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const [restaurandoId, setRestaurandoId] = useState<string | null>(null)
  const [recarga, setRecarga] = useState(0)
  const [ahoraMs, setAhoraMs] = useState(() => Date.now())

  const recargar = useCallback(() => setRecarga(v => v + 1), [])

  useEffect(() => {
    const intervalo = window.setInterval(() => setAhoraMs(Date.now()), 30_000)
    return () => window.clearInterval(intervalo)
  }, [])

  const params = new URLSearchParams({ page: String(numero), size: '8', sort: orden })
  if (q.trim()) params.set('q', q.trim())
  const consulta = params.toString()
  const claveConsulta = `${consulta}|${recarga}`
  const cargando = claveCargada !== claveConsulta

  useEffect(() => {
    let vigente = true
    const temporizador = setTimeout(() => {
      api<Pagina<Curso>>(`/api/docente/cursos/papelera?${consulta}`)
        .then(datos => {
          if (!vigente) return
          setError('')
          setAhoraMs(Date.now())
          if (datos.totalPages > 0 && datos.page >= datos.totalPages) {
            setNumero(datos.totalPages - 1)
          } else {
            setPagina(datos)
          }
        })
        .catch(fallo => { if (vigente) setError(textoError(fallo)) })
        .finally(() => { if (vigente) setClaveCargada(claveConsulta) })
    }, q ? 220 : 0)

    return () => { vigente = false; clearTimeout(temporizador) }
  }, [consulta, claveConsulta, q])

  async function restaurar(curso: Curso) {
    if (restaurandoId) return
    setRestaurandoId(curso.id)
    setAviso('')
    setError('')
    try {
      await api<Curso>(`/api/docente/cursos/${curso.id}/restaurar`, {
        method: 'POST',
        body: JSON.stringify({ version: curso.version }),
      })
      setAviso(`«${curso.nombre}» se restauró como borrador con su contenido. Las invitaciones previas permanecen revocadas.`)
      recargar()
    } catch (fallo) {
      setError(textoError(fallo))
      recargar()
    } finally {
      setRestaurandoId(null)
    }
  }

  const numerosPagina = useMemo(
    () => (pagina && pagina.totalPages > 1 ? paginasVisibles(pagina.page, pagina.totalPages) : []),
    [pagina],
  )

  return <section className="papVista" aria-label="Papelera de cursos">
    <header className="papEncabezado">
      <span className="papAcento" aria-hidden="true" />
      <div>
        <h1>Papelera</h1>
        <p>Recupera tus cursos eliminados antes de que venza el plazo.</p>
      </div>
    </header>

    <aside className="papBannerPlazo" aria-label="Política de retención">
      <span className="papBannerIcono"><IconoReloj /></span>
      <p>
        Los cursos se eliminan definitivamente después de <strong>7 días</strong> en la papelera.
      </p>
    </aside>

    <div className="papFiltros" role="search" aria-label="Buscar y ordenar papelera">
      <label className="papCampoFiltro">
        <span>Buscar</span>
        <div className="papBuscadorWrap">
          <span className="papBuscadorIcono" aria-hidden="true"><IconoLupa /></span>
          <input
            type="search"
            className="papInput"
            value={q}
            onChange={e => { setQ(e.target.value); setNumero(0) }}
            placeholder="Nombre del curso..."
          />
        </div>
      </label>

      <label className="papCampoFiltro">
        <span>Orden</span>
        <select
          className="papSelect"
          value={orden}
          onChange={e => { setOrden(e.target.value); setNumero(0) }}
        >
          <option value="eliminadoEn,desc">Eliminados recientemente</option>
          <option value="eliminadoEn,asc">Próximos a vencer</option>
          <option value="nombre,asc">Nombre A–Z</option>
        </select>
      </label>
    </div>

    {aviso && (
      <div className="papAviso" role="status">
        <span>{aviso}</span>
        <button type="button" aria-label="Cerrar aviso" onClick={() => setAviso('')}>×</button>
      </div>
    )}
    {error && <p className="docenteAlerta papError" role="alert">{error}</p>}
    {cargando && !pagina && <p className="docenteCarga" role="status">Cargando papelera…</p>}

    {pagina && pagina.items.length === 0 && (
      <article className="papVacio">
        <span className="papVacioIcono"><IconoBirrete /></span>
        <h2>{q.trim() ? 'Sin resultados' : 'La papelera está vacía'}</h2>
        <p>
          {q.trim()
            ? 'Ningún curso eliminado coincide con tu búsqueda.'
            : 'Los cursos que elimines aparecerán aquí durante 7 días (168 horas) antes de su eliminación definitiva.'}
        </p>
      </article>
    )}

    {pagina && pagina.items.length > 0 && (
      <div className="papTablaCard">
        <div className="papTablaScroll">
          <table className="papTabla">
            <thead>
              <tr>
                <th>Curso</th>
                <th>Fecha de eliminación</th>
                <th>Tiempo restante</th>
                <th className="papColAccion"><span className="papSrOnly">Acción</span></th>
              </tr>
            </thead>
            <tbody>
              {pagina.items.map(curso => {
                const fechaElim = formatearFechaPartes(curso.eliminadoEn)
                const plazo = calcularPlazo(curso, ahoraMs)
                const ocupado = restaurandoId === curso.id
                return (
                  <tr key={curso.id}>
                    <td>
                      <div className="papCeldaCurso">
                        <span className="papCursoIcono" aria-hidden="true"><IconoBirrete /></span>
                        <div className="papCursoTexto">
                          <strong>{curso.nombre}</strong>
                          <p>{curso.descripcion || 'Sin descripción registrada.'}</p>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="papCeldaFecha">
                        <span className="papFechaIcono" aria-hidden="true"><IconoCalendario /></span>
                        <div className="papFechaTexto">
                          <span>{fechaElim.fecha}</span>
                          {fechaElim.hora && <small>{fechaElim.hora}</small>}
                        </div>
                      </div>
                    </td>
                    <td>
                      {plazo.vencido ? (
                        <div className="papPlazoVencido">
                          <span className="papPlazoAlertaTexto vencido">
                            <IconoAlerta />
                            <strong>Plazo vencido</strong>
                          </span>
                          <small>Pendiente de purga definitiva</small>
                        </div>
                      ) : plazo.proximo ? (
                        <div className="papPlazoProximo">
                          <span className="papPlazoAlertaTexto proximo">
                            <IconoAlerta />
                            <strong>{plazo.etiqueta}</strong>
                          </span>
                          <div className="papBarraTrack" aria-hidden="true">
                            <span className="papBarraFill proximo" style={{ width: `${plazo.porcentaje}%` }} />
                          </div>
                        </div>
                      ) : (
                        <div className="papPlazoNormal">
                          <div className="papBarraTrack" aria-hidden="true">
                            <span className="papBarraFill normal" style={{ width: `${plazo.porcentaje}%` }} />
                          </div>
                          <strong>{plazo.etiqueta}</strong>
                        </div>
                      )}
                    </td>
                    <td className="papColAccion">
                      <button
                        type="button"
                        className="papBtnRestaurar"
                        disabled={plazo.vencido || restaurandoId !== null}
                        aria-label={`Restaurar ${curso.nombre}`}
                        title={plazo.vencido ? 'Plazo de restauración vencido' : 'Restaurar curso como borrador'}
                        onClick={() => restaurar(curso)}
                      >
                        <IconoRestaurar />
                        <span>{ocupado ? 'Restaurando…' : 'Restaurar'}</span>
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {pagina.totalPages > 1 && (
          <footer className="papPaginacion">
            <span className="papPaginacionInfo">
              Mostrando {pagina.items.length} de {pagina.totalElements} {pagina.totalElements === 1 ? 'curso' : 'cursos'}
            </span>
            <nav className="papPaginacionBotones" aria-label="Paginación de papelera">
              <button
                type="button"
                className="papPagBtn"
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
                  className={`papPagBtn${idx === pagina.page ? ' activa' : ''}`}
                  aria-current={idx === pagina.page ? 'page' : undefined}
                  onClick={() => setNumero(idx)}
                >
                  {idx + 1}
                </button>
              ))}
              <button
                type="button"
                className="papPagBtn"
                aria-label="Página siguiente"
                disabled={pagina.page + 1 >= pagina.totalPages}
                onClick={() => setNumero(pagina.page + 1)}
              >
                ›
              </button>
            </nav>
          </footer>
        )}
      </div>
    )}

    <p className="papNotaInferior">
      <IconoInfo />
      <span>Los cursos restaurados vuelven como borrador con su contenido.</span>
    </p>
  </section>
}
