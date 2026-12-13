import { useEffect, useRef, useState, type Dispatch, type FormEvent, type SetStateAction } from 'react'
import { api, ApiError, type AdminCatalogo } from '../../lib/api'
import { textoError } from '../../lib/errores'
import { modulosAnatomicos, moduloAnatomico, modeloAnatomicoUtilizable } from '../catalogo/modulosAnatomicos'
import { AdminEncabezado } from './AdminEncabezado'
import { useNotificaciones } from '../../components/Notificaciones'
import { ModalAccesible } from '../../components/ModalAccesible'
import type { EnfermedadOcular } from '../explorador/educacion'
import { FuentesContenidoAnatomico } from '../explorador/FuentesContenidoAnatomico'
import { IconoAdvertencia, RevisionEstructuras } from './RevisionEstructuras'
import { RecursosModeloResumen } from './RecursosModeloResumen'
import { aplicarSugerencia, consultarSugerencia, enfermedadesSugeridas, guardarContenido, hayCambios, type DetalleEducativo, type ModeloEducativo, type PropuestaEstructura, type Sugerencia, type TemaEncontrado } from './autocompletadoEstructuras'
import './admin-catalogo.css'

type Unidad = AdminCatalogo['unidades'][number]
type Modelo = Unidad['modelos'][number]
type BusquedaEnfermedades = { resultados: TemaEncontrado[]; relacionados: TemaEncontrado[]; errorExterno: boolean }
const moduloDe = (unidad: Unidad) => moduloAnatomico(unidad.slug, unidad.nombre)

