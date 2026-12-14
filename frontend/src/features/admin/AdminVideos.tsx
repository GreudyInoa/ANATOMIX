import { useEffect, useState } from 'react'
import { api, type AdminCatalogo, type AdminVideo, type Pagina } from '../../lib/api'
import { textoError } from '../../lib/errores'
import { VisorRecurso } from '../../components/VisorRecurso'
import { useNotificaciones } from '../../components/Notificaciones'
import { ModalAccesible } from '../../components/ModalAccesible'
import { AdminEncabezado } from './AdminEncabezado'
import { AdminVideoEditor } from './AdminVideoEditor'
import { MiniaturaVideo } from '../../components/MiniaturaVideo'
import { sincronizarFiltrosRecursosUrl } from './filtrosRecursosUrl'
import { catalogoDocenteDesdeAdmin } from '../catalogo/modulosAnatomicos'
import { construirItemsCatalogo } from '../docente/AnatomiaCurso'
import { IconoAccionRecurso, IconoMasAcciones } from './IconoAccionRecurso'
import { SelectoresFiltroRecursos } from './SelectoresFiltroRecursos'
import '../docente/biblioteca-actividades.css'
import './admin-recursos.css'
import './admin-videos.css'

export function AdminVideos({ ruta = '/admin/videos', ir = () => {} }: { ruta?: string; ir?: (ruta: string) => void }) {
  const editar = /^\/admin\/videos\/([0-9a-f-]{36})\/editar$/.exec(ruta)
  if (ruta === '/admin/videos/nuevo' || editar) return <AdminVideoEditor key={ruta} id={editar?.[1] ?? null} ir={ir} />
  return <AdminVideoListado ir={ir} />
}

