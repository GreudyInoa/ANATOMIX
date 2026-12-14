import { useEffect, useState, type FormEvent } from 'react'
import { api, ApiError, type Apunte, type ApunteIn, type Pagina } from '../../lib/api'
import { textoError } from '../../lib/errores'
import { formatearFechaNumerica } from '../../lib/formato'
import { EditorEducativoVisual } from '../../components/EditorEducativoVisual'
import { IconoLupaPapelera, IconoPapelera, IconoRecursoPapelera } from '../../components/PapeleraAcciones'
import { ModalAccesible } from '../../components/ModalAccesible'
import { ModalCambiosSinGuardar } from '../../components/ModalCambiosSinGuardar'
import { useNotificaciones } from '../../components/Notificaciones'
import { AdminEncabezado } from '../admin/AdminEncabezado'
import { modulosAnatomicos } from '../catalogo/modulosAnatomicos'
import { leerBorradorApunteExplorador, limpiarBorradorApunteExplorador } from './borradorApunte'
import { extraerTextoPlanoApunte, sanitizarHtmlApunte } from './sanitizarHtmlApunte'
import iconoApuntes from '../../assets/docente/solicitud.svg'
import '../docente/biblioteca-actividades.css'
import '../docente/papelera-cursos.css'
import './mis-apuntes.css'

type Vista = 'inicio' | 'modulo' | 'todos' | 'editor' | 'papelera'
type Modulo = (typeof modulosAnatomicos)[number]
type Origen = { vista: Exclude<Vista, 'editor'>; modulo: Modulo | null }

const tituloModulo = (modulo: Modulo) => 'nombrePublico' in modulo ? modulo.nombrePublico : modulo.nombre

function ListaApuntes({ items, papelera, mostrarOrgano, onEditar, onEliminar, onRestaurar }: {
  items: Apunte[]
  papelera: boolean
  mostrarOrgano: boolean
  onEditar: (item: Apunte) => void
  onEliminar: (item: Apunte) => void
  onRestaurar: (item: Apunte) => void
}) {
  return <div className={papelera ? 'papTablaCard' : 'bibActTablaWrap'}>
    <div className="apTablaScroll">
      <table className={papelera ? 'papTabla apNotasTabla' : 'bibActTabla apNotasTabla'}>
        <caption className="bibActSoloLector">{papelera ? 'Apuntes eliminados' : 'Apuntes personales'}</caption>
        <thead><tr>
          <th scope="col">Título</th>
          {mostrarOrgano && <th scope="col">Órgano</th>}
          <th scope="col">{papelera ? 'Fecha de eliminación' : 'Fecha'}</th>
          <th scope="col" className="apTablaAcciones">Acciones</th>
        </tr></thead>
        <tbody>{items.map(item => <tr key={item.id}>
          <td data-label="Título">
            {papelera
              ? <strong>{item.titulo}</strong>
              : <button type="button" className="apTituloBtn" onClick={() => onEditar(item)}>{item.titulo}</button>}
          </td>
          {mostrarOrgano && <td data-label="Órgano">{item.categoriaAnatomica || 'Sin órgano'}</td>}
          <td data-label={papelera ? 'Fecha de eliminación' : 'Fecha'}><time dateTime={papelera ? item.eliminadoEn ?? undefined : item.actualizadoEn}>{formatearFechaNumerica(papelera ? item.eliminadoEn : item.actualizadoEn, '—')}</time></td>
          <td data-label="Acciones" className="apTablaAcciones">
            <div className="apIconosAccion">
              {papelera
                ? <button type="button" className="papBtnRestaurar" onClick={() => onRestaurar(item)} aria-label={`Restaurar ${item.titulo}`} title="Restaurar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></svg></button>
                : <>
                  <button type="button" className="papBtnRestaurar" onClick={() => onEditar(item)} aria-label={`Editar ${item.titulo}`} title="Editar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg></button>
                  <button type="button" className="papBtnRestaurar papBtnEliminar" onClick={() => onEliminar(item)} aria-label={`Enviar ${item.titulo} a la papelera`} title="Enviar a la papelera"><IconoPapelera /></button>
                </>}
            </div>
          </td>
        </tr>)}</tbody>
      </table>
    </div>
  </div>
}

