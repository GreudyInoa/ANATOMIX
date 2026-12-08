import { useEffect, useState } from 'react'
import { api, type AdminPapeleraItem, type Pagina } from '../../lib/api'
import { textoError } from '../../lib/errores'
import { AdminModal } from './AdminModal'
import './admin-recursos.css'

export function AdminPapelera() {
  const [pagina, setPagina] = useState<Pagina<AdminPapeleraItem> | null>(null)
  const [q, setQ] = useState('')
  const [tipo, setTipo] = useState('')
  const [numero, setNumero] = useState(0)
  const [recarga, setRecarga] = useState(0)
  const [cargando, setCargando] = useState(true)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const [confirmar, setConfirmar] = useState<AdminPapeleraItem | null>(null)

  useEffect(() => {
    let vigente = true
    const params = new URLSearchParams({ page: String(numero), size: '12', sort: 'eliminadoEn,desc' })
    if (q.trim()) params.set('q', q.trim())
    if (tipo) params.set('tipo', tipo)
    const timer = setTimeout(() => {
      setCargando(true)
      api<Pagina<AdminPapeleraItem>>(`/api/admin/papelera?${params}`)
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
  }, [q, tipo, numero, recarga])

  async function restaurar() {
    if (!confirmar || ocupado) return
    setOcupado(true)
    setError('')
    try {
      await api(`/api/admin/papelera/${confirmar.tipo}/${confirmar.id}/restaurar`, { method: 'POST' })
      setAviso('Recurso restaurado como borrador.')
      setConfirmar(null)
      setRecarga(n => n + 1)
    } catch (fallo) {
      setError(textoError(fallo))
    } finally {
      setOcupado(false)
    }
  }

  return <section className="adminSeccion" aria-label="Papelera administrativa">
    <header className="adminEncabezado"><div className="adminEncabezadoTexto">
      <span className="adminBarraAcento" aria-hidden="true" /><div>
        <h1>Papelera</h1><p>Recupera actividades y videos generales eliminados.</p>
      </div>
    </div></header>
    {error && <div className="adminAlerta error" role="alert">{error}</div>}
    {aviso && <div className="adminAlerta" role="status">{aviso}</div>}
    <div className="adminPanel">
      <div className="adminRecursoFiltros">
        <input className="adminInput" type="search" aria-label="Buscar en papelera" placeholder="Buscar por nombre" value={q} onChange={e => { setQ(e.target.value); setNumero(0) }} />
        <select className="adminSelect" aria-label="Filtrar papelera por tipo" value={tipo} onChange={e => { setTipo(e.target.value); setNumero(0) }}>
          <option value="">Todos los recursos</option><option value="ACTIVIDAD_GENERAL">Actividades</option><option value="VIDEO_GENERAL">Videos</option>
        </select>
      </div>
      {cargando && !pagina && <p role="status">Cargando papelera…</p>}
      {pagina && pagina.items.length === 0 && !cargando && <p>La papelera está vacía para estos filtros.</p>}
      {pagina && pagina.items.length > 0 && <div className="adminTablaWrap"><table className="adminTabla">
        <thead><tr><th>Recurso</th><th>Tipo</th><th>Unidad</th><th>Eliminado</th><th>Acción</th></tr></thead>
        <tbody>{pagina.items.map(item => <tr key={`${item.tipo}-${item.id}`}>
          <td><strong>{item.nombre}</strong></td><td>{item.tipo === 'VIDEO_GENERAL' ? 'Video' : 'Actividad'}</td>
          <td>{item.unidadNombre}</td><td>{item.eliminadoEn ? new Date(item.eliminadoEn).toLocaleDateString('es-CL') : '—'}</td>
          <td><button type="button" className="adminRecursoBtn" disabled={ocupado} onClick={() => setConfirmar(item)}>Restaurar</button></td>
        </tr>)}</tbody>
      </table></div>}
      {pagina && pagina.totalPages > 1 && <nav className="adminRecursoPaginacion" aria-label="Paginación de papelera">
        <button type="button" disabled={numero === 0} onClick={() => setNumero(n => n - 1)}>Anterior</button>
        <span>Página {numero + 1} de {pagina.totalPages}</span>
        <button type="button" disabled={numero + 1 >= pagina.totalPages} onClick={() => setNumero(n => n + 1)}>Siguiente</button>
      </nav>}
    </div>
    {confirmar && <AdminModal titulo="Restaurar recurso" onCerrar={() => setConfirmar(null)}>
      <p>¿Restaurar «{confirmar.nombre}» como borrador?</p>
      {error && <p role="alert">{error}</p>}
      <div className="adminRecursoAcciones"><button type="button" onClick={() => setConfirmar(null)}>Cancelar</button><button type="button" className="adminRecursoBtn principal" disabled={ocupado} onClick={() => void restaurar()}>Restaurar</button></div>
    </AdminModal>}
  </section>
}