export function AdminCatalogo({ ruta = '/admin/catalogo', ir = () => {} }: { ruta?: string; ir?: (ruta: string) => void }) {
  const [catalogo, setCatalogo] = useState<AdminCatalogo | null>(null)
  const [error, setError] = useState('')
  const [propuestas, setPropuestas] = useState<PropuestaEstructura[]>([])
  const [paginaRevision, setPaginaRevision] = useState(0)
  const [destinoRevision, setDestinoRevision] = useState<string | null>(null)
  useEffect(() => {
    let vigente = true
    api<AdminCatalogo>('/api/admin/catalogo').then(datos => { if (vigente) setCatalogo(datos) })
      .catch(fallo => { if (vigente) setError(textoError(fallo, 'No se pudo cargar el catálogo anatómico.')) })
    return () => { vigente = false }
  }, [])
  const estructuraRuta = /^\/admin\/catalogo\/([0-9a-f-]{36})\/estructuras\/([0-9a-f-]{36})$/.exec(ruta)
  const modeloId = estructuraRuta?.[1] ?? /^\/admin\/catalogo\/([0-9a-f-]{36})$/.exec(ruta)?.[1]
  const seleccionado = catalogo?.unidades.flatMap(unidad => unidad.modelos.map(modelo => ({ unidad, modelo }))).find(item => item.modelo.id === modeloId)
  const estructuraSeleccionada = seleccionado?.modelo.estructuras.find(item => item.id === estructuraRuta?.[2])
  useEffect(() => {
    const estructuraActual = /^\/admin\/catalogo\/([0-9a-f-]{36})\/estructuras\/([0-9a-f-]{36})$/.exec(ruta)
    if (!estructuraActual || !propuestas.length) return
    const proteger = (evento: Event) => {
      const destino = (evento as CustomEvent<string>).detail || ''
      if (destino === `/admin/catalogo/${estructuraActual[1]}`) return
      evento.preventDefault()
      setDestinoRevision(destino)
    }
    window.addEventListener('anatomix:antes-navegar-admin', proteger)
    const descargar = (evento: BeforeUnloadEvent) => evento.preventDefault()
    window.addEventListener('beforeunload', descargar)
    return () => { window.removeEventListener('anatomix:antes-navegar-admin', proteger); window.removeEventListener('beforeunload', descargar) }
  }, [ruta, propuestas.length])
  if (estructuraRuta) return <section className="adminSeccion"><AdminEncabezado titulo={estructuraSeleccionada?.nombre ?? 'Estructura anatómica'} descripcion={seleccionado?.unidad.nombre} accion={<button type="button" className="adminRecursoBtn" onClick={() => ir(`/admin/catalogo/${modeloId}`)}>← Volver</button>} />
    {error && <p role="alert">{error}</p>}{!catalogo && !error && <p role="status">Cargando catálogo…</p>}
    {seleccionado && estructuraSeleccionada && <EditorEstructura key={estructuraRuta[2]} estructuraId={estructuraRuta[2]} modeloId={modeloId!} borrador={propuestas.find(item => item.actual.estructuraId === estructuraRuta[2])} onRevisar={propuestas.some(item => item.actual.estructuraId === estructuraRuta[2]) ? propuesta => {
      setPropuestas(actuales => actuales.map(actual => actual.actual.estructuraId === propuesta.actual.estructuraId ? { ...propuesta, aprobada: actual.aprobada } : actual))
      ir(`/admin/catalogo/${modeloId}`)
    } : undefined} />}
    <ModalAccesible abierto={destinoRevision !== null} onCerrar={() => setDestinoRevision(null)} titulo="Salir de la revisión" icono={<IconoAdvertencia />} tamano="compacto" claseAdicional="adminCatalogoModalAdvertencia" pie={<><button type="button" className="adminRecursoBtn" onClick={() => setDestinoRevision(null)}>Continuar revisión</button><button type="button" className="adminRecursoBtn adminCatalogoBtnPeligro" onClick={() => { const destino = destinoRevision; setPropuestas([]); setPaginaRevision(0); setDestinoRevision(null); if (destino) window.dispatchEvent(new CustomEvent('anatomix:navegar-admin-confirmado', { detail: destino })) }}>Descartar y salir</button></>}><p>Se perderán las sugerencias pendientes. El contenido guardado no cambiará.</p></ModalAccesible>
    {catalogo && (!seleccionado || !seleccionado.modelo.estructuras.some(item => item.id === estructuraRuta[2])) && <p role="alert">Estructura no disponible.</p>}
  </section>
  if (modeloId) return <section className="adminSeccion">
    <AdminEncabezado titulo="Detalle anatómico" accion={<button type="button" className="adminRecursoBtn" onClick={() => ir('/admin/catalogo')}>← Volver</button>} />
    {error && <p role="alert">{error}</p>}{!catalogo && !error && <p role="status">Cargando catálogo…</p>}
    {catalogo && !seleccionado && <p>Modelo no disponible.</p>}
    {seleccionado && <DetalleModelo unidad={seleccionado.unidad} modelo={seleccionado.modelo} ir={ir} propuestas={propuestas} setPropuestas={setPropuestas} paginaRevision={paginaRevision} setPaginaRevision={setPaginaRevision} />}
  </section>
  return <section className="adminSeccion"><AdminEncabezado titulo="Catálogo anatómico" />
    {error && <p role="alert">{error}</p>}{!catalogo && !error && <p role="status">Cargando catálogo…</p>}
    {catalogo && <div className="adminCatalogoTarjetas">{modulosAnatomicos.map(modulo => {
      const unidad = catalogo.unidades.find(item => moduloDe(item)?.organo === modulo.organo)
      const modelo = unidad?.modelos.find(item => modeloAnatomicoUtilizable(item.estado))
      const disponible = unidad?.estado === 'DISPONIBLE' && !!modelo
      return <article className={`adminCatalogoTarjeta${disponible ? ' disponible' : ''}`} key={modulo.organo}>
        <img src={modulo.imagen} alt="" width={modulo.ancho} height={modulo.alto} /><h2>{modulo.nombre}</h2>{!disponible && <span className="adminCatalogoProximo">Próximamente</span>}
        {disponible && <button type="button" className="adminRecursoBtn principal" onClick={() => ir(`/admin/catalogo/${modelo.id}`)}>Ver detalles <span aria-hidden="true">→</span></button>}
      </article>
    })}</div>}
  </section>
}

