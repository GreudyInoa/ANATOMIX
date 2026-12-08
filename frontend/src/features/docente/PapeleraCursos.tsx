import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api, type Curso, type Pagina } from '../../lib/api'
import { textoError } from '../../lib/errores'
import { formatearFechaHora, formatearFechaNumerica } from '../../lib/formato'
import { useNotificaciones } from '../../components/Notificaciones'
import { EncabezadoDocente, IconoCurso } from './DocenteUI'
import './papelera-cursos.css'

const HORAS_RETENCION = 168
const MS_RETENCION = HORAS_RETENCION * 60 * 60 * 1000
const MS_HORA = 60 * 60 * 1000
const MS_24_HORAS = 24 * MS_HORA
const MS_MINUTO = 60 * 1000

export type NivelUrgenciaPlazo = 'normal' | 'ambar' | 'urgente' | 'vencido'

export type EstadoPlazoPapelera = {
  vencido: boolean
  nivel: NivelUrgenciaPlazo
  etiqueta: string
}

export function formatearEliminacionPartes(valor: string | null): { fecha: string; hora: string } {
  if (!valor) return { fecha: '—', hora: '' }
  const completo = formatearFechaHora(valor, '')
  if (!completo) return { fecha: '—', hora: '' }
  const [fecha, hora = ''] = completo.split(', ')
  return { fecha: fecha || formatearFechaNumerica(valor, '—'), hora }
}

export function calcularTiempoRestantePapelera(curso: Pick<Curso, 'expiraEn' | 'eliminadoEn' | 'restauracionVencida'>, ahoraMs: number): EstadoPlazoPapelera {
  const expiraMs = curso.expiraEn
    ? Date.parse(curso.expiraEn)
    : curso.eliminadoEn
      ? Date.parse(curso.eliminadoEn) + MS_RETENCION
      : Number.NaN

  if (curso.restauracionVencida || Number.isNaN(expiraMs) || expiraMs <= ahoraMs) {
    return { vencido: true, nivel: 'vencido', etiqueta: 'Plazo vencido' }
  }

  const restanteMs = expiraMs - ahoraMs
  let etiqueta: string
  if (restanteMs < MS_MINUTO) {
    etiqueta = 'Menos de 1 minuto'
  } else if (restanteMs < MS_HORA) {
    const mins = Math.floor(restanteMs / MS_MINUTO)
    etiqueta = `${mins} ${mins === 1 ? 'minuto' : 'minutos'}`
  } else if (restanteMs < MS_24_HORAS) {
    const horas = Math.floor(restanteMs / MS_HORA)
    etiqueta = `${horas} ${horas === 1 ? 'hora' : 'horas'}`
  } else {
    const dias = Math.floor(restanteMs / MS_24_HORAS)
    const horas = Math.floor((restanteMs % MS_24_HORAS) / MS_HORA)
    const dTexto = `${dias} ${dias === 1 ? 'día' : 'días'}`
    etiqueta = horas > 0 ? `${dTexto} y ${horas} h` : dTexto
  }

  const nivel: NivelUrgenciaPlazo = restanteMs < MS_HORA
    ? 'urgente'
    : restanteMs < MS_24_HORAS
      ? 'ambar'
      : 'normal'

  return { vencido: false, nivel, etiqueta }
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

function IconoLupa() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.6-3.6" />
    </svg>
  )
}

function IconoReloj() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  )
}

function IconoAlerta() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
      <path d="M12 9v4M12 17h.01" />
    </svg>
  )
}

function IconoRestaurar() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5" />
    </svg>
  )
}

function IconoPapelera() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6M14 11v6" />
      <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    </svg>
  )
}

