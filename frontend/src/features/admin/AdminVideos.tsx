import { useEffect, useState, type FormEvent } from 'react'
import { api, type AdminCatalogo, type AdminVideo, type AdminVideoIn, type Pagina } from '../../lib/api'
import { textoError } from '../../lib/errores'
import { AdminModal } from './AdminModal'
import './admin-recursos.css'

const VACIO: AdminVideoIn = {
  titulo: '', descripcion: '', unidadId: '', modeloId: null, estructuraId: null,
  urlExterna: '', fuente: '', licencia: null, publicar: false, version: 0,
}

export function AdminVideos() {
  const [catalogo, setCatalogo] = useState<AdminCatalogo | null>(null)
  const [pagina, setPagina] = useState<Pagina<AdminVideo> | null>(null)
  const [q, setQ] = useState('')
  const [estado, setEstado] = useState('')
  const [numero, setNumero] = useState(0)
  const [recarga, setRecarga] = useState(0)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const [cargando, setCargando] = useState(true)
  const [ocupado, setOcupado] = useState(false)
  const [editor, setEditor] = useState<AdminVideo | null | undefined>(undefined)
  const [form, setForm] = useState<AdminVideoIn>(VACIO)
  const [confirmar, setConfirmar] = useState<AdminVideo | null>(null)

  useEffect(() => {
    api<AdminCatalogo>('/api/admin/catalogo').then(setCatalogo).catch(fallo => setError(textoError(fallo)))
  }, [])

  useEffect(() => {
    let vigente = true
    const params = new URLSearchParams({ page: String(numero), size: '10', sort: 'actualizadoEn,desc' })
    if (q.trim()) params.set('q', q.trim())
    if (estado) params.set('estado', estado)
    const timer = setTimeout(() => {
      setCargando(true)
      api<Pagina<AdminVideo>>(`/api/admin/videos?${params}`)
        .then(datos => {
          if (!vigente) return
          setError('')
          if (datos.totalPages > 0 && datos.page >= datos.totalPages) {
            setNumero(datos.totalPages - 1)
          } else {
            setPagina(datos)
          }
        })
        .catch(fallo => { if (vigente) setError(textoError(fallo)) })
        .finally(() => { if (vigente) setCargando(false) })
    }, q ? 250 : 0)
    return () => { vigente = false; clearTimeout(timer) }
  }, [q, estado, numero, recarga])

  const unidad = catalogo?.unidades.find(u => u.id === form.unidadId)
  const modelo = unidad?.modelos.find(m => m.id === form.modeloId)

  function abrirEditor(video: AdminVideo | null) {
    setError('')
    setForm(video ? {
      titulo: video.titulo, descripcion: video.descripcion, unidadId: video.unidadId,
      modeloId: video.modeloId, estructuraId: video.estructuraId, urlExterna: video.urlExterna,
      fuente: video.fuente, licencia: video.licencia, publicar: video.estado === 'PUBLICADA', version: video.version,
    } : { ...VACIO, unidadId: catalogo?.unidades[0]?.id ?? '' })
    setEditor(video)
  }

  async function guardar(evento: FormEvent) {
    evento.preventDefault()
    if (ocupado) return
    setOcupado(true)
    setError('')
    try {
      const ruta = editor ? `/api/admin/videos/${editor.id}` : '/api/admin/videos'
      await api<AdminVideo>(ruta, { method: editor ? 'PUT' : 'POST', body: JSON.stringify({
        ...form, titulo: form.titulo.trim(), descripcion: form.descripcion.trim(),
        fuente: form.fuente.trim(), urlExterna: form.urlExterna.trim(), licencia: form.licencia?.trim() || null,
      }) })
      setEditor(undefined)
      setAviso(editor ? 'Video actualizado.' : 'Video creado.')
      setRecarga(n => n + 1)
    } catch (fallo) {
      setError(textoError(fallo))
    } finally {
      setOcupado(false)
    }
  }

  async function cambiarEstado(video: AdminVideo, accion: 'PUBLICAR' | 'BORRADOR' | 'ARCHIVAR' | 'RESTAURAR') {
    if (ocupado) return
    setOcupado(true)
    setError('')
    try {
      await api(`/api/admin/videos/${video.id}/estado`, {
        method: 'PATCH', body: JSON.stringify({ version: video.version, accion }),
      })
      setAviso('Estado del video actualizado.')
      setRecarga(n => n + 1)
    } catch (fallo) {
      setError(textoError(fallo))
    } finally {
      setOcupado(false)
    }
  }

  async function eliminar() {
    if (!confirmar || ocupado) return
    setOcupado(true)
    setError('')
    try {
      await api(`/api/admin/videos/${confirmar.id}`, { method: 'DELETE' })
      setAviso('Video enviado a papelera.')
      setConfirmar(null)
      setRecarga(n => n + 1)
    } catch (fallo) {
      setError(textoError(fallo))
    } finally {
      setOcupado(false)
    }
  }

  return <section className="adminSeccion" aria-label="Videos educativos generales">
    <header className="adminEncabezado">
      <div className="adminEncabezadoTexto"><span className="adminBarraAcento" aria-hidden="true" /><div>
        <h1>Videos educativos</h1><p>Publicación y mantenimiento de videos generales.</p>
      </div></div>
      <button type="button" className="adminRecursoBtn principal" onClick={() => abrirEditor(null)}>Nuevo video</button>
    </header>
    {error && <div className="adminAlerta error" role="alert">{error}</div>}
    {aviso && <div className="adminAlerta" role="status">{aviso}</div>}
    <div className="adminPanel">
      <div className="adminRecursoFiltros">
        <input className="adminInput" type="search" aria-label="Buscar videos" placeholder="Buscar videos" value={q} onChange={e => { setQ(e.target.value); setNumero(0) }} />
        <select className="adminSelect" aria-label="Filtrar videos por estado" value={estado} onChange={e => { setEstado(e.target.value); setNumero(0) }}>
          <option value="">Todos los estados</option><option value="BORRADOR">Borradores</option>
          <option value="PUBLICADA">Publicados</option><option value="ARCHIVADA">Archivados</option>
        </select>
      </div>
      {cargando && !pagina && <p role="status">Cargando videos…</p>}
      {pagina && pagina.items.length === 0 && !cargando && <p>No hay videos para estos filtros.</p>}
      {pagina && pagina.items.length > 0 && <div className="adminTablaWrap"><table className="adminTabla">
        <thead><tr><th>Video</th><th>Unidad</th><th>Estado</th><th>Acciones</th></tr></thead>
        <tbody>{pagina.items.map(video => <tr key={video.id}>
          <td><strong>{video.titulo}</strong><br /><small>{video.fuente}</small></td>
          <td>{video.unidadNombre}{video.estructuraNombre ? ` · ${video.estructuraNombre}` : ''}</td>
          <td>{video.estado}</td>
          <td><div className="adminRecursoAcciones">
            <button type="button" disabled={ocupado} onClick={() => abrirEditor(video)}>Editar</button>
            {video.estado === 'BORRADOR' && <button type="button" disabled={ocupado} onClick={() => void cambiarEstado(video, 'PUBLICAR')}>Publicar</button>}
            {video.estado === 'PUBLICADA' && <button type="button" disabled={ocupado} onClick={() => void cambiarEstado(video, 'BORRADOR')}>Borrador</button>}
            {video.estado !== 'ARCHIVADA' && <button type="button" disabled={ocupado} onClick={() => void cambiarEstado(video, 'ARCHIVAR')}>Archivar</button>}
            {video.estado === 'ARCHIVADA' && <button type="button" disabled={ocupado} onClick={() => void cambiarEstado(video, 'RESTAURAR')}>Restaurar</button>}
            <button type="button" disabled={ocupado} onClick={() => setConfirmar(video)}>Eliminar</button>
          </div></td>
        </tr>)}</tbody>
      </table></div>}
      {pagina && pagina.totalPages > 1 && <nav className="adminRecursoPaginacion" aria-label="Paginación de videos">
        <button type="button" disabled={numero === 0} onClick={() => setNumero(n => n - 1)}>Anterior</button>
        <span>Página {numero + 1} de {pagina.totalPages}</span>
        <button type="button" disabled={numero + 1 >= pagina.totalPages} onClick={() => setNumero(n => n + 1)}>Siguiente</button>
      </nav>}
    </div>
    {editor !== undefined && <AdminModal titulo={editor ? 'Editar video' : 'Nuevo video'} onCerrar={() => setEditor(undefined)}>
      <form className="adminRecursoFormulario" onSubmit={evento => void guardar(evento)}>
        {error && <p role="alert">{error}</p>}
        <label>Título<input className="adminInput" required maxLength={200} value={form.titulo} onChange={e => setForm(f => ({ ...f, titulo: e.target.value }))} /></label>
        <label>Descripción<textarea className="adminTextarea" required maxLength={2000} value={form.descripcion} onChange={e => setForm(f => ({ ...f, descripcion: e.target.value }))} /></label>
        <label>Unidad<select className="adminSelect" required value={form.unidadId} onChange={e => setForm(f => ({ ...f, unidadId: e.target.value, modeloId: null, estructuraId: null }))}>
          <option value="">Selecciona una unidad</option>{catalogo?.unidades.map(u => <option key={u.id} value={u.id}>{u.nombre}</option>)}
        </select></label>
        <label>Modelo (opcional)<select className="adminSelect" value={form.modeloId ?? ''} onChange={e => setForm(f => ({ ...f, modeloId: e.target.value || null, estructuraId: null }))}>
          <option value="">Sin modelo</option>{unidad?.modelos.map(m => <option key={m.id} value={m.id}>{m.versionActivo}</option>)}
        </select></label>
        {modelo && <label>Estructura (opcional)<select className="adminSelect" value={form.estructuraId ?? ''} onChange={e => setForm(f => ({ ...f, estructuraId: e.target.value || null }))}>
          <option value="">Todas</option>{modelo.estructuras.map(e => <option key={e.id} value={e.id}>{e.nombre}</option>)}
        </select></label>}
        <label>Enlace HTTPS de YouTube<input className="adminInput" type="url" required maxLength={500} value={form.urlExterna} onChange={e => setForm(f => ({ ...f, urlExterna: e.target.value }))} /></label>
        <label>Fuente o autor<input className="adminInput" required maxLength={200} value={form.fuente} onChange={e => setForm(f => ({ ...f, fuente: e.target.value }))} /></label>
        <label>Licencia (opcional)<input className="adminInput" maxLength={250} value={form.licencia ?? ''} onChange={e => setForm(f => ({ ...f, licencia: e.target.value || null }))} /></label>
        {!editor && <label className="adminRecursoCheckbox"><input type="checkbox" checked={form.publicar} onChange={e => setForm(f => ({ ...f, publicar: e.target.checked }))} /> Publicar al crear</label>}
        <div className="adminRecursoAcciones"><button type="button" onClick={() => setEditor(undefined)}>Cancelar</button><button type="submit" className="adminRecursoBtn principal" disabled={ocupado || !catalogo}>{ocupado ? 'Guardando…' : 'Guardar video'}</button></div>
      </form>
    </AdminModal>}
    {confirmar && <AdminModal titulo="Enviar video a papelera" onCerrar={() => setConfirmar(null)}>
      <p>¿Enviar «{confirmar.titulo}» a la papelera?</p>
      {error && <p role="alert">{error}</p>}
      <div className="adminRecursoAcciones"><button type="button" onClick={() => setConfirmar(null)}>Cancelar</button><button type="button" disabled={ocupado} onClick={() => void eliminar()}>Confirmar</button></div>
    </AdminModal>}
  </section>
}
