import { useEffect, useState } from 'react'
import { api, type Actividad, type Pagina } from '../../lib/api'
import type { AdminVideo } from '../../types/admin'
import { textoError } from '../../lib/errores'
import { MiniaturaVideo } from '../../components/MiniaturaVideo'
import { VisorRecurso } from '../../components/VisorRecurso'
import { PrevisualizacionActividad } from '../docente/PrevisualizacionActividad'

type Tipo = 'actividades' | 'videos'
type Recurso = Actividad | AdminVideo

export function RecursosModeloResumen({ tipo, modeloId, ir }: { tipo: Tipo; modeloId: string; ir: (ruta: string) => void }) {
  const [resultado, setResultado] = useState<{ modeloId: string; pagina: Pagina<Recurso> } | null>(null)
  const pagina = resultado?.modeloId === modeloId ? resultado.pagina : null
  const [error, setError] = useState('')
  const [abierto, setAbierto] = useState(false)
  const [vista, setVista] = useState<Recurso | null>(null)
  const [cargandoVista, setCargandoVista] = useState(false)
  const endpoint = `/api/admin/${tipo}`
  useEffect(() => {
    let vigente = true
    const params = new URLSearchParams({ modeloId, estado: 'PUBLICADA', page: '0', size: '3', sort: 'actualizadoEn,desc' })
    api<Pagina<Recurso>>(`${endpoint}?${params}`).then(datos => { if (vigente) { setResultado({ modeloId, pagina: datos }); setError('') } })
      .catch(fallo => { if (vigente) setError(textoError(fallo, 'No se pudieron cargar los recursos.')) })
    return () => { vigente = false }
  }, [endpoint, modeloId])
  async function ver(recurso: Recurso) {
    if (tipo === 'videos') { setVista(recurso); return }
    setCargandoVista(true)
    try { setVista(await api<Actividad>(`${endpoint}/${recurso.id}`)); setError('') }
    catch (fallo) { setError(textoError(fallo, 'No se pudo abrir la actividad.')) }
    finally { setCargandoVista(false) }
  }
  const actividades = tipo === 'actividades'
  const titulo = actividades ? 'Actividades educativas' : 'Videos educativos'
  return <details className="adminCatalogoRecursosAcordeon" onToggle={evento => setAbierto(evento.currentTarget.open)}>
    <summary><span className="adminCatalogoIcono" aria-hidden="true">{actividades ? <svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="17" rx="2"/><path d="M8 2v4m8-4v4m-8 7 3 3 5-6"/></svg> : <svg viewBox="0 0 24 24"><rect x="2" y="5" width="15" height="14" rx="2"/><path d="m17 10 5-3v10l-5-3"/></svg>}</span><span>{titulo}</span><span className="adminCatalogoContador">{pagina?.totalElements ?? '–'}</span><span className="adminCatalogoChevron" aria-hidden="true">⌄</span></summary>
    {abierto && <div className="adminCatalogoRecursos">
      {!pagina && !error && <p role="status">Cargando {actividades ? 'actividades' : 'videos'}…</p>}
      {error && <p role="alert">{error} <button type="button" onClick={() => { setError(''); setResultado(null); const params = new URLSearchParams({ modeloId, estado: 'PUBLICADA', page: '0', size: '3' }); api<Pagina<Recurso>>(`${endpoint}?${params}`).then(datos => setResultado({ modeloId, pagina: datos })).catch(fallo => setError(textoError(fallo))) }}>Reintentar</button></p>}
      {pagina?.totalElements === 0 && <p>No hay {actividades ? 'actividades educativas' : 'videos educativos'} publicados para este modelo.</p>}
      {pagina && pagina.items.length > 0 && <><ul>{pagina.items.map(recurso => <li key={recurso.id}><span className="adminCatalogoRecursoIdentidad">{actividades ? <span className="adminCatalogoIcono adminCatalogoRecursoIcono" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></svg></span> : <span className="adminCatalogoRecursoMiniatura"><MiniaturaVideo id={recurso.id} youtubeId={(recurso as AdminVideo).youtubeVideoId} version={(recurso as AdminVideo).version} administracion /></span>}<span><strong>{recurso.titulo}</strong>{actividades && <small>{(recurso as Actividad).cantidadPreguntas ?? (recurso as Actividad).preguntas?.length ?? 0} preguntas</small>}</span></span><button type="button" className="adminRecursoBtn" disabled={cargandoVista} onClick={() => void ver(recurso)}>{actividades ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="2.8"/></svg> : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 5 11 7-11 7z"/></svg>}{actividades ? 'Ver actividad' : 'Ver video'}</button></li>)}</ul><div className="adminCatalogoRecursosPie">{pagina.totalElements > 3 && <small>Mostrando 3 de {pagina.totalElements}</small>}<button type="button" className="adminRecursoBtn principal adminCatalogoVerTodos" onClick={() => ir(`/admin/${tipo}?modeloId=${encodeURIComponent(modeloId)}&estado=PUBLICADA`)}>{actividades ? 'Ver todas' : 'Ver todos'}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg></button></div></>}
    </div>}
    {vista && actividades && <PrevisualizacionActividad actividad={vista as Actividad} onCerrar={() => setVista(null)} />}
    {vista && !actividades && <VisorRecurso recurso={{ subtipo: (vista as AdminVideo).archivoLocal ? 'VIDEO_LOCAL' : 'VIDEO_YOUTUBE', titulo: vista.titulo, descripcion: vista.descripcion, mimeType: (vista as AdminVideo).archivoLocal ? 'video/mp4' : null, youtubeVideoId: (vista as AdminVideo).youtubeVideoId, urlExterna: (vista as AdminVideo).urlExterna }} urlArchivo={(vista as AdminVideo).archivoLocal ? `/api/admin/videos/${vista.id}/archivo` : null} urlDescarga={null} onCerrar={() => setVista(null)} />}
  </details>
}