export function PapeleraCursos({ onVolver }: { onVolver?: () => void }) {
  const { notificar } = useNotificaciones()
  const [q, setQ] = useState('')
  const [orden, setOrden] = useState('eliminadoEn,asc')
  const [numero, setNumero] = useState(0)
  const [pagina, setPagina] = useState<Pagina<Curso> | null>(null)
  const [claveCargada, setClaveCargada] = useState('')
  const [errorCarga, setErrorCarga] = useState('')
  const [restaurandoIds, setRestaurandoIds] = useState<Set<string>>(() => new Set())
  const [recarga, setRecarga] = useState(0)
  const [ahoraMs, setAhoraMs] = useState(() => Date.now())
  const vencidosPreviosRef = useRef(0)

  const recargar = useCallback(() => setRecarga(v => v + 1), [])

  useEffect(() => {
    const intervalo = window.setInterval(() => setAhoraMs(Date.now()), 30_000)
    return () => window.clearInterval(intervalo)
  }, [])

  const params = new URLSearchParams({ page: String(numero), size: '10', sort: orden })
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
          setErrorCarga('')
          setAhoraMs(Date.now())
          if (datos.totalPages > 0 && datos.page >= datos.totalPages) {
            setNumero(datos.totalPages - 1)
          } else {
            setPagina(datos)
          }
        })
        .catch(fallo => { if (vigente) setErrorCarga(textoError(fallo)) })
        .finally(() => { if (vigente) setClaveCargada(claveConsulta) })
    }, q ? 200 : 0)

    return () => { vigente = false; clearTimeout(temporizador) }
  }, [consulta, claveConsulta, q])

  const cantidadVencidosActual = useMemo(() => {
    if (!pagina) return 0
    return pagina.items.filter(c => calcularTiempoRestantePapelera(c, ahoraMs).vencido).length
  }, [pagina, ahoraMs])

  useEffect(() => {
    if (cantidadVencidosActual > vencidosPreviosRef.current && vencidosPreviosRef.current >= 0 && pagina) {
      vencidosPreviosRef.current = cantidadVencidosActual
    } else {
      vencidosPreviosRef.current = cantidadVencidosActual
    }
  }, [cantidadVencidosActual, pagina])

  async function restaurar(curso: Curso) {
    if (restaurandoIds.has(curso.id)) return
    const plazo = calcularTiempoRestantePapelera(curso, ahoraMs)
    if (plazo.vencido) {
      notificar({
        tipo: 'advertencia',
        mensaje: 'El plazo de recuperación de 7 días ya venció para este curso.',
      })
      recargar()
      return
    }

    setRestaurandoIds(prev => new Set(prev).add(curso.id))
    try {
      await api<Curso>(`/api/docente/cursos/${curso.id}/restaurar`, {
        method: 'POST',
        body: JSON.stringify({ version: curso.version }),
      })
      notificar({
        tipo: 'exito',
        mensaje: 'Curso restaurado como borrador. Las invitaciones anteriores siguen revocadas.',
      })
      recargar()
    } catch (fallo) {
      notificar({ tipo: 'error', mensaje: textoError(fallo) })
      recargar()
    } finally {
      setRestaurandoIds(prev => {
        const siguiente = new Set(prev)
        siguiente.delete(curso.id)
        return siguiente
      })
    }
  }

  const numerosPagina = useMemo(
    () => (pagina && pagina.totalPages > 1 ? paginasVisibles(pagina.page, pagina.totalPages) : []),
    [pagina],
  )

  const hayBusqueda = Boolean(q.trim())
  const mostrarControles = Boolean(hayBusqueda || (pagina && pagina.totalElements > 0))

  return (
    <section className="papVista" aria-label="Papelera de cursos">
      <EncabezadoDocente
        titulo="Papelera"
        descripcion="Recupera tus cursos eliminados durante un plazo de 7 días."
        accion={
          onVolver ? (
            <button type="button" className="doc079Boton papBtnVolver" onClick={onVolver}>
              <span aria-hidden="true">←</span>
              <span>Volver</span>
            </button>
          ) : undefined
        }
      />

      {mostrarControles && (
        <div className="papFiltros" role="search" aria-label="Buscar y ordenar papelera">
          <div className="papCampoFiltro papCampoBusqueda">
            <span className="papFiltroEtiquetaOculta" aria-hidden="true">Buscar</span>
            <div className="papBuscadorWrap">
              <span className="papBuscadorIcono" aria-hidden="true"><IconoLupa /></span>
              <input
                type="search"
                className="papInput"
                aria-label="Buscar curso"
                value={q}
                onChange={e => { setQ(e.target.value); setNumero(0) }}
                placeholder="Buscar curso..."
              />
            </div>
          </div>

          <label className="papCampoFiltro">
            <span>Orden</span>
            <select
              className="papSelect"
              value={orden}
              onChange={e => { setOrden(e.target.value); setNumero(0) }}
            >
              <option value="eliminadoEn,asc">Próximos a vencer</option>
              <option value="eliminadoEn,desc">Eliminados recientemente</option>
              <option value="nombre,asc">Nombre A–Z</option>
            </select>
          </label>
        </div>
      )}

      {errorCarga && <p className="docenteAlerta papError" role="alert">{errorCarga}</p>}
      {cargando && !pagina && <p className="docenteCarga" role="status">Cargando papelera…</p>}

      {pagina && pagina.items.length === 0 && (
        <article className="papVacio">
          <span className="papVacioIcono" aria-hidden="true"><IconoPapelera /></span>
          {hayBusqueda ? (
            <>
              <h2>Sin coincidencias</h2>
              <p>No encontramos cursos que coincidan con tu búsqueda.</p>
              <button
                type="button"
                className="doc079Boton papBtnLimpiar"
                onClick={() => { setQ(''); setNumero(0) }}
              >
                Limpiar búsqueda
              </button>
            </>
          ) : (
            <>
              <h2>La papelera está vacía</h2>
              <p>No tienes cursos eliminados.</p>
            </>
          )}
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
                  <th className="papColAccion">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {pagina.items.map(curso => {
                  const fechaElim = formatearEliminacionPartes(curso.eliminadoEn)
                  const plazo = calcularTiempoRestantePapelera(curso, ahoraMs)
                  const ocupado = restaurandoIds.has(curso.id)
                  return (
                    <tr key={curso.id}>
                      <td data-etiqueta="Curso">
                        <div className="papCeldaCurso">
                          <IconoCurso />
                          <strong className="papCursoNombre">{curso.nombre}</strong>
                        </div>
                      </td>
                      <td data-etiqueta="Fecha de eliminación">
                        <div className="papFechaTexto">
                          <span>{fechaElim.fecha}</span>
                          {fechaElim.hora && <small>{fechaElim.hora}</small>}
                        </div>
                      </td>
                      <td data-etiqueta="Tiempo restante">
                        <span className={`papPlazo ${plazo.nivel}`}>
                          {plazo.nivel === 'urgente' || plazo.nivel === 'vencido'
                            ? <IconoAlerta />
                            : plazo.nivel === 'ambar'
                              ? <IconoReloj />
                              : null}
                          <span>{plazo.etiqueta}</span>
                        </span>
                      </td>
                      <td className="papColAccion" data-etiqueta="Acciones">
                        <button
                          type="button"
                          className="papBtnRestaurar"
                          disabled={ocupado || plazo.vencido}
                          aria-busy={ocupado || undefined}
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
    </section>
  )
}
