import { useEffect, useState } from 'react'
import { api, type AdminPapeleraItem, type Pagina } from '../../lib/api'
import { textoError } from '../../lib/errores'
import { useNotificaciones } from '../../components/Notificaciones'
import { AccionesPapelera, ConfirmacionPapelera, IconoLupaPapelera, IconoRecursoPapelera, type AccionPapelera } from '../../components/PapeleraAcciones'
import { SelectorBuscable } from '../../components/SelectorBuscable'
import { calcularTiempoRestantePapelera, FechaEliminacion, PaginacionPapelera, TiempoRestante } from '../../components/PapeleraPresentacion'
import { AdminEncabezado } from './AdminEncabezado'
import '../docente/papelera-cursos.css'
import './admin-recursos.css'

function plazoVideo(item: AdminPapeleraItem, ahoraMs: number) {
  if (!item.expiraEn) return null
  const plazo = calcularTiempoRestantePapelera({ expiraEn: item.expiraEn }, ahoraMs)
  return plazo.vencido ? { ...plazo, etiqueta: 'Pendiente de purga' } : plazo
}

export function AdminPapelera() {
  const { notificar } = useNotificaciones()
  const [pagina, setPagina] = useState<Pagina<AdminPapeleraItem> | null>(null)
  const [q, setQ] = useState('')
  const [tipo, setTipo] = useState('')
  const [orden, setOrden] = useState('eliminadoEn,desc')
  const [numero, setNumero] = useState(0)
  const [recarga, setRecarga] = useState(0)
  const [cargando, setCargando] = useState(true)
  const [ocupado, setOcupado] = useState(false)
  const [errorCarga, setErrorCarga] = useState('')
  const [errorAccion, setErrorAccion] = useState('')
  const [confirmar, setConfirmar] = useState<{ item: AdminPapeleraItem; accion: AccionPapelera } | null>(null)
  const [ahoraMs, setAhoraMs] = useState(() => Date.now())

  useEffect(() => {
    const intervalo = window.setInterval(() => setAhoraMs(Date.now()), 30_000)
    return () => window.clearInterval(intervalo)
  }, [])

  useEffect(() => {
    let vigente = true
    const params = new URLSearchParams({ page: String(numero), size: '5', sort: orden })
    if (q.trim()) params.set('q', q.trim())
    if (tipo) params.set('tipo', tipo)
    const timer = setTimeout(() => {
      setCargando(true)
      api<Pagina<AdminPapeleraItem>>(`/api/admin/papelera?${params}`)
        .then(datos => {
          if (!vigente) return
          setErrorCarga('')
          if (datos.totalPages > 0 && datos.page >= datos.totalPages) setNumero(datos.totalPages - 1)
          else setPagina(datos)
        })
        .catch(fallo => { if (vigente) setErrorCarga(textoError(fallo)) })
        .finally(() => { if (vigente) setCargando(false) })
    }, q ? 250 : 0)
    return () => { vigente = false; clearTimeout(timer) }
  }, [q, tipo, orden, numero, recarga])

  async function ejecutarAccion() {
    if (!confirmar || ocupado) return
    const { item, accion } = confirmar
    setOcupado(true)
    setErrorAccion('')
    try {
      await api(`/api/admin/papelera/${item.tipo}/${item.id}/${accion === 'restaurar' ? 'restaurar' : 'eliminar-definitivamente'}`, {
        method: 'POST', ...(accion === 'eliminar' ? { body: JSON.stringify({ version: item.version }) } : {}),
      })
      setConfirmar(null)
      const nombreTipo = item.tipo === 'VIDEO_GENERAL' ? 'Video' : 'Actividad'
      notificar({ tipo: 'exito', mensaje: accion === 'restaurar' ? `${nombreTipo} restaurad${nombreTipo === 'Video' ? 'o' : 'a'}.` : `${nombreTipo} eliminad${nombreTipo === 'Video' ? 'o' : 'a'} permanentemente.` })
      setRecarga(n => n + 1)
    } catch (fallo) {
      setErrorAccion(textoError(fallo))
    } finally {
      setOcupado(false)
    }
  }

  return <section className="adminSeccion papVista" aria-label="Papelera administrativa">
    <AdminEncabezado titulo="Papelera" />
    <div className="papFiltros adminPapeleraFiltros" role="search" aria-label="Buscar y filtrar papelera">
      <div className="papCampoFiltro papCampoBusqueda"><span>Buscar</span><div className="papBuscadorWrap"><span className="papBuscadorIcono" aria-hidden="true"><IconoLupaPapelera /></span>
        <input className="papInput" type="search" aria-label="Buscar en papelera" placeholder="Buscar recurso..." value={q} onChange={e => { setQ(e.target.value); setNumero(0) }} />
      </div></div>
      <div className="papCampoFiltro"><span>Tipo</span><SelectorBuscable valor={tipo} etiquetaVacia="Todos" ariaLabel="Filtrar por tipo" buscable={false}
        opciones={[{ valor: 'ACTIVIDAD_GENERAL', etiqueta: 'Actividades educativas' }, { valor: 'VIDEO_GENERAL', etiqueta: 'Videos educativos' }]}
        onChange={valor => { setTipo(valor); setNumero(0) }} /></div>
      <div className="papCampoFiltro"><span>Orden</span><SelectorBuscable valor={orden} etiquetaVacia="Más recientes" ariaLabel="Ordenar papelera" buscable={false} vacioSoloPlaceholder
        opciones={[{ valor: 'eliminadoEn,desc', etiqueta: 'Más recientes' }, { valor: 'eliminadoEn,asc', etiqueta: 'Más antiguos' }, { valor: 'titulo,asc', etiqueta: 'Nombre A–Z' }, { valor: 'titulo,desc', etiqueta: 'Nombre Z–A' }, { valor: 'vencimiento,asc', etiqueta: 'Próximos a vencer' }]}
        onChange={valor => { setOrden(valor); setNumero(0) }} /></div>
    </div>
    {errorCarga && <p className="adminAlerta error" role="alert">{errorCarga}</p>}
    {cargando && !pagina && <p role="status">Cargando papelera…</p>}
    {pagina && pagina.items.length === 0 && !cargando && !errorCarga && <article className="papVacio"><h2>{q.trim() || tipo ? 'Sin coincidencias' : 'La papelera está vacía'}</h2><p>{q.trim() || tipo ? 'No hay recursos que coincidan con estos filtros.' : 'No hay recursos eliminados.'}</p></article>}
    {pagina && pagina.items.length > 0 && <div className="papTablaCard"><div className="papTablaScroll"><table className="papTabla">
      <thead><tr><th>Recurso</th><th>Modelo</th><th>Fecha de eliminación</th><th>Tiempo restante</th><th className="papColAccion">Acciones</th></tr></thead>
      <tbody>{pagina.items.map(item => <tr key={`${item.tipo}-${item.id}`}>
        <td data-etiqueta="Recurso"><div className="papCeldaCurso"><IconoRecursoPapelera tipo={item.tipo === 'VIDEO_GENERAL' ? 'video' : 'actividad'} /><span className="adminPapeleraNombre"><strong className="papCursoNombre">{item.nombre}</strong><small>{item.tipo === 'VIDEO_GENERAL' ? 'Video educativo' : 'Actividad educativa'}</small></span></div></td>
        <td data-etiqueta="Modelo">{item.unidadNombre}</td>
        <td data-etiqueta="Fecha de eliminación"><FechaEliminacion valor={item.eliminadoEn} /></td>
        <td data-etiqueta="Tiempo restante">{item.tipo === 'VIDEO_GENERAL'
          ? item.expiraEn ? <TiempoRestante plazo={plazoVideo(item, ahoraMs)} /> : '—'
          : <TiempoRestante plazo={null} />}</td>
        <td className="papColAccion" data-etiqueta="Acciones"><AccionesPapelera nombre={item.nombre} ocupado={ocupado}
          onRestaurar={() => { setErrorAccion(''); setConfirmar({ item, accion: 'restaurar' }) }}
          onEliminar={() => { setErrorAccion(''); setConfirmar({ item, accion: 'eliminar' }) }} /></td>
      </tr>)}</tbody>
    </table></div></div>}
    {pagina && <PaginacionPapelera pagina={pagina.page} totalPaginas={pagina.totalPages} onPagina={setNumero} />}
    {confirmar && <ConfirmacionPapelera accion={confirmar.accion} nombre={confirmar.item.nombre} tipo={confirmar.item.tipo === 'VIDEO_GENERAL' ? 'video' : 'actividad'} ocupado={ocupado} error={errorAccion}
      onCerrar={() => { setConfirmar(null); setErrorAccion('') }} onConfirmar={() => void ejecutarAccion()} />}
  </section>
}