function AdminVideoListado({ ir }: { ir: (ruta: string) => void }) {
  const parametrosIniciales = new URLSearchParams(location.search)
  const { notificar } = useNotificaciones()
  const [pagina, setPagina] = useState<Pagina<AdminVideo> | null>(null)
  const [q, setQ] = useState(parametrosIniciales.get('q') ?? '')
  const [estado, setEstado] = useState(parametrosIniciales.get('estado') ?? '')
  const [modeloFiltro, setModeloFiltro] = useState(parametrosIniciales.get('modeloId') ?? '')
  const [orden, setOrden] = useState(parametrosIniciales.get('sort') ?? 'actualizadoEn,desc')
  const [modelos, setModelos] = useState<ReturnType<typeof construirItemsCatalogo>>([])
  useEffect(() => {
    let vigente = true
    api<AdminCatalogo>('/api/admin/catalogo').then(catalogo => { if (vigente) setModelos(construirItemsCatalogo(catalogoDocenteDesdeAdmin(catalogo))) }).catch(() => {})
    return () => { vigente = false }
  }, [])
  const [numero, setNumero] = useState(Math.max(0, Number(parametrosIniciales.get('page') ?? 0) || 0))
  const [recarga, setRecarga] = useState(0)
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(true)
  const [ocupado, setOcupado] = useState(false)
  const [confirmar, setConfirmar] = useState<AdminVideo | null>(null)
  const [accionConfirmar, setAccionConfirmar] = useState<'PUBLICAR' | 'BORRADOR' | 'RESTAURAR' | 'ELIMINAR' | null>(null)
  const [errorModal, setErrorModal] = useState('')
  const [menuAbierto, setMenuAbierto] = useState<string | null>(null)
  const [vistaPrevia, setVistaPrevia] = useState<AdminVideo | null>(null)
  useEffect(() => sincronizarFiltrosRecursosUrl(modeloFiltro, estado, orden, q, numero), [modeloFiltro, estado, orden, q, numero])

  useEffect(() => {
    if (!menuAbierto) return
    const cerrar = (evento: MouseEvent) => {
      if (!(evento.target as Element).closest('.adminVideoMenu')) setMenuAbierto(null)
    }
    const escape = (evento: KeyboardEvent) => { if (evento.key === 'Escape') setMenuAbierto(null) }
    document.addEventListener('mousedown', cerrar)
    document.addEventListener('keydown', escape)
    return () => { document.removeEventListener('mousedown', cerrar); document.removeEventListener('keydown', escape) }
  }, [menuAbierto])

  function solicitar(video: AdminVideo, accion: 'PUBLICAR' | 'BORRADOR' | 'RESTAURAR' | 'ELIMINAR') {
    setMenuAbierto(null)
    setErrorModal('')
    setConfirmar(video)
    setAccionConfirmar(accion)
  }

  useEffect(() => {
    let vigente = true
    const params = new URLSearchParams({ page: String(numero), size: '5', sort: orden })
    if (q.trim()) params.set('q', q.trim())
    if (estado) params.set('estado', estado)
    if (modeloFiltro) params.set('modeloId', modeloFiltro)
    const timer = setTimeout(() => {
      setCargando(true)
      api<Pagina<AdminVideo>>(`/api/admin/videos?${params}`)
        .then(datos => {
          if (!vigente) return
          setError('')
          if (datos.totalPages > 0 && datos.page >= datos.totalPages) setNumero(datos.totalPages - 1)
          else setPagina(datos)
        })
        .catch(fallo => { if (vigente) setError(textoError(fallo)) })
        .finally(() => { if (vigente) setCargando(false) })
    }, q ? 250 : 0)
    return () => { vigente = false; clearTimeout(timer) }
  }, [q, estado, modeloFiltro, orden, numero, recarga])

  async function cambiarEstado(video: AdminVideo, accion: 'PUBLICAR' | 'BORRADOR' | 'ARCHIVAR' | 'RESTAURAR') {
    if (ocupado) return
    setOcupado(true)
    setErrorModal('')
    try {
      await api(`/api/admin/videos/${video.id}/estado`, {
        method: 'PATCH', body: JSON.stringify({ version: video.version, accion }),
      })
      notificar({ tipo: 'exito', mensaje: accion === 'PUBLICAR' ? 'Video publicado.' : accion === 'BORRADOR' ? 'Video movido a borrador.' : 'Video restaurado como borrador.' })
      if (accion === 'BORRADOR' && estado === 'PUBLICADA') { setEstado('BORRADOR'); setNumero(0) }
      if (accion === 'PUBLICAR' && estado === 'BORRADOR') { setEstado('PUBLICADA'); setNumero(0) }
      setConfirmar(null)
      setAccionConfirmar(null)
      setRecarga(n => n + 1)
    } catch (fallo) {
      setErrorModal(textoError(fallo))
    } finally {
      setOcupado(false)
    }
  }

  async function eliminar() {
    if (!confirmar || ocupado) return
    setOcupado(true)
    setErrorModal('')
    try {
      await api(`/api/admin/videos/${confirmar.id}`, { method: 'DELETE' })
      notificar({ tipo: 'exito', mensaje: 'Video enviado a la papelera.' })
      setConfirmar(null)
      setAccionConfirmar(null)
      setRecarga(n => n + 1)
    } catch (fallo) {
      setErrorModal(textoError(fallo))
    } finally {
      setOcupado(false)
    }
  }

  return <section className="adminSeccion bibActPagina bibActPaginaAdmin adminVideoListado" aria-label="Videos educativos generales">
    <AdminEncabezado titulo="Videos educativos" accion={<button type="button" className="bibActNuevaBtn" aria-label="Nuevo video" onClick={() => ir(`/admin/videos/nuevo${location.search}`)}>+ Nuevo video</button>} />
    {error && <div className="adminAlerta error" role="alert">{error}</div>}
    <div className="bibActFiltros" role="search" aria-label="Filtros de videos">
      <label className="bibActCampoFiltro bibActCampoBuscar"><span>Buscar</span><span className="bibActBuscadorWrap"><span className="bibActBuscadorIcono" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="10.8" cy="10.8" r="6.6"/><path d="m16 16 5 5"/></svg></span><input className="bibActBuscadorInput" type="search" aria-label="Buscar videos" placeholder="Buscar por nombre…" value={q} onChange={e => { setQ(e.target.value); setNumero(0) }} /></span></label>
      <SelectoresFiltroRecursos modelos={modelos} modeloId={modeloFiltro} estado={estado} orden={orden} mostrarEstado tipo="video"
        onModelo={valor => { setModeloFiltro(valor); setNumero(0) }} onEstado={valor => { setEstado(valor); setNumero(0) }} onOrden={valor => { setOrden(valor); setNumero(0) }} />
    </div>
    {cargando && !pagina && <p role="status">Cargando videos…</p>}
    {pagina && pagina.items.length === 0 && !cargando && <p>No hay videos para estos filtros.</p>}
    {pagina && pagina.items.length > 0 && <div className="bibActTablaWrap"><table className="bibActTabla bibActVideoTabla">
      <caption className="bibActSoloLector">Videos educativos generales</caption>
      <colgroup><col className="colVideo" /><col className="colAsociacion" /><col className="colEstado" /><col className="colAcciones" /></colgroup>
      <thead><tr><th scope="col">Video</th><th scope="col">Asociación anatómica</th><th scope="col">Estado</th><th scope="col" className="celdaAcciones">Acciones</th></tr></thead>
      <tbody>{pagina.items.map(video => <tr key={video.id}>
        <td className="celdaActividad"><span className="adminVideoFila bibActIdentidad"><span className="adminVideoMiniatura bibActThumb"><MiniaturaVideo key={video.version} id={video.id} youtubeId={video.youtubeVideoId} version={video.version} administracion /></span><span className="bibActNombre"><strong>{video.titulo}</strong><small>{video.archivoLocal ? 'Archivo local' : 'YouTube'}</small></span></span></td>
        <td data-label="Asociación anatómica">{video.unidadNombre}{video.estructuraNombre ? ` · ${video.estructuraNombre}` : ''}</td>
        <td data-label="Estado"><span className={`bibActEstado ${video.estado === 'PUBLICADA' ? 'publicada' : video.estado === 'BORRADOR' ? 'borrador' : 'archivada'}`}>{video.estado === 'PUBLICADA' ? 'Publicado' : video.estado === 'BORRADOR' ? 'Borrador' : 'Archivado'}</span></td>
        <td className="celdaAcciones"><div className="bibActAcciones">
          {video.estado === 'BORRADOR' ? <button type="button" className="bibActIconoBtn" aria-label={`Editar ${video.titulo}`} title="Editar" disabled={ocupado} onClick={() => ir(`/admin/videos/${video.id}/editar${location.search}`)}><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg></button> : <button type="button" className="bibActIconoBtn bloqueada" aria-label={`${video.titulo}: vuelve a borrador para editar`} title="Vuelve a borrador para editar" onClick={() => notificar({ tipo: 'info', mensaje: 'Vuelve el video a borrador para editarlo.' })}><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/></svg></button>}
          <button type="button" className="bibActIconoBtn" aria-label={`Previsualizar ${video.titulo}`} title="Previsualizar" onClick={() => setVistaPrevia(video)}><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true"><path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12Z" /><circle cx="12" cy="12" r="2.8" /></svg></button>
          <div className="adminVideoMenu bibActMenuWrap"><button type="button" className="bibActIconoBtn" aria-label={`Más acciones para ${video.titulo}`} aria-haspopup="menu" aria-expanded={menuAbierto === video.id} disabled={ocupado} onClick={() => setMenuAbierto(actual => actual === video.id ? null : video.id)}><IconoMasAcciones /></button>
            {menuAbierto === video.id && <div className="bibActMenuLista" role="menu">
              {video.estado === 'BORRADOR' && <button type="button" role="menuitem" className="bibActMenuItem" onClick={() => solicitar(video, 'PUBLICAR')}><IconoAccionRecurso accion="PUBLICAR" />Publicar</button>}
              {video.estado === 'PUBLICADA' && <button type="button" role="menuitem" className="bibActMenuItem" onClick={() => solicitar(video, 'BORRADOR')}><IconoAccionRecurso accion="BORRADOR" />Volver a borrador</button>}
              {video.estado === 'ARCHIVADA' && <button type="button" role="menuitem" className="bibActMenuItem" onClick={() => solicitar(video, 'RESTAURAR')}><IconoAccionRecurso accion="RESTAURAR" />Restaurar como borrador</button>}
              <button type="button" role="menuitem" className="bibActMenuItem peligro" onClick={() => solicitar(video, 'ELIMINAR')}><IconoAccionRecurso accion="ELIMINAR" />Enviar a papelera</button>
            </div>}
          </div>
        </div></td>
      </tr>)}</tbody>
    </table></div>}
    {pagina && pagina.totalPages > 1 && <nav className="bibActPaginacion" aria-label="Paginación de videos"><div className="bibActPaginacionBotones">
      <button type="button" className="bibActPagBtn" disabled={numero === 0} onClick={() => setNumero(n => n - 1)}>Anterior</button>
      <span aria-label={`Página ${numero + 1} de ${pagina.totalPages}`}>{numero + 1}</span>
      <button type="button" className="bibActPagBtn" disabled={numero + 1 >= pagina.totalPages} onClick={() => setNumero(n => n + 1)}>Siguiente</button>
    </div></nav>}
    {vistaPrevia && <VisorRecurso recurso={{ subtipo: vistaPrevia.archivoLocal ? 'VIDEO_LOCAL' : 'VIDEO_YOUTUBE', titulo: vistaPrevia.titulo, descripcion: vistaPrevia.descripcion, mimeType: vistaPrevia.archivoLocal ? 'video/mp4' : null, youtubeVideoId: vistaPrevia.youtubeVideoId, urlExterna: vistaPrevia.urlExterna }} urlArchivo={vistaPrevia.archivoLocal ? `/api/admin/videos/${vistaPrevia.id}/archivo` : null} urlDescarga={null} onCerrar={() => setVistaPrevia(null)} />}
    <ModalAccesible abierto={Boolean(confirmar && accionConfirmar)} onCerrar={() => { if (!ocupado) { setConfirmar(null); setAccionConfirmar(null); setErrorModal('') } }} icono={<IconoAccionRecurso accion={accionConfirmar ?? 'ELIMINAR'} />} titulo={accionConfirmar === 'PUBLICAR' ? 'Publicar video' : accionConfirmar === 'BORRADOR' ? 'Volver a borrador' : accionConfirmar === 'RESTAURAR' ? 'Restaurar como borrador' : 'Enviar a papelera'} cerrarBloqueado={ocupado}>
      {confirmar && <div className="adminVideoConfirmacion"><p>{accionConfirmar === 'PUBLICAR' ? 'El video estará disponible en la colección educativa.' : accionConfirmar === 'BORRADOR' ? 'Dejará de estar disponible para estudiantes.' : accionConfirmar === 'RESTAURAR' ? 'El video volverá a borrador.' : 'El video permanecerá en la papelera hasta su eliminación definitiva.'}</p><div className="adminVideoConfirmacionRecurso"><span className="adminVideoMiniatura"><MiniaturaVideo id={confirmar.id} youtubeId={confirmar.youtubeVideoId} version={confirmar.version} administracion /></span><span><strong>{confirmar.titulo}</strong><small>{confirmar.unidadNombre}</small></span></div>{errorModal && <p className="adminAlerta error" role="alert">{errorModal}</p>}<footer><button type="button" className="adminRecursoBtn" disabled={ocupado} onClick={() => { setConfirmar(null); setAccionConfirmar(null); setErrorModal('') }}>Cancelar</button><button type="button" className={`adminRecursoBtn ${accionConfirmar === 'ELIMINAR' ? 'peligro' : 'principal'}`} disabled={ocupado} onClick={() => { if (accionConfirmar === 'ELIMINAR') void eliminar(); else if (accionConfirmar) void cambiarEstado(confirmar, accionConfirmar) }}>{accionConfirmar === 'PUBLICAR' ? 'Publicar' : accionConfirmar === 'BORRADOR' ? 'Volver a borrador' : accionConfirmar === 'RESTAURAR' ? 'Restaurar como borrador' : 'Enviar a papelera'}</button></footer></div>}
    </ModalAccesible>
  </section>
}
