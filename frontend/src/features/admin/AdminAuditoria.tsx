import { useEffect, useState } from 'react'
import { api, type AdminAuditoriaItem, type Pagina } from '../../lib/api'
import { textoError } from '../../lib/errores'
import { ModalAccesible } from '../../components/ModalAccesible'
import { SelectorBuscable } from '../../components/SelectorBuscable'
import { SelectorFechaHora, validarSegmentosFechaHora, type FechaHoraSegmentos } from '../../components/SelectorFechaHora'
import { FechaEliminacion, PaginacionPapelera } from '../../components/PapeleraPresentacion'
import { IconoLupaPapelera } from '../../components/PapeleraAcciones'
import { AdminEncabezado } from './AdminEncabezado'
import { ETIQUETA_ACCION, ETIQUETA_ESTADO_GENERAL, ETIQUETA_RECURSO, formatearFechaHora, limpiarNombrePersona, limpiarTextoAuditoria } from './formatoAdmin'
import '../docente/papelera-cursos.css'

const FECHA_VACIA: FechaHoraSegmentos = { dia: '', mes: '', anio: '', hora: '12', minuto: '00', periodo: 'AM' }
const TIPOS = [
  { valor: 'SOLICITUD_DOCENTE', etiqueta: 'Solicitudes docentes' },
  { valor: 'ACTIVIDAD_GENERAL', etiqueta: 'Actividades educativas' },
  { valor: 'VIDEO_GENERAL', etiqueta: 'Videos educativos' },
  { valor: 'CUENTA_ADMIN', etiqueta: 'Cuenta administrativa' },
  { valor: 'PAPELERA_CURSO', etiqueta: 'Mantenimiento de cursos' },
]

function fechaFiltro(valor: FechaHoraSegmentos, finalDia: boolean): string | null {
  if (!valor.dia && !valor.mes && !valor.anio) return null
  const resultado = validarSegmentosFechaHora({ ...valor, hora: finalDia ? '11' : '12', minuto: finalDia ? '59' : '00', periodo: finalDia ? 'PM' : 'AM' })
  if (!resultado.valida) return null
  return new Date(Date.parse(resultado.iso) + (finalDia ? 59_999 : 0)).toISOString()
}

function fechaIncompleta(valor: FechaHoraSegmentos) {
  return Boolean(valor.dia || valor.mes || valor.anio) && !fechaFiltro(valor, false)
}

function etiquetaCodigo(codigo: string | null | undefined, mapa: Record<string, string>): string {
  if (!codigo) return '—'
  if (mapa[codigo]) return mapa[codigo]
  const palabras = codigo.toLowerCase().replaceAll('_', ' ')
  return palabras.charAt(0).toUpperCase() + palabras.slice(1)
}

function accion(ev: AdminAuditoriaItem) {
  if (ev.accion === 'VIDEO_PURGADO') return ev.actorSistema ? 'Eliminación automática de video' : 'Eliminación permanente de video'
  return etiquetaCodigo(ev.accion, ETIQUETA_ACCION)
}

function actor(ev: AdminAuditoriaItem) {
  if (ev.actorNombre) return limpiarNombrePersona(ev.actorNombre)
  if (ev.actorSistema === 'SCHEDULER_D18' || ev.actorSistema === 'Sistema') return 'Sistema'
  return ev.actorSistema ? etiquetaCodigo(ev.actorSistema, {}) : 'Sistema'
}

function recurso(ev: AdminAuditoriaItem) {
  return limpiarTextoAuditoria(ev.recursoNombre) || ETIQUETA_RECURSO[ev.recursoTipo] || etiquetaCodigo(ev.recursoTipo, {})
}

function estado(codigo: string | null) {
  return codigo ? ETIQUETA_ESTADO_GENERAL[codigo] ?? { texto: etiquetaCodigo(codigo, {}), clase: 'neutro' } : null
}

function estadoPosterior(ev: AdminAuditoriaItem) {
  if (ev.estadoNuevo) return estado(ev.estadoNuevo)
  if (ev.accion === 'VIDEO_PURGADO' || ev.accion === 'ACTIVIDAD_PURGADA') return estado('PURGADO')
  return null
}

function observacion(ev: AdminAuditoriaItem) {
  const texto = limpiarTextoAuditoria(ev.observacion)
  return texto.startsWith('{') || texto.startsWith('[') ? '' : texto
}