export function MisApuntes({ ir }: { ir: (ruta: string) => void }) {
  const [borrador] = useState(() => leerBorradorApunteExplorador())
  const [vista, setVista] = useState<Vista>(borrador ? 'editor' : 'inicio')
  const [modulo, setModulo] = useState<Modulo | null>(() => modulosAnatomicos.find(item =>
    ('modeloId' in item && item.modeloId === borrador?.modeloId) || item.nombre === borrador?.categoriaAnatomica,
  ) ?? null)
  const [origen, setOrigen] = useState<Origen>(() => ({ vista: 'inicio', modulo: null }))
  const [busqueda, setBusqueda] = useState('')
  const [busquedaAplicada, setBusquedaAplicada] = useState('')
  const [filtro, setFiltro] = useState('')
  const [numero, setNumero] = useState(0)
  const [pagina, setPagina] = useState<Pagina<Apunte> | null>(null)
  const [cargando, setCargando] = useState(false)
  const [errorLista, setErrorLista] = useState('')
  const [recarga, setRecarga] = useState(0)
  const [titulo, setTitulo] = useState(borrador?.titulo ?? '')
  const [contenido, setContenido] = useState(sanitizarHtmlApunte(borrador?.contenido ?? ''))
  const [categoria, setCategoria] = useState(borrador?.categoriaAnatomica ?? '')
  const [estructuraId, setEstructuraId] = useState(borrador?.estructuraId ?? null)
  const [editado, setEditado] = useState<Apunte | null>(null)
  const [referenciaInicial, setReferenciaInicial] = useState({ titulo: '', contenido: '' })
  const [editorClave, setEditorClave] = useState(0)
  const [guardando, setGuardando] = useState(false)
  const [errorEditor, setErrorEditor] = useState('')
  const [salidaPendiente, setSalidaPendiente] = useState(false)
  const [eliminarPendiente, setEliminarPendiente] = useState<Apunte | null>(null)
  const [restaurarPendiente, setRestaurarPendiente] = useState<Apunte | null>(null)
  const [procesando, setProcesando] = useState(false)
  const { notificar } = useNotificaciones()

  useEffect(() => {
    if (borrador) limpiarBorradorApunteExplorador()
  }, [borrador])

  useEffect(() => {
    const espera = setTimeout(() => {
      setBusquedaAplicada(busqueda.trim())
      setNumero(0)
    }, 240)
    return () => clearTimeout(espera)
  }, [busqueda])

  useEffect(() => {
    if (vista !== 'modulo' && vista !== 'todos' && vista !== 'papelera') return
    const params = new URLSearchParams({ page: String(numero), size: '20', sort: 'actualizadoEn,desc', eliminados: String(vista === 'papelera') })
    if (busquedaAplicada) params.set('q', busquedaAplicada)
    if (vista === 'modulo' && modulo) params.set('categoria', modulo.nombre)
    if (vista === 'todos' && filtro) params.set('categoria', filtro)
    let vigente = true
    queueMicrotask(() => {
      if (vigente) {
        setCargando(true)
        setErrorLista('')
      }
    })
    api<Pagina<Apunte>>(`/api/me/apuntes?${params}`)
      .then(datos => {
        if (!vigente) return
        if (datos.totalPages > 0 && datos.page >= datos.totalPages) setNumero(datos.totalPages - 1)
        else setPagina(datos)
      })
      .catch(fallo => { if (vigente) setErrorLista(textoError(fallo)) })
      .finally(() => { if (vigente) setCargando(false) })
    return () => { vigente = false }
  }, [vista, modulo, numero, busquedaAplicada, filtro, recarga])

  const cambioValido = titulo.trim().length > 0 && extraerTextoPlanoApunte(contenido).length > 0
  const hayCambios = titulo.trim() !== referenciaInicial.titulo.trim() || sanitizarHtmlApunte(contenido) !== referenciaInicial.contenido

  useEffect(() => {
    if (vista !== 'editor' || !hayCambios) return
    const antesDeSalir = (evento: BeforeUnloadEvent) => { evento.preventDefault(); evento.returnValue = '' }
    window.addEventListener('beforeunload', antesDeSalir)
    return () => window.removeEventListener('beforeunload', antesDeSalir)
  }, [vista, hayCambios])

  function abrirVista(destino: Exclude<Vista, 'editor'>, siguienteModulo: Modulo | null = null) {
    setVista(destino)
    setModulo(siguienteModulo)
    setBusqueda('')
    setBusquedaAplicada('')
    setFiltro('')
    setNumero(0)
    setPagina(null)
  }

  function volver() {
    if (vista === 'editor') {
      if (hayCambios) setSalidaPendiente(true)
      else terminarEdicion()
      return
    }
    abrirVista('inicio')
  }

  function terminarEdicion() {
    setSalidaPendiente(false)
    if (borrador && origen.vista === 'inicio' && !editado) {
      ir('/explorador/ojo')
      return
    }
    setVista(origen.vista)
    setModulo(origen.modulo)
  }

  function nuevaNota() {
    setOrigen({ vista: vista as Origen['vista'], modulo })
    setEditado(null)
    setTitulo('')
    setContenido('')
    setCategoria(vista === 'modulo' ? modulo?.nombre ?? '' : '')
    setEstructuraId(null)
    setReferenciaInicial({ titulo: '', contenido: '' })
    setEditorClave(clave => clave + 1)
    setErrorEditor('')
    setVista('editor')
  }

  function editarNota(item: Apunte) {
    const html = sanitizarHtmlApunte(item.contenido)
    setOrigen({ vista: vista as Origen['vista'], modulo })
    setEditado(item)
    setTitulo(item.titulo)
    setContenido(html)
    setCategoria(item.categoriaAnatomica ?? '')
    setEstructuraId(item.estructuraId)
    setReferenciaInicial({ titulo: item.titulo, contenido: html })
    setEditorClave(clave => clave + 1)
    setErrorEditor('')
    setVista('editor')
  }

  async function guardar(evento: FormEvent) {
    evento.preventDefault()
    if (guardando || !cambioValido || !hayCambios) return
    setGuardando(true)
    setErrorEditor('')
    try {
      const datos: ApunteIn = {
        titulo: titulo.trim(),
        contenido: sanitizarHtmlApunte(contenido),
        categoriaAnatomica: categoria || null,
        estructuraId,
        version: editado?.version,
      }
      await api<Apunte>(editado ? `/api/me/apuntes/${editado.id}` : '/api/me/apuntes', {
        method: editado ? 'PUT' : 'POST',
        body: JSON.stringify(datos),
      })
      setReferenciaInicial({ titulo: titulo.trim(), contenido: datos.contenido })
      setRecarga(actual => actual + 1)
      notificar({ tipo: 'exito', mensaje: editado ? 'Cambios guardados.' : 'Nota guardada.' })
      terminarEdicion()
    } catch (fallo) {
      setErrorEditor(fallo instanceof ApiError && fallo.status === 409
        ? 'La nota cambió en otra sesión. Recarga y vuelve a guardar.'
        : textoError(fallo))
    } finally {
      setGuardando(false)
    }
  }

  async function eliminar() {
    if (!eliminarPendiente || procesando) return
    setProcesando(true)
    try {
      await api(`/api/me/apuntes/${eliminarPendiente.id}?version=${eliminarPendiente.version}`, { method: 'DELETE' })
      setEliminarPendiente(null)
      setRecarga(actual => actual + 1)
      notificar({ tipo: 'exito', mensaje: 'Nota enviada a la papelera.' })
    } catch (fallo) {
      setEliminarPendiente(null)
      notificar({ tipo: 'error', mensaje: textoError(fallo) })
    } finally {
      setProcesando(false)
    }
  }

  async function restaurar() {
    if (!restaurarPendiente || procesando) return
    setProcesando(true)
    try {
      await api(`/api/me/apuntes/${restaurarPendiente.id}/restaurar?version=${restaurarPendiente.version}`, { method: 'POST' })
      setRestaurarPendiente(null)
      setRecarga(actual => actual + 1)
      notificar({ tipo: 'exito', mensaje: 'Nota restaurada.' })
    } catch (fallo) {
      setRestaurarPendiente(null)
      notificar({ tipo: 'error', mensaje: textoError(fallo) })
    } finally {
      setProcesando(false)
    }
  }

  const esVistaNotas = vista === 'modulo' || vista === 'todos'
  const tieneFiltrosActivos = Boolean(busquedaAplicada) || (vista === 'todos' && Boolean(filtro))
  const sinApuntesEnAbsoluto = esVistaNotas && !cargando && !errorLista && pagina !== null && pagina.totalElements === 0 && !tieneFiltrosActivos

  const tituloVista = vista === 'inicio' ? 'Mis apuntes'
    : vista === 'modulo' ? (modulo ? tituloModulo(modulo) : 'Apuntes')
      : vista === 'todos' ? 'Todos los apuntes'
        : vista === 'papelera' ? 'Papelera'
          : editado ? 'Editar nota' : 'Nueva nota'

  const accionesCabecera = <div className="apHeaderDer">
    {vista !== 'inicio' && <button type="button" className="papBtnRestaurar apVolver" onClick={volver}><span aria-hidden="true">←</span> Volver</button>}
    {vista === 'inicio' && <>
      <button type="button" className="papBtnRestaurar" onClick={() => abrirVista('todos')}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 4h14v16H5zM8 8h8M8 12h8M8 16h5" /></svg>Todos los apuntes</button>
      <button type="button" className="papBtnRestaurar" onClick={() => abrirVista('papelera')}><IconoPapelera />Papelera</button>
    </>}
    {esVistaNotas && !sinApuntesEnAbsoluto && <button type="button" className="bibActNuevaBtn" onClick={nuevaNota}><span aria-hidden="true">+</span>Nueva nota</button>}
  </div>

  return <section className="apViewport apCuaderno" aria-label={tituloVista}>
    <div className="apCurvaDecorativa izq" aria-hidden="true" />
    <div className="apCurvaDecorativa der" aria-hidden="true" />
    <div className={`apContenedor${vista === 'editor' ? ' apContenedorEditor' : ''}${sinApuntesEnAbsoluto ? ' apContenedorVacio' : ''}`}>
      <AdminEncabezado titulo={tituloVista} descripcion={vista === 'editor' ? categoria || undefined : undefined} accion={accionesCabecera} />

      {vista === 'inicio' && <div className="apModulos">
        {modulosAnatomicos.map(item => <article className={`apModulo${item.disponible ? ' disponible' : ''}`} key={item.organo}>
          <img src={item.imagen} width={item.ancho} height={item.alto} alt="" />
          <h2>{tituloModulo(item)}</h2>
          {item.disponible
            ? <button type="button" className="bibActNuevaBtn" onClick={() => abrirVista('modulo', item)}>Ver apuntes <span aria-hidden="true">›</span></button>
            : <span className="apProximamente"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg> Próximamente</span>}
        </article>)}
      </div>}

      {(vista === 'modulo' || vista === 'todos' || vista === 'papelera') && <div className={`apListado papVista${sinApuntesEnAbsoluto ? ' apListadoVacio' : ''}`}>
        {!sinApuntesEnAbsoluto && <div className="apListadoFiltros" role="search">
          <div className="papBuscadorWrap"><span className="papBuscadorIcono" aria-hidden="true"><IconoLupaPapelera /></span><input type="search" className="papInput" aria-label="Buscar apuntes" placeholder="Buscar apuntes…" value={busqueda} onChange={evento => setBusqueda(evento.target.value)} /></div>
          {vista === 'todos' && <select className="papSelect" aria-label="Filtrar por órgano" value={filtro} onChange={evento => { setFiltro(evento.target.value); setNumero(0) }}>
            <option value="">Todos los órganos</option>
            {modulosAnatomicos.map(item => <option key={item.organo} value={item.nombre}>{item.nombre}</option>)}
            <option value="SIN_CATEGORIA">Sin órgano</option>
          </select>}
        </div>}
        {cargando && <p role="status">Cargando apuntes…</p>}
        {errorLista && <p role="alert" className="estErrorCampo">{errorLista} <button type="button" onClick={() => setRecarga(valor => valor + 1)}>Reintentar</button></p>}
        {sinApuntesEnAbsoluto && (
          <div className="apSinApuntesWrap">
            <div className="apSinApuntesCard">
              <div className="apSinApuntesIcono" aria-hidden="true">
                <img src={iconoApuntes} alt="" draggable="false" />
              </div>
              <h2>Aún no tienes apuntes</h2>
              <p>Crea tu primera nota para guardar información importante sobre este tema.</p>
              <button type="button" className="bibActNuevaBtn apSinApuntesBtn" onClick={nuevaNota}>
                <span aria-hidden="true">+</span>Nueva nota
              </button>
            </div>
          </div>
        )}
        {!sinApuntesEnAbsoluto && !cargando && !errorLista && pagina && (pagina.items.length
          ? <ListaApuntes items={pagina.items} papelera={vista === 'papelera'} mostrarOrgano={vista !== 'modulo'} onEditar={editarNota} onEliminar={setEliminarPendiente} onRestaurar={setRestaurarPendiente} />
          : <p className="apVacio">{vista === 'papelera' ? 'La papelera está vacía.' : 'No se encontraron apuntes con los filtros actuales.'}</p>)}
        {!cargando && !errorLista && pagina && pagina.totalPages > 1 && <nav className="apPagMini" aria-label="Páginas de apuntes">
          <button type="button" className="papPagBtn" disabled={numero === 0} onClick={() => setNumero(numero - 1)}>Anterior</button>
          <span>Página {numero + 1} de {pagina.totalPages}</span>
          <button type="button" className="papPagBtn" disabled={numero + 1 >= pagina.totalPages} onClick={() => setNumero(numero + 1)}>Siguiente</button>
        </nav>}
      </div>}

      {vista === 'editor' && <form className="apCuadernoEditor" onSubmit={guardar}>
        <div className="apCampo"><label htmlFor="apTitulo">Título</label>
          <input id="apTitulo" className="apInputTitulo" maxLength={200} placeholder="Escribe un título..." value={titulo} onChange={evento => setTitulo(evento.target.value)} /></div>
        <div className="apCampo"><label id="apContenidoLabel">Contenido</label>
          <EditorEducativoVisual key={editorClave} claveEdicion={String(editorClave)} valorHtml={contenido} onChange={setContenido} ariaLabelledBy="apContenidoLabel" placeholder="Escribe tu nota…" /></div>
        {errorEditor && <p role="alert" className="estErrorCampo">{errorEditor}</p>}
        <div className="apEditorAcciones">
          <button type="submit" className="bibActNuevaBtn" disabled={!cambioValido || !hayCambios || guardando} aria-busy={guardando}>
            {guardando ? 'Guardando…' : editado ? 'Guardar cambios' : 'Guardar nota'}
          </button>
        </div>
      </form>}
    </div>
    <ModalCambiosSinGuardar abierto={salidaPendiente} descripcion="Se perderán los cambios de esta nota." onContinuar={() => setSalidaPendiente(false)} onDescartar={terminarEdicion} />
    <ModalAccesible abierto={Boolean(eliminarPendiente)} onCerrar={() => setEliminarPendiente(null)} titulo="Enviar nota a la papelera" icono={<IconoPapelera />} cerrarBloqueado={procesando} claseAdicional="papModalConfirmacion papModalEliminar" pie={<>
      <button type="button" className="papModalBtn" onClick={() => setEliminarPendiente(null)} disabled={procesando}>Cancelar</button>
      <button type="button" className="papModalBtn peligro" onClick={() => void eliminar()} disabled={procesando} aria-busy={procesando}>Enviar a la papelera</button>
    </>}><p>Podrás recuperar este apunte desde la papelera.</p><div className="papModalRecurso"><IconoRecursoPapelera tipo="actividad" /><span><strong>{eliminarPendiente?.titulo}</strong><small>Apunte</small></span></div></ModalAccesible>
    <ModalAccesible abierto={Boolean(restaurarPendiente)} onCerrar={() => setRestaurarPendiente(null)} titulo="Restaurar nota" icono={<IconoRecursoPapelera tipo="actividad" />} cerrarBloqueado={procesando} claseAdicional="papModalConfirmacion papModalRestaurar" pie={<>
      <button type="button" className="papModalBtn" onClick={() => setRestaurarPendiente(null)} disabled={procesando}>Cancelar</button>
      <button type="button" className="papModalBtn principal" onClick={() => void restaurar()} disabled={procesando} aria-busy={procesando}>Confirmar restauración</button>
    </>}><p>La nota volverá a tus apuntes activos.</p><div className="papModalRecurso"><IconoRecursoPapelera tipo="actividad" /><span><strong>{restaurarPendiente?.titulo}</strong><small>Apunte</small></span></div></ModalAccesible>
  </section>
}
