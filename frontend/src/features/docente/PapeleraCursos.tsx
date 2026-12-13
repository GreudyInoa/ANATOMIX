import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api, type Curso, type Pagina } from '../../lib/api'
import { textoError } from '../../lib/errores'
import { useNotificaciones } from '../../components/Notificaciones'
import { AccionesPapelera, ConfirmacionPapelera, IconoLupaPapelera, IconoPapelera, type AccionPapelera } from '../../components/PapeleraAcciones'
import { calcularTiempoRestantePapelera, FechaEliminacion, PaginacionPapelera, TiempoRestante } from '../../components/PapeleraPresentacion'
import { SelectorBuscable } from '../../components/SelectorBuscable'
import { EncabezadoDocente, IconoCurso } from './DocenteUI'
import './papelera-cursos.css'

export { calcularTiempoRestantePapelera, formatearEliminacionPartes } from '../../components/PapeleraPresentacion'

export function PapeleraCursos({ onVolver }: { onVolver?: () => void }) {
  const { notificar } = useNotificaciones()
  const [q, setQ] = useState('')
  const [orden, setOrden] = useState('eliminadoEn,asc')
  const [numero, setNumero] = useState(0)
  const [pagina, setPagina] = useState<Pagina<Curso> | null>(null)
  const [claveCargada, setClaveCargada] = useState('')
  const [errorCarga, setErrorCarga] = useState('')
  const [restaurandoIds, setRestaurandoIds] = useState<Set<string>>(() => new Set())
  const [confirmar, setConfirmar] = useState<{ curso: Curso; accion: AccionPapelera } | null>(null)
  const [errorAccion, setErrorAccion] = useState('')
  const [recarga, setRecarga] = useState(0)
  const [ahoraMs, setAhoraMs] = useState(() => Date.now())
  const vencidosPreviosRef = useRef(0)

  const recargar = useCallback(() => setRecarga(v => v + 1), [])

  useEffect(() => {
    const intervalo = window.setInterval(() => setAhoraMs(Date.now()), 30_000)
    return () => window.clearInterval(intervalo)
  }, [])

  const params = new URLSearchParams({ page: String(numero), size: '5', sort: orden })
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
        mensaje: 'Curso restaurado.',
      })
      setConfirmar(null)
      recargar()
    } catch (fallo) {
      setErrorAccion(textoError(fallo))
      recargar()
    } finally {
      setRestaurandoIds(prev => {
        const siguiente = new Set(prev)
        siguiente.delete(curso.id)
        return siguiente
      })
    }
  }

  async function eliminarDefinitivamente(curso: Curso) {
    if (restaurandoIds.has(curso.id)) return
    setRestaurandoIds(prev => new Set(prev).add(curso.id))
    setErrorAccion('')
    try {
      await api(`/api/docente/cursos/${curso.id}/eliminar-definitivamente`, {
        method: 'POST', body: JSON.stringify({ version: curso.version }),
      })
      setConfirmar(null)
      notificar({ tipo: 'exito', mensaje: 'Curso eliminado permanentemente.' })
      recargar()
    } catch (fallo) {
      setErrorAccion(textoError(fallo))
      recargar()
    } finally {
      setRestaurandoIds(prev => { const siguiente = new Set(prev); siguiente.delete(curso.id); return siguiente })
    }
  }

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
              <span className="papBuscadorIcono" aria-hidden="true"><IconoLupaPapelera /></span>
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
            <SelectorBuscable valor={orden} etiquetaVacia="Próximos a vencer" ariaLabel="Ordenar cursos eliminados" buscable={false} vacioSoloPlaceholder
              opciones={[{ valor: 'eliminadoEn,asc', etiqueta: 'Próximos a vencer' }, { valor: 'eliminadoEn,desc', etiqueta: 'Eliminados recientemente' }, { valor: 'nombre,asc', etiqueta: 'Nombre A–Z' }, { valor: 'nombre,desc', etiqueta: 'Nombre Z–A' }]}
              onChange={valor => { setOrden(valor); setNumero(0) }} />
          </label>
        </div>
      )}

      {errorCarga && <p className="docenteAlerta papError" role="alert">{errorCarga}</p>}
      {cargando && !pagina && <p className="docenteCarga" role="status">Cargando papelera…</p>}

      {pagina && pagina.items.length === 0 && !errorCarga && (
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
                        <FechaEliminacion valor={curso.eliminadoEn} />
                      </td>
                      <td data-etiqueta="Tiempo restante">
                        <TiempoRestante plazo={plazo} />
                      </td>
                      <td className="papColAccion" data-etiqueta="Acciones">
                        <AccionesPapelera nombre={curso.nombre} ocupado={ocupado} restaurarDeshabilitado={plazo.vencido}
                          onRestaurar={() => { setErrorAccion(''); setConfirmar({ curso, accion: 'restaurar' }) }}
                          onEliminar={() => { setErrorAccion(''); setConfirmar({ curso, accion: 'eliminar' }) }} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

        </div>
      )}
      {pagina && <PaginacionPapelera pagina={pagina.page} totalPaginas={pagina.totalPages} onPagina={setNumero} />}
      {confirmar && <ConfirmacionPapelera accion={confirmar.accion} nombre={confirmar.curso.nombre} tipo="curso"
        ocupado={restaurandoIds.has(confirmar.curso.id)} error={errorAccion}
        onCerrar={() => { setConfirmar(null); setErrorAccion('') }}
        onConfirmar={() => { if (confirmar.accion === 'restaurar') void restaurar(confirmar.curso); else void eliminarDefinitivamente(confirmar.curso) }} />}
    </section>
  )
}
