import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { api, apiMultipartConProgreso, type AdminCatalogo, type AdminVideo, type AdminVideoIn } from '../../lib/api'
import { textoError } from '../../lib/errores'
import { ApiError } from '../../lib/errores'
import { useNotificaciones } from '../../components/Notificaciones'
import { SelectorModeloAnatomico } from '../catalogo/SelectorModeloAnatomico'
import { VisorRecurso } from '../../components/VisorRecurso'
import { ModalAccesible } from '../../components/ModalAccesible'
import { ModalCambiosSinGuardar } from '../../components/ModalCambiosSinGuardar'
import { AdminEncabezado } from './AdminEncabezado'
import { catalogoDocenteDesdeAdmin } from '../catalogo/modulosAnatomicos'
import { construirItemsCatalogo } from '../docente/AnatomiaCurso'
import '../docente/cursos.css'
import '../docente/editor-curso-079.css'
import './admin-videos.css'

const LIMITE_MP4 = 100 * 1024 * 1024
const VACIO: AdminVideoIn = { titulo: '', descripcion: '', unidadId: '', modeloId: null,
  estructuraId: null, urlExterna: '', fuente: '', licencia: null, publicar: false, version: 0 }

function youtubeId(url: string): string | null {
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:') return null
    const host = parsed.hostname.toLowerCase()
    const id = host === 'youtu.be' ? parsed.pathname.slice(1)
      : ['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(host)
        ? parsed.pathname.startsWith('/shorts/') || parsed.pathname.startsWith('/embed/')
          ? parsed.pathname.split('/')[2] : parsed.searchParams.get('v')
        : null
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null
  } catch { return null }
}