function DetalleModelo({ unidad, modelo, ir, propuestas, setPropuestas, paginaRevision, setPaginaRevision }: { unidad: Unidad; modelo: Modelo; ir: (ruta: string) => void; propuestas: PropuestaEstructura[]; setPropuestas: Dispatch<SetStateAction<PropuestaEstructura[]>>; paginaRevision: number; setPaginaRevision: Dispatch<SetStateAction<number>> }) {
  const modulo = moduloDe(unidad)
  const [educacion, setEducacion] = useState<ModeloEducativo | null>(null)
  const [errorEducacion, setErrorEducacion] = useState('')
  const [procesando, setProcesando] = useState(false)
  const [estructurasAbiertas, setEstructurasAbiertas] = useState(propuestas.length > 0)
  useEffect(() => {
    let vigente = true
    api<ModeloEducativo>(`/api/anatomia/modelos/${modelo.id}/educacion`)
      .then(datos => { if (vigente) setEducacion(datos) })
      .catch(fallo => { if (vigente) setErrorEducacion(textoError(fallo, 'No se pudo consultar el contenido educativo.')) })
    return () => { vigente = false }
  }, [modelo.id])
  return <div className="adminCatalogoDetalle">
    <div className="adminCatalogoIdentidad">{modulo && <img src={modulo.imagen} alt="" width={modulo.ancho} height={modulo.alto} />}<div><h2>{unidad.nombre}</h2></div></div>
    <details open={estructurasAbiertas} onToggle={evento => setEstructurasAbiertas(evento.currentTarget.open)}><summary><span className="adminCatalogoIcono" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m12 2 9 5-9 5-9-5 9-5Zm-9 10 9 5 9-5M3 17l9 5 9-5"/></svg></span><span>Estructuras anatómicas</span><span className="adminCatalogoContador">{modelo.estructuras.length}</span><span className="adminCatalogoChevron" aria-hidden="true">⌄</span></summary>
      {errorEducacion && <p role="alert">{errorEducacion} <button type="button" onClick={() => { setErrorEducacion(''); api<ModeloEducativo>(`/api/anatomia/modelos/${modelo.id}/educacion`).then(setEducacion).catch(fallo => setErrorEducacion(textoError(fallo, 'No se pudo consultar el contenido educativo.'))) }}>Reintentar</button></p>}
      {!educacion && !errorEducacion && <p role="status">Cargando contenido educativo…</p>}
      {educacion && <><RevisionEstructuras modelo={modelo} educacion={educacion} propuestas={propuestas} setPropuestas={setPropuestas} pagina={paginaRevision} setPagina={setPaginaRevision} onProcesando={setProcesando} onRevisar={id => ir(`/admin/catalogo/${modelo.id}/estructuras/${id}`)} onGuardado={() => {
        api<ModeloEducativo>(`/api/anatomia/modelos/${modelo.id}/educacion`, { redirigirEn500: false }).then(setEducacion).catch(fallo => setErrorEducacion(textoError(fallo, 'No se pudo actualizar el contenido.')))
      }} />
      {propuestas.length === 0 && <ul className="adminCatalogoEstructuras">{modelo.estructuras.map(estructura => <li key={estructura.id}><button type="button" className="adminCatalogoEstructuraBtn" disabled={procesando} onClick={() => ir(`/admin/catalogo/${modelo.id}/estructuras/${estructura.id}`)}>{estructura.nombre}<span aria-hidden="true">›</span></button></li>)}</ul>}</>}
    </details>
    <RecursosModeloResumen tipo="actividades" modeloId={modelo.id} ir={ir} />
    <RecursosModeloResumen tipo="videos" modeloId={modelo.id} ir={ir} />
    <details className="adminModelo3d"><summary><span className="adminCatalogoIcono" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m12 2 9 5v10l-9 5-9-5V7l9-5Zm0 10 9-5M12 12 3 7m9 5v10"/></svg></span><span>Modelo 3D</span><span className="adminCatalogoChevron" aria-hidden="true">⌄</span></summary>
      <div className="adminModelo3dContenido">
        <div className="adminModelo3dFicha">
          {modulo && <img src={modulo.imagen} alt="" width={modulo.ancho} height={modulo.alto} />}
          <div className="adminModelo3dDatos"><h3>{unidad.nombre}</h3></div>
          <button type="button" className="adminRecursoBtn principal adminModelo3dExplorar" disabled={!modulo?.disponible} onClick={() => ir(`/admin/catalogo/${modelo.id}/explorar`)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 2 3 7v10l9 5 9-5V7l-9-5Z"/><path d="m3 7 9 5 9-5m0 5v10"/></svg>Ver modelo 3D</button>
        </div>
      </div>
    </details>
  </div>
}

function EditorEstructura({ estructuraId, modeloId, borrador, onRevisar }: { estructuraId: string; modeloId: string; borrador?: PropuestaEstructura; onRevisar?: (propuesta: PropuestaEstructura) => void }) {
  const { notificar } = useNotificaciones()
  const [detalle, setDetalle] = useState<DetalleEducativo | null>(borrador?.actual ?? null)
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [descripcion, setDescripcion] = useState(borrador?.contenido.descripcion ?? '')
  const [funcion, setFuncion] = useState(borrador?.contenido.funcion ?? '')
  const [datos, setDatos] = useState<string[]>(borrador?.contenido.datosClave ?? [])
  const [relacionadas, setRelacionadas] = useState<string[]>(borrador?.contenido.enfermedadesIds ?? [])
  const [enfermedades, setEnfermedades] = useState<Record<string, EnfermedadOcular>>(borrador?.enfermedades ?? {})
  const [termino, setTermino] = useState('')
  const [resultados, setResultados] = useState<TemaEncontrado[]>([])
  const [relacionados, setRelacionados] = useState<TemaEncontrado[]>([])
  const [abierto, setAbierto] = useState(false)
  const buscadorRef = useRef<HTMLDivElement>(null)
  const [buscando, setBuscando] = useState(false)
  const [errorBusqueda, setErrorBusqueda] = useState('')
  const [revision, setRevision] = useState<TemaEncontrado | null>(null)
  const [autocompletando, setAutocompletando] = useState(false)
  const [confirmarAutocompletado, setConfirmarAutocompletado] = useState(false)
  const [sugerencia, setSugerencia] = useState<Sugerencia | null>(borrador?.sugerencia ?? null)
  const [confirmarSalida, setConfirmarSalida] = useState(false)
  const destinoSalida = useRef<string | null>(null)
  const solicitudAutocompletado = useRef<AbortController | null>(null)
  useEffect(() => () => solicitudAutocompletado.current?.abort(), [])
  useEffect(() => {
    const cerrarFuera = (evento: PointerEvent) => { if (!buscadorRef.current?.contains(evento.target as Node)) setAbierto(false) }
    const cerrarEscape = (evento: KeyboardEvent) => { if (evento.key === 'Escape') setAbierto(false) }
    document.addEventListener('pointerdown', cerrarFuera)
    document.addEventListener('keydown', cerrarEscape)
    return () => { document.removeEventListener('pointerdown', cerrarFuera); document.removeEventListener('keydown', cerrarEscape) }
  }, [])
  useEffect(() => {
    if (borrador) return
    let vigente = true
    api<ModeloEducativo>(`/api/anatomia/modelos/${modeloId}/educacion`).then(valor => { if (vigente) setEnfermedades(valor.enfermedades) })
      .catch(fallo => { if (vigente) setError(textoError(fallo, 'No se pudieron cargar las enfermedades.')) })
    api<DetalleEducativo>(`/api/admin/catalogo/estructuras/${estructuraId}/educacion`).then(valor => {
      if (!vigente) return
      setDetalle(valor); setDescripcion(valor.contenido.descripcion)
      setFuncion(valor.contenido.funcion); setDatos(valor.contenido.datosClave); setRelacionadas(valor.contenido.enfermedadesIds)
    }).catch(fallo => { if (vigente) setError(textoError(fallo, 'No se pudo cargar la estructura.')) })
    return () => { vigente = false }
  }, [estructuraId, modeloId, borrador])
  useEffect(() => {
    const consulta = termino.trim()
    if (consulta.length < 3) return
    let vigente = true
    const espera = window.setTimeout(() => {
      setBuscando(true)
      api<BusquedaEnfermedades>(`/api/admin/catalogo/enfermedades/buscar?q=${encodeURIComponent(consulta)}`)
        .then(datos => { if (vigente) { setResultados(datos.resultados); setRelacionados(datos.relacionados ?? []); setErrorBusqueda(datos.errorExterno ? 'MedlinePlus no está disponible. Se muestran las coincidencias locales.' : '') } })
        .catch(fallo => { if (vigente) { setResultados(Object.values(enfermedades).filter(item => item.nombre.toLocaleLowerCase('es').includes(consulta.toLocaleLowerCase('es'))).map(item => ({ id: item.id, nombre: item.nombre, resumen: item.resumen, urlFuente: item.urlFuente ?? null, medlineplusId: null, externo: Boolean(item.urlFuente) }))); setRelacionados([]); setErrorBusqueda(textoError(fallo, 'No se pudo consultar MedlinePlus.')) } })
        .finally(() => { if (vigente) setBuscando(false) })
    }, 500)
    return () => { vigente = false; window.clearTimeout(espera) }
  }, [termino, enfermedades])
  const contenidoEditado = detalle && { ...detalle.contenido, descripcion, funcion, datosClave: datos, enfermedadesIds: relacionadas }
  const cambios = Boolean(detalle && contenidoEditado && hayCambios(detalle.contenido, contenidoEditado))
  const cambiosSinAplicar = Boolean(detalle && contenidoEditado && hayCambios(borrador?.contenido ?? detalle.contenido, contenidoEditado))
  useEffect(() => {
    if (!cambiosSinAplicar) return
    const antesDeSalir = (evento: BeforeUnloadEvent) => { evento.preventDefault() }
    const antesDeNavegar = (evento: Event) => {
      if (borrador && (evento as CustomEvent<string>).detail !== `/admin/catalogo/${modeloId}`) return
      evento.preventDefault()
      if (evento.type === 'anatomix:antes-navegar-admin') destinoSalida.current = (evento as CustomEvent<string>).detail
      setConfirmarSalida(true)
    }
    window.addEventListener('beforeunload', antesDeSalir)
    window.addEventListener('anatomix:antes-navegar-admin', antesDeNavegar)
    window.addEventListener('anatomix:antes-cerrar-editor', antesDeNavegar)
    return () => {
      window.removeEventListener('beforeunload', antesDeSalir)
      window.removeEventListener('anatomix:antes-navegar-admin', antesDeNavegar)
      window.removeEventListener('anatomix:antes-cerrar-editor', antesDeNavegar)
    }
  }, [cambiosSinAplicar, borrador, modeloId])
  async function guardar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (!detalle || !contenidoEditado || (!cambios && !onRevisar) || guardando || autocompletando) return
    if (onRevisar && borrador && sugerencia) {
      onRevisar({ ...borrador, contenido: { ...contenidoEditado, datosClave: datos.map(linea => linea.trim()).filter(Boolean) }, sugerencia, enfermedades, aprobada: false })
      return
    }
    setError(''); setGuardando(true)
    try {
      const actualizado = await guardarContenido(detalle, contenidoEditado, sugerencia ?? undefined)
      setSugerencia(null)
      setDetalle(actualizado); setDescripcion(actualizado.contenido.descripcion); setFuncion(actualizado.contenido.funcion); setDatos(actualizado.contenido.datosClave); setRelacionadas(actualizado.contenido.enfermedadesIds); notificar({ tipo: 'exito', mensaje: 'Contenido educativo guardado.' })
      api<ModeloEducativo>(`/api/anatomia/modelos/${modeloId}/educacion`).then(modelo => setEnfermedades(modelo.enfermedades)).catch(() => {})
    } catch (fallo) { setError(textoError(fallo, 'No se pudo guardar el contenido educativo.')) }
    finally { setGuardando(false) }
  }
  async function autocompletar() {
    if (solicitudAutocompletado.current || guardando || !detalle) return
    setConfirmarAutocompletado(false)
    const solicitud = new AbortController()
    solicitudAutocompletado.current = solicitud
    setAutocompletando(true)
    try {
      const propuesta = await consultarSugerencia(estructuraId, solicitud.signal)
      if (solicitud.signal.aborted) return
      const actual = { ...detalle.contenido, descripcion, funcion, datosClave: datos, enfermedadesIds: relacionadas }
      const propuesto = aplicarSugerencia(actual, propuesta, enfermedades)
      const introduceCambios = hayCambios(actual, propuesto)
      setDescripcion(propuesto.descripcion); setFuncion(propuesto.funcion); setDatos(propuesto.datosClave); setRelacionadas(propuesto.enfermedadesIds)
      setEnfermedades(actual => ({ ...actual, ...enfermedadesSugeridas(propuesta) }))
      if (introduceCambios) setSugerencia(propuesta)
      notificar({ tipo: propuesta.avisos.length || !introduceCambios ? 'advertencia' : 'exito', mensaje: introduceCambios ? 'Revisa las sugerencias antes de guardar.' : 'Las sugerencias no introducen cambios.' })
    } catch (fallo) {
      if (!solicitud.signal.aborted) notificar({ tipo: fallo instanceof ApiError && fallo.status === 429 ? 'advertencia' : 'error', mensaje: textoError(fallo, 'No se pudo autocompletar. Puedes continuar la edición manual.') })
    } finally {
      if (!solicitud.signal.aborted) setAutocompletando(false)
      solicitudAutocompletado.current = null
    }
  }
  const filaResultado = (tema: TemaEncontrado) => <button type="button" key={tema.id} disabled={guardando || relacionadas.includes(tema.id)} onClick={() => { setRevision(tema); setAbierto(false) }}><span><strong>{tema.nombre}</strong><small>{tema.urlFuente?.includes('wikipedia.org') ? 'Wikipedia' : tema.externo ? 'MedlinePlus' : 'Ficha educativa'}</small></span><span className="adminCatalogoSeleccion" aria-hidden="true">{relacionadas.includes(tema.id) ? '✓' : '+'}</span></button>
  if (error && !detalle) return <p role="alert">{error}</p>
  if (!detalle) return <p role="status">Cargando estructura…</p>
  return <form className={`adminCatalogoEditor${borrador ? ' enRevision' : ''}`} onSubmit={guardar} aria-busy={guardando}>
    {!borrador && <div className="adminCatalogoAutocompletar"><button type="button" className="adminRecursoBtn" disabled={guardando || autocompletando} aria-busy={autocompletando} onClick={() => { if (descripcion.trim() || funcion.trim() || datos.some(dato => dato.trim())) setConfirmarAutocompletado(true); else void autocompletar() }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 20 12-12 4 4L8 24M14 4l1-3 1 3 3 1-3 1-1 3-1-3-3-1 3-1ZM4 9l1-2 1 2 2 1-2 1-1 2-1-2-2-1 2-1Z" /></svg>{autocompletando ? 'Consultando…' : 'Autocompletar'}</button></div>}
    <fieldset className="adminCatalogoCamposEducativos" disabled={guardando || autocompletando}>
    <label>Descripción<textarea value={descripcion} onChange={e => setDescripcion(e.target.value)} maxLength={2000} disabled={guardando} required /></label>
    <label>Función<textarea value={funcion} onChange={e => setFuncion(e.target.value)} maxLength={4000} disabled={guardando} required /></label>
    <div className="adminCatalogoDatos"><div className="adminCatalogoDatosCabecera"><span>Datos importantes</span><button type="button" className="adminRecursoBtn" disabled={guardando || datos.length >= 20} onClick={() => setDatos(actual => [...actual, ''])}><span aria-hidden="true">＋</span> Agregar dato</button></div>
      {datos.map((dato, indice) => <div className="adminCatalogoDato" key={indice}><textarea aria-label={`Dato importante ${indice + 1}`} value={dato} rows={Math.max(2, Math.ceil(dato.length / 55))} maxLength={1000} disabled={guardando} required onChange={e => setDatos(actual => actual.map((valor, posicion) => posicion === indice ? e.target.value : valor))} /><button type="button" className="adminCatalogoEliminarDato" aria-label={`Eliminar dato ${indice + 1}`} disabled={guardando} onClick={() => setDatos(actual => actual.filter((_, posicion) => posicion !== indice))}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v6m4-6v6" /></svg></button></div>)}
    </div>
    <div className="adminCatalogoEnfermedades"><label htmlFor="adminBuscarEnfermedad">Enfermedades relacionadas</label>
      {relacionadas.length > 0 && <div className="adminCatalogoEtiquetas">{relacionadas.map(id => <span className="adminCatalogoEtiqueta" key={id}>{enfermedades[id]?.nombre ?? id}<button type="button" aria-label={`Quitar ${enfermedades[id]?.nombre ?? id}`} disabled={guardando} onClick={() => setRelacionadas(actual => actual.filter(valor => valor !== id))}>×</button></span>)}</div>}
      <div ref={buscadorRef} className="adminCatalogoBuscador"><div className="adminCatalogoBuscar"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.5"/><path d="m16 16 5 5"/></svg><input id="adminBuscarEnfermedad" value={termino} onChange={e => { setTermino(e.target.value); setResultados([]); setRelacionados([]); setErrorBusqueda(''); setBuscando(e.target.value.trim().length >= 3); setAbierto(e.target.value.trim().length >= 3) }} onFocus={() => { if (termino.trim().length >= 3) setAbierto(true) }} placeholder="Buscar enfermedad..." maxLength={80} autoComplete="off" disabled={guardando} aria-expanded={abierto} aria-controls="adminResultadosEnfermedades" />{termino && <button type="button" className="adminCatalogoLimpiar" aria-label="Limpiar búsqueda" onClick={() => { setTermino(''); setResultados([]); setRelacionados([]); setErrorBusqueda(''); setBuscando(false); setAbierto(false) }}>×</button>}</div>
      {abierto && termino.trim().length >= 3 && <div id="adminResultadosEnfermedades" className="adminCatalogoResultados" role="status" aria-live="polite">{buscando && <p>Buscando enfermedades…</p>}{errorBusqueda && <p role="alert">{errorBusqueda}</p>}{!buscando && resultados.length === 0 && <p>No hay coincidencias directas.</p>}{!buscando && resultados.length > 0 && <><span className="adminCatalogoGrupo">Coincidencias directas</span>{resultados.map(filaResultado)}</>}{!buscando && relacionados.length > 0 && <><span className="adminCatalogoGrupo">Temas relacionados</span>{relacionados.map(filaResultado)}</>}</div>}</div>
      {Object.values(enfermedades).some(enfermedad => enfermedad.urlFuente) || resultados.some(tema => tema.externo) || relacionados.some(tema => tema.externo) ? <small>Información de <a href="https://medlineplus.gov/spanish/" target="_blank" rel="noopener noreferrer">MedlinePlus</a></small> : null}
    </div>
    </fieldset>
    <FuentesContenidoAnatomico fuentes={sugerencia?.fuentes ?? detalle.contenido.fuentes} />
    {error && <p role="alert">{error}</p>}
    <div className="adminCatalogoAcciones"><button type="submit" className="adminRecursoBtn principal" aria-busy={guardando} disabled={(!cambios && !onRevisar) || guardando || autocompletando}>{guardando ? 'Guardando…' : onRevisar ? 'Aplicar cambios' : 'Guardar cambios'}</button></div>
    <ModalAccesible abierto={confirmarSalida} onCerrar={() => setConfirmarSalida(false)} titulo="Cambios sin aplicar" icono={<IconoAdvertencia />} tamano="compacto" claseAdicional="adminCatalogoModalAdvertencia" pie={<><button type="button" className="adminRecursoBtn" onClick={() => setConfirmarSalida(false)}>Seguir editando</button><button type="button" className="adminRecursoBtn adminCatalogoBtnPeligro" onClick={() => { setConfirmarSalida(false); if (destinoSalida.current) window.dispatchEvent(new CustomEvent('anatomix:navegar-admin-confirmado', { detail: destinoSalida.current })); else window.dispatchEvent(new Event('anatomix:descartar-ajustes-editor')) }}>Descartar ajustes</button></>}><p>Los ajustes pendientes se perderán. El contenido guardado no cambiará.</p></ModalAccesible>
    <ModalAccesible abierto={confirmarAutocompletado} onCerrar={() => setConfirmarAutocompletado(false)} titulo="Autocompletar contenido" icono={<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m4 20 12-12 4 4L8 24M14 4l1-3 1 3 3 1-3 1-1 3-1-3-3-1 3-1Z" /></svg>} tamano="compacto" pie={<><button type="button" className="adminRecursoBtn" onClick={() => setConfirmarAutocompletado(false)}>Cancelar</button><button type="button" className="adminRecursoBtn principal" onClick={() => void autocompletar()}>Autocompletar</button></>}>
      <p><strong>{detalle.contenido.nombre}</strong></p>
      <p>Consultar sugerencias para revisar antes de guardar. Se conservarán los campos sin sugerencias y las enfermedades actuales.</p>
    </ModalAccesible>
    <ModalAccesible abierto={revision !== null} onCerrar={() => setRevision(null)} titulo={revision?.nombre} tamano="compacto" pie={<><button type="button" className="adminRecursoBtn" onClick={() => setRevision(null)}>Cancelar</button><button type="button" className="adminRecursoBtn principal" onClick={() => { if (!revision) return; setRelacionadas(actual => actual.includes(revision.id) ? actual : [...actual, revision.id]); setEnfermedades(actual => ({ ...actual, [revision.id]: { id: revision.id, nombre: revision.nombre, resumen: revision.resumen, urlFuente: revision.urlFuente ?? undefined } })); setRevision(null); setTermino(''); setAbierto(false) }}>Asociar enfermedad</button></>}>
      {revision?.resumen && <p>{revision.resumen}</p>}{revision?.urlFuente && <p>Fuente: <a href={revision.urlFuente} target="_blank" rel="noopener noreferrer">{revision.urlFuente.includes('wikipedia.org') ? 'Wikipedia' : 'MedlinePlus'} ↗</a></p>}
    </ModalAccesible>
  </form>
}