export function AdminAuditoria() {
  const [pagina, setPagina] = useState<Pagina<AdminAuditoriaItem> | null>(null)
  const [busqueda, setBusqueda] = useState('')
  const [busquedaAplicada, setBusquedaAplicada] = useState('')
  const [accionFiltro, setAccionFiltro] = useState('')
  const [tipoFiltro, setTipoFiltro] = useState('')
  const [desde, setDesde] = useState<FechaHoraSegmentos>(FECHA_VACIA)
  const [hasta, setHasta] = useState<FechaHoraSegmentos>(FECHA_VACIA)
  const [numeroPagina, setNumeroPagina] = useState(0)
  const [claveCargada, setClaveCargada] = useState('')
  const [error, setError] = useState('')
  const [detalle, setDetalle] = useState<AdminAuditoriaItem | null>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => { setBusquedaAplicada(busqueda.trim()); setNumeroPagina(0) }, 260)
    return () => window.clearTimeout(timer)
  }, [busqueda])

  const desdeIso = fechaFiltro(desde, false)
  const hastaIso = fechaFiltro(hasta, true)
  const errorFecha = fechaIncompleta(desde) || fechaIncompleta(hasta)
    ? 'Completa una fecha válida en formato DD/MM/AAAA.'
    : desdeIso && hastaIso && desdeIso > hastaIso ? 'La fecha Desde debe ser anterior a Hasta.' : ''
  const params = new URLSearchParams({ page: String(numeroPagina), size: '5' })
  if (busquedaAplicada) params.set('q', busquedaAplicada)
  if (accionFiltro) params.set('accion', accionFiltro)
  if (tipoFiltro) params.set('recursoTipo', tipoFiltro)
  if (desdeIso) params.set('desde', desdeIso)
  if (hastaIso) params.set('hasta', hastaIso)
  const consulta = params.toString()
  const cargando = claveCargada !== consulta

  useEffect(() => {
    if (errorFecha) return
    let vigente = true
    api<Pagina<AdminAuditoriaItem>>(`/api/admin/auditoria?${consulta}`)
      .then(datos => {
        if (!vigente) return
        if (datos.totalPages > 0 && datos.page >= datos.totalPages) setNumeroPagina(datos.totalPages - 1)
        else setPagina(datos)
        setError('')
      })
      .catch(fallo => { if (vigente) setError(textoError(fallo, 'No se pudo consultar la auditoría.')) })
      .finally(() => { if (vigente) setClaveCargada(consulta) })
    return () => { vigente = false }
  }, [consulta, errorFecha])

  function limpiarFiltros() {
    setBusqueda(''); setBusquedaAplicada(''); setAccionFiltro(''); setTipoFiltro('')
    setDesde(FECHA_VACIA); setHasta(FECHA_VACIA); setNumeroPagina(0)
  }

  const hayFiltros = Boolean(busqueda || accionFiltro || tipoFiltro || desdeIso || hastaIso)
  const acciones = Object.entries(ETIQUETA_ACCION)
    .filter(([valor]) => valor !== 'ENVIADO_PAPELERA' && valor !== 'RESTAURADO')
    .map(([valor, etiqueta]) => ({ valor, etiqueta }))

  return <section className="adminSeccion adminAuditoriaVista papVista" aria-label="Auditoría administrativa">
    <AdminEncabezado titulo="Auditoría" />
    <div className="adminFiltrosAuditoria" role="search" aria-label="Filtros de auditoría">
      <div className="papCampoFiltro adminAuditoriaBuscar"><span>Buscar</span><div className="papBuscadorWrap"><span className="papBuscadorIcono" aria-hidden="true"><IconoLupaPapelera /></span><input type="search" className="papInput" aria-label="Buscar en auditoría" placeholder="Buscar actor, recurso u observación..." value={busqueda} onChange={e => setBusqueda(e.target.value)} /></div></div>
      <div className="papCampoFiltro"><span>Tipo de recurso</span><SelectorBuscable valor={tipoFiltro} etiquetaVacia="Todos" ariaLabel="Filtrar por tipo de recurso" buscable={false} opciones={TIPOS} onChange={valor => { setTipoFiltro(valor); setNumeroPagina(0) }} /></div>
      <div className="papCampoFiltro"><span>Acción</span><SelectorBuscable valor={accionFiltro} etiquetaVacia="Todas" ariaLabel="Filtrar por acción" opciones={acciones} onChange={valor => { setAccionFiltro(valor); setNumeroPagina(0) }} /></div>
      <div className="adminAuditoriaFecha"><SelectorFechaHora valor={desde} soloFecha etiquetaFecha="Desde" onChange={valor => { setDesde(valor); setNumeroPagina(0) }} /></div>
      <div className="adminAuditoriaFecha"><SelectorFechaHora valor={hasta} soloFecha etiquetaFecha="Hasta" onChange={valor => { setHasta(valor); setNumeroPagina(0) }} /></div>
      {hayFiltros && <button type="button" className="adminBtn secundario compacto" onClick={limpiarFiltros}>Limpiar</button>}
    </div>
    {errorFecha && <p className="adminAlerta error" role="alert">{errorFecha}</p>}
    {error && <p className="adminAlerta error" role="alert">{error}</p>}
    {cargando && !pagina && !errorFecha && <p className="axCargaDiferida" role="status">Cargando registros de auditoría…</p>}
    {pagina && pagina.items.length === 0 && !cargando && !error && !errorFecha && <div className="adminVacio"><h2>Sin registros de auditoría</h2><p>{hayFiltros ? 'No existen eventos que coincidan con los filtros aplicados.' : 'Los eventos administrativos aparecerán aquí.'}</p></div>}
    {pagina && pagina.items.length > 0 && <div className="adminTablaWrap"><table className="adminTabla">
      <thead><tr><th>Fecha y hora</th><th>Actor</th><th>Acción</th><th>Recurso</th><th>Estado</th><th>Acciones</th></tr></thead>
      <tbody>{pagina.items.map(ev => {
        const posterior = estadoPosterior(ev)
        return <tr key={`${ev.origenRegistro}-${ev.id}`}>
        <td data-etiqueta="Fecha y hora"><FechaEliminacion valor={ev.ocurridoEn} /></td>
        <td data-etiqueta="Actor">{actor(ev)}</td>
        <td data-etiqueta="Acción">{accion(ev)}</td>
        <td data-etiqueta="Recurso"><div className="adminCeldaPrincipal"><strong>{recurso(ev)}</strong><small>{ETIQUETA_RECURSO[ev.recursoTipo] ?? etiquetaCodigo(ev.recursoTipo, {})}</small></div></td>
        <td data-etiqueta="Estado">{posterior ? <span className={`adminBadge ${posterior.clase}`}>{posterior.texto}</span> : '—'}</td>
        <td data-etiqueta="Acciones"><button type="button" className="adminBtn secundario compacto" onClick={() => setDetalle(ev)}>Ver detalle</button></td>
      </tr>})}</tbody>
    </table></div>}
    {pagina && <PaginacionPapelera pagina={pagina.page} totalPaginas={pagina.totalPages} onPagina={setNumeroPagina} />}
    <ModalAccesible abierto={detalle !== null} onCerrar={() => setDetalle(null)} titulo="Detalle de auditoría" pie={<button type="button" className="adminBtn secundario" onClick={() => setDetalle(null)}>Cerrar</button>}>
      {detalle && <dl className="adminDetalleDl adminAuditoriaDetalle">
        <div><dt>Operación realizada</dt><dd>{accion(detalle)}</dd></div>
        <div><dt>Recurso afectado</dt><dd>{recurso(detalle)}</dd></div>
        <div><dt>Responsable autorizado</dt><dd>{actor(detalle)}</dd></div>
        <div><dt>Fecha y hora</dt><dd>{formatearFechaHora(detalle.ocurridoEn)}</dd></div>
        {detalle.estadoAnterior && <div><dt>Estado anterior</dt><dd>{estado(detalle.estadoAnterior)?.texto}</dd></div>}
        {estadoPosterior(detalle) && <div><dt>Estado posterior</dt><dd>{estadoPosterior(detalle)?.texto}</dd></div>}
        {observacion(detalle) && <div className="ancho"><dt>Observación</dt><dd>{observacion(detalle)}</dd></div>}
      </dl>}
    </ModalAccesible>
  </section>
}