export function AdminVideoEditor({ id, ir }: { id: string | null; ir: (ruta: string) => void }) {
  const { notificar } = useNotificaciones()
  const [catalogo, setCatalogo] = useState<AdminCatalogo | null>(null)
  const [video, setVideo] = useState<AdminVideo | null>(null)
  const [form, setForm] = useState<AdminVideoIn>(VACIO)
  const [origen, setOrigen] = useState<'youtube' | 'local' | null>(null)
  const [archivo, setArchivo] = useState<File | null>(null)
  const [archivoInvalido, setArchivoInvalido] = useState(false)
  const [arrastrando, setArrastrando] = useState(false)
  const [urlTemporal, setUrlTemporal] = useState<string | null>(null)
  const [paso, setPaso] = useState<1 | 2 | 3>(id ? 2 : 1)
  const [confirmarPublicacion, setConfirmarPublicacion] = useState(false)
  const [destinoSalida, setDestinoSalida] = useState<string | null>(null)
  const [reproduciendo, setReproduciendo] = useState(false)
  const [error, setError] = useState('')
  const [erroresInfo, setErroresInfo] = useState<{ titulo?: string; modelo?: string }>({})
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const salidaAutorizadaRef = useRef(false)
  const [, setProgreso] = useState<number | null>(null)
  const rutaListado = `/admin/videos${location.search}`

  useEffect(() => {
    let activo = true
    Promise.all([api<AdminCatalogo>('/api/admin/catalogo'), id ? api<AdminVideo>(`/api/admin/videos/${id}`, { cache: 'no-store' }) : Promise.resolve(null)])
      .then(([catalogoReal, videoReal]) => {
        if (!activo) return
        setCatalogo(catalogoReal)
        if (videoReal) {
          setVideo(videoReal)
          setOrigen(videoReal.archivoLocal ? 'local' : 'youtube')
          setForm({ titulo: videoReal.titulo, descripcion: videoReal.descripcion, unidadId: videoReal.unidadId,
            modeloId: videoReal.modeloId, estructuraId: videoReal.estructuraId, urlExterna: videoReal.urlExterna ?? '',
            fuente: videoReal.fuente, licencia: videoReal.licencia, publicar: false, version: videoReal.version })
        }
      })
      .catch(fallo => { if (activo) setError(textoError(fallo)) })
      .finally(() => { if (activo) setCargando(false) })
    return () => { activo = false }
  }, [id])

  useEffect(() => () => { if (urlTemporal) URL.revokeObjectURL(urlTemporal) }, [urlTemporal])

  const modelosCatalogo = useMemo(() => construirItemsCatalogo(catalogo ? catalogoDocenteDesdeAdmin(catalogo) : null), [catalogo])
  const recursoVista = useMemo(() => ({ subtipo: origen === 'local' ? 'VIDEO_LOCAL' as const : 'VIDEO_YOUTUBE' as const,
    titulo: form.titulo.trim() || 'Vista previa', descripcion: form.descripcion,
    mimeType: origen === 'local' ? 'video/mp4' : null,
    youtubeVideoId: origen === 'youtube' ? youtubeId(form.urlExterna) : null,
    urlExterna: origen === 'youtube' ? form.urlExterna : null }), [origen, form])
  const urlVista = origen === 'local' ? urlTemporal || (video?.archivoLocal ? `/api/admin/videos/${video.id}/archivo` : null) : null

  function elegirArchivo(seleccion: File | null) {
    setReproduciendo(false)
    setError('')
    if (seleccion && (seleccion.size > LIMITE_MP4 || seleccion.size === 0 || seleccion.type !== 'video/mp4')) {
      setArchivoInvalido(true)
      setArchivo(null)
      setUrlTemporal(null)
      setError('Selecciona un MP4 de hasta 100 MiB.')
      return
    }
    setArchivo(seleccion)
    setArchivoInvalido(false)
    setUrlTemporal(seleccion ? URL.createObjectURL(seleccion) : null)
  }

  function validarVideo(): boolean {
    if (!origen) { setError('Selecciona el origen del video.'); return false }
    if (origen === 'youtube' && !youtubeId(form.urlExterna)) {
      setError('Ingresa un enlace HTTPS válido de YouTube.')
      return false
    }
    if (origen === 'local' && archivoInvalido) {
      setError('Selecciona un MP4 de hasta 100 MiB.')
      return false
    }
    if (origen === 'local' && !archivo && !video?.archivoLocal) {
      setError('Selecciona un archivo MP4.')
      return false
    }
    return true
  }

  function validarInformacion(): boolean {
    const errores = {
      titulo: form.titulo.trim() ? undefined : 'Ingresa el título del video.',
      modelo: form.modeloId || (video && !video.modeloId) ? undefined : 'Selecciona un modelo anatómico.',
    }
    setErroresInfo(errores)
    return !Object.values(errores).some(Boolean)
  }

  function avanzar() {
    setError('')
    if (paso === 2 && !validarVideo()) return
    setReproduciendo(false)
    setPaso(3)
  }

  function irAPaso(destino: 1 | 2 | 3) {
    if (guardando) return
    setError('')
    if (video || destino < paso) { setReproduciendo(false); setPaso(destino) }
  }

  async function guardar(publicar: boolean) {
    if (video && publicar) return
    if (video && video.estado !== 'BORRADOR') {
      setError('Vuelve el video a borrador antes de editarlo.')
      return
    }
    if (guardando) return
    setError('')
    if (video && !hayCambios) {
      notificar({ tipo: 'info', mensaje: 'No hay cambios para guardar.' })
      return
    }
    if (!validarVideo()) { setPaso(2); return }
    if (!validarInformacion()) { setPaso(3); return }
    setGuardando(true)
    try {
      const datos = { ...form, titulo: form.titulo.trim(), descripcion: form.descripcion.trim(),
        fuente: form.fuente.trim(), licencia: video ? video.licencia : null,
        modeloId: form.modeloId || null, estructuraId: form.estructuraId || null }
      let resultado: AdminVideo
      if (origen === 'youtube') {
        resultado = await api<AdminVideo>(video ? `/api/admin/videos/${video.id}` : '/api/admin/videos', {
          method: video ? 'PUT' : 'POST', body: JSON.stringify({ ...datos, version: video?.version ?? 0, urlExterna: form.urlExterna.trim(), publicar: !video && publicar }) })
      } else if (!video) {
        const partes = new FormData()
        partes.append('datos', new Blob([JSON.stringify({
          titulo: datos.titulo, descripcion: datos.descripcion, unidadId: datos.unidadId,
          modeloId: datos.modeloId, estructuraId: datos.estructuraId, fuente: datos.fuente,
          licencia: datos.licencia, publicar, version: 0,
        })], { type: 'application/json' }))
        partes.append('archivo', archivo!)
        setProgreso(0)
        resultado = await apiMultipartConProgreso<AdminVideo>('/api/admin/videos/local', 'POST', partes, setProgreso)
      } else {
        let vigente = video
        if (archivo) {
          const partes = new FormData()
          partes.append('archivo', archivo)
          setProgreso(0)
          vigente = await apiMultipartConProgreso<AdminVideo>(`/api/admin/videos/${video.id}/archivo?version=${vigente.version}`, 'PUT', partes, setProgreso)
          setVideo(vigente)
          setForm(actual => ({ ...actual, version: vigente.version }))
          setArchivo(null)
          setUrlTemporal(null)
        }
        const metadatosCambiaron = form.titulo !== video.titulo || form.descripcion !== video.descripcion
          || form.fuente !== video.fuente || form.licencia !== video.licencia || form.modeloId !== video.modeloId
        resultado = metadatosCambiaron ? await api<AdminVideo>(`/api/admin/videos/${video.id}/local`, {
          method: 'PUT', body: JSON.stringify({
            titulo: datos.titulo, descripcion: datos.descripcion, unidadId: datos.unidadId,
            modeloId: datos.modeloId, estructuraId: datos.estructuraId, fuente: datos.fuente,
            licencia: datos.licencia, publicar: false, version: vigente.version,
          }) }) : vigente
      }
      setVideo(resultado)
      setForm(actual => ({ ...actual, titulo: resultado.titulo, descripcion: resultado.descripcion,
        unidadId: resultado.unidadId, modeloId: resultado.modeloId, estructuraId: resultado.estructuraId,
        urlExterna: resultado.urlExterna ?? '', fuente: resultado.fuente, licencia: resultado.licencia,
        version: resultado.version }))
      setArchivo(null)
      setUrlTemporal(null)
      setConfirmarPublicacion(false)
      salidaAutorizadaRef.current = true
      notificar({ tipo: 'exito', mensaje: publicar ? 'Video publicado.' : 'Borrador guardado.' })
      ir(rutaListado)
    } catch (fallo) {
      setConfirmarPublicacion(false)
      if (fallo instanceof ApiError && fallo.problema.fieldErrors?.length) {
        const campos = fallo.problema.fieldErrors
        setErroresInfo({
          titulo: campos.find(c => c.field === 'titulo')?.message,
          modelo: campos.find(c => c.field === 'modeloId')?.message,
        })
        setError(campos.map(c => c.message).join(' '))
      } else setError(textoError(fallo))
    } finally {
      setGuardando(false)
      setProgreso(null)
    }
  }

  const listoParaReproducir = origen === 'youtube' ? Boolean(youtubeId(form.urlExterna)) : Boolean(urlVista)
  const videoValido = Boolean(origen) && listoParaReproducir && !archivoInvalido
  const nombreArchivo = archivo?.name || (video?.archivoLocal ? video.titulo : '')
  const bytesArchivo = archivo?.size ?? (video?.archivoLocal ? video.tamanoBytes : null)
  const tamanoArchivo = bytesArchivo != null ? `${new Intl.NumberFormat('es-CL', { maximumFractionDigits: 1 }).format(bytesArchivo / 1024 / 1024)} MiB` : ''
  const hayCambios = Boolean(archivo || (video ? form.titulo !== video.titulo || form.descripcion !== video.descripcion ||
    form.fuente !== video.fuente || form.licencia !== video.licencia || form.modeloId !== video.modeloId ||
    form.urlExterna !== (video.urlExterna ?? '') : form.titulo || form.descripcion || form.fuente || form.urlExterna))
  useEffect(() => {
    if (!hayCambios) return
    const avisar = (evento: BeforeUnloadEvent) => { if (!salidaAutorizadaRef.current) { evento.preventDefault(); evento.returnValue = '' } }
    window.addEventListener('beforeunload', avisar)
    return () => window.removeEventListener('beforeunload', avisar)
  }, [hayCambios])
  useEffect(() => {
    if (!hayCambios) return
    const proteger = (evento: Event) => {
      if (salidaAutorizadaRef.current) return
      const navegacion = evento as CustomEvent<string>
      evento.preventDefault()
      setDestinoSalida(navegacion.detail)
    }
    window.addEventListener('anatomix:antes-navegar-admin', proteger)
    return () => window.removeEventListener('anatomix:antes-navegar-admin', proteger)
  }, [hayCambios])
  function volverAlListado() {
    if (hayCambios && !salidaAutorizadaRef.current) { setDestinoSalida(rutaListado); return }
    ir(rutaListado)
  }
  async function publicarExistente() {
    if (!video || guardando || hayCambios) return
    setGuardando(true)
    setError('')
    try {
      const publicado = await api<AdminVideo>(`/api/admin/videos/${video.id}/estado`, {
        method: 'PATCH', body: JSON.stringify({ version: video.version, accion: 'PUBLICAR' }),
      })
      setVideo(publicado)
      setForm(actual => ({ ...actual, version: publicado.version }))
      setConfirmarPublicacion(false)
      salidaAutorizadaRef.current = true
      notificar({ tipo: 'exito', mensaje: 'Video publicado.' })
      ir(rutaListado)
    } catch (fallo) {
      setConfirmarPublicacion(false)
      setError(textoError(fallo))
    } finally {
      setGuardando(false)
    }
  }
  if (cargando) return <p role="status">Cargando video…</p>
  if (!catalogo) return <p role="alert">{error || 'No se pudo cargar el editor.'}</p>
  if (video && video.estado !== 'BORRADOR') return <section className="adminVideoEditor" aria-label="Edición bloqueada"><AdminEncabezado titulo="Video protegido" /><p role="alert">Vuelve el video a borrador desde el listado para editarlo.</p><button type="button" className="adminRecursoBtn" onClick={() => ir('/admin/videos')}>Volver a videos</button></section>

  function solicitarPublicacion(evento: MouseEvent<HTMLButtonElement>) {
    evento.preventDefault()
    setError('')
    if (video && hayCambios) { setError('Guarda los cambios antes de publicar el video.'); return }
    if (!validarVideo()) { setPaso(2); return }
    if (!validarInformacion()) return
    setConfirmarPublicacion(true)
  }

  return <section className="adminVideoEditor" aria-label={video ? 'Editar video' : 'Nuevo video'}>
    <AdminEncabezado titulo={paso <= 2 ? video ? 'Editar video' : 'Nuevo video' : 'Información del video'} accion={<button type="button" className="adminRecursoBtn cursosPieBtn" onClick={volverAlListado}>Salir del editor</button>} />
    <form className={paso === 2 ? 'adminVideoFormPanel' : paso === 3 ? 'adminVideoFormPanel adminVideoInfoPanel' : undefined} aria-busy={guardando} noValidate onSubmit={e => e.preventDefault()}>
      {error && <p className="adminAlerta error" role="alert">{error}</p>}
      <fieldset className="adminVideoEditorContenido" disabled={guardando}>
        {paso === 1 && <div className="adminVideoPaso adminVideoSeleccion" key="seleccion">
          <h2>¿Cómo quieres agregar el video?</h2>
          <div className="adminVideoOrigenTarjetas" role="group" aria-label="Origen del video">
            <button type="button" className={`adminVideoOrigenTarjeta${origen === 'youtube' ? ' seleccionada' : ''}`}
              onClick={() => { setOrigen('youtube'); setPaso(2); setReproduciendo(false); setError('') }}>
              <svg className="adminVideoYoutubeIcono" viewBox="0 0 24 24" width="48" height="48" aria-hidden="true"><rect x="1" y="4" width="22" height="16" rx="5" fill="currentColor"/><path d="m10 8 6 4-6 4V8Z" fill="#fff"/></svg>
              <strong>YouTube</strong><span>Utilizar un enlace</span>
            </button>
            <button type="button" className={`adminVideoOrigenTarjeta${origen === 'local' ? ' seleccionada' : ''}`}
              onClick={() => { setOrigen('local'); setPaso(2); setReproduciendo(false); setError('') }}>
              <svg className="adminVideoLocalIcono" viewBox="0 0 24 24" width="48" height="48" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 16V3m0 0L7 8m5-5 5 5M4 16v4h16v-4" /></svg>
              <strong>Archivo local</strong><span>Subir un video MP4</span>
            </button>
          </div>
        </div>}
        {paso === 2 && <div className="adminVideoPaso adminVideoPrimerPaso" key="video">
          <div className="adminVideoOrigenResumen">
            {origen === 'youtube' ? <svg className="adminVideoYoutubeIcono" viewBox="0 0 24 24" width="36" height="36" aria-hidden="true"><rect x="1" y="4" width="22" height="16" rx="5" fill="currentColor"/><path d="m10 8 6 4-6 4V8Z" fill="#fff"/></svg> : <svg className="adminVideoLocalIcono" viewBox="0 0 24 24" width="36" height="36" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 16V3m0 0L7 8m5-5 5 5M4 16v4h16v-4" /></svg>}
            <strong>{origen === 'youtube' ? 'YouTube' : 'Archivo local'}</strong>
          </div>
          {origen === 'youtube' && <label className="adminVideoCampo adminVideoRevelado">Enlace de YouTube
            <span className="adminVideoEnlaceInput"><svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l2-2" /></svg><input className="adminInput" type="url" maxLength={500} value={form.urlExterna}
              onChange={e => { setForm(f => ({ ...f, urlExterna: e.target.value })); setReproduciendo(false); setError('') }}
              placeholder="https://www.youtube.com/watch?v=…" /></span>
            {form.urlExterna && !youtubeId(form.urlExterna) && <small className="adminVideoError" role="alert">Revisa el enlace de YouTube.</small>}
          </label>}{origen === 'local' && <div className={`adminVideoArchivoZona adminVideoRevelado${arrastrando ? ' arrastrando' : ''}${videoValido ? ' conArchivo' : ''}`}
            onDragEnter={e => { e.preventDefault(); setArrastrando(true) }} onDragOver={e => { e.preventDefault(); setArrastrando(true) }}
            onDragLeave={e => { e.preventDefault(); if (!e.currentTarget.contains(e.relatedTarget as Node)) setArrastrando(false) }}
            onDrop={e => { e.preventDefault(); setArrastrando(false); elegirArchivo(e.dataTransfer.files[0] ?? null) }}>
            <input id="adminVideoArchivo" type="file" accept="video/mp4,.mp4" onChange={e => elegirArchivo(e.target.files?.[0] ?? null)} />
            {!videoValido && <><svg className="adminVideoCargaIcono" viewBox="0 0 24 24" width="62" height="62" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M12 16V3m0 0L7 8m5-5 5 5M4 16v4h16v-4" /></svg><strong>Arrastra tu video aquí</strong></>}
            {videoValido && <p className="adminVideoArchivoDatos"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M5 2h9l5 5v15H5zM14 2v5h5" /></svg><strong>{nombreArchivo}</strong><span>{tamanoArchivo}</span></p>}
            <label htmlFor="adminVideoArchivo" className="adminVideoArchivoAccion"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M3 6h7l2 2h9v11H3z" /></svg>{videoValido ? 'Reemplazar archivo' : 'Seleccionar archivo'}</label>
            {!videoValido && <small>MP4 · Máximo 100 MiB</small>}
          </div>}
          <p className="adminVideoAviso"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v1"/></svg><span>Se mostrará una vista previa antes de continuar</span></p>
          {videoValido && <div className="adminVideoReproductor adminVideoRevelado">
            {reproduciendo && listoParaReproducir
              ? <VisorRecurso integrado recurso={recursoVista} urlArchivo={urlVista} urlDescarga={null} onCerrar={() => setReproduciendo(false)} />
              : origen === 'local' ? <VisorRecurso integrado recurso={recursoVista} urlArchivo={urlVista} urlDescarga={null} onCerrar={() => setReproduciendo(false)} />
                : <button type="button" className="adminVideoReproducir" onClick={() => setReproduciendo(true)}>
                  {origen === 'youtube' && <img src={`https://i.ytimg.com/vi/${youtubeId(form.urlExterna)}/hqdefault.jpg`} alt="" loading="lazy" />}
                  <span aria-hidden="true">▶</span><span>Reproducir vista previa</span>
                </button>}
          </div>}
        </div>}
        {paso === 3 && <div className="adminVideoPaso adminVideoInformacion" key="informacion">
          <label><span>Título <em className="adminVideoRequerido" aria-hidden="true">*</em></span><input className="adminInput" aria-label="Título" required aria-invalid={Boolean(erroresInfo.titulo)} maxLength={200} value={form.titulo} onChange={e => { setForm(f => ({ ...f, titulo: e.target.value })); if (e.target.value.trim()) setErroresInfo(actual => ({ ...actual, titulo: undefined })) }} />{erroresInfo.titulo && <small className="adminVideoError" role="alert">{erroresInfo.titulo}</small>}</label>
          <label><span>Descripción (opcional)</span><textarea className="adminTextarea" aria-label="Descripción (opcional)" maxLength={2000} value={form.descripcion} onChange={e => setForm(f => ({ ...f, descripcion: e.target.value }))} /></label>
          <div className="adminVideoInfoFila"><label><span>Modelo anatómico <em className="adminVideoRequerido" aria-hidden="true">*</em></span><SelectorModeloAnatomico valor={form.modeloId ?? ''} obligatorio preferirAbajo miniaturaEnValor modelos={modelosCatalogo} etiquetaVacia={video && !video.modeloId ? 'Sin modelo (asociación histórica)' : 'Selecciona un modelo'} etiquetaValorHistorico={video ? `${video.unidadNombre} · ${video.modeloVersion}` : null}
            onChange={valor => { const seleccion = catalogo.unidades.find(u => u.modelos.some(m => m.id === valor)); setForm(f => ({ ...f, unidadId: seleccion?.id ?? '', modeloId: valor || null, estructuraId: null })); if (valor) setErroresInfo(actual => ({ ...actual, modelo: undefined })) }} />{erroresInfo.modelo && <small className="adminVideoError" role="alert">{erroresInfo.modelo}</small>}</label>
          <label><span>Fuente o autor (opcional)</span><input className="adminInput" maxLength={200} placeholder="Nombre del autor, canal o institución" value={form.fuente} onChange={e => setForm(f => ({ ...f, fuente: e.target.value }))} /></label></div>
        </div>}
      </fieldset>
      {paso > 1 && <footer className={`cursosPieUnificado adminVideoPie${paso === 2 ? ' adminVideoPrimerPie' : paso === 3 ? ' adminVideoInfoPie' : ''}`} aria-label="Navegación del video">
        {paso === 2 && !video && <button type="button" className="adminRecursoBtn cursosPieBtn" disabled={guardando} onClick={() => irAPaso(1)}>← Cambiar origen</button>}
        {paso === 3 && <button type="button" className="adminRecursoBtn cursosPieBtn" disabled={guardando} onClick={() => irAPaso(2)}>Anterior</button>}
        <div className="cursosPieDerecha">
          {paso === 2 ? videoValido && <button key="continuar" type="button" className="adminRecursoBtn principal cursosPieBtn cursosPiePrimario" disabled={guardando} onClick={avanzar}>Continuar →</button>
            : <><button key="guardar" type="button" className="adminRecursoBtn cursosPieBtn" disabled={guardando} onClick={() => void guardar(false)}>{guardando ? 'Guardando…' : 'Guardar borrador'}</button>
              {(!video || video.estado === 'BORRADOR') && <button type="button" className="adminRecursoBtn principal cursosPieBtn cursosPiePrimario" disabled={guardando} onClick={solicitarPublicacion}>Publicar video</button>}</>}
        </div>
      </footer>}

    </form>
    <ModalAccesible abierto={confirmarPublicacion} onCerrar={() => { if (!guardando) setConfirmarPublicacion(false) }} titulo="Publicar video" icono={<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2"><path d="m8 5 11 7-11 7z"/></svg>} cerrarBloqueado={guardando} pie={<><button type="button" className="adminRecursoBtn" onClick={() => setConfirmarPublicacion(false)} disabled={guardando}>Cancelar</button><button type="button" className="adminRecursoBtn principal" onClick={() => { if (video) void publicarExistente(); else void guardar(true) }} disabled={guardando}>{guardando ? 'Publicando…' : 'Publicar video'}</button></>}>
      <div className="adminVideoConfirmacion"><p>El video estará disponible en la colección educativa.</p><div className="adminVideoConfirmacionRecurso"><span className="adminVideoMiniatura">{origen === 'youtube' ? <img src={`https://img.youtube.com/vi/${youtubeId(form.urlExterna)}/mqdefault.jpg`} alt="" /> : urlVista && <video src={urlVista} preload="metadata" aria-hidden="true" />}</span><span><strong>{form.titulo.trim()}</strong><small>{catalogo.unidades.find(u => u.id === form.unidadId)?.nombre}</small></span></div></div>
    </ModalAccesible>
    <ModalCambiosSinGuardar abierto={destinoSalida !== null} descripcion="Se perderán los cambios pendientes del video." bloqueado={guardando} claseBoton="adminRecursoBtn" onContinuar={() => setDestinoSalida(null)} onDescartar={() => { const destino = destinoSalida; setDestinoSalida(null); if (destino) { salidaAutorizadaRef.current = true; ir(destino) } }} />
  </section>
}
