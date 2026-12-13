import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { api, ApiError, type AdminCatalogo } from '../../lib/api'
import { textoError } from '../../lib/errores'
import { ModalAccesible } from '../../components/ModalAccesible'
import { useNotificaciones } from '../../components/Notificaciones'
import { aplicarSugerencia, consultarSugerencia, enfermedadesSugeridas, guardarContenido, hayCambios, type DetalleEducativo, type ModeloEducativo, type PropuestaEstructura } from './autocompletadoEstructuras'
import '../docente/biblioteca-actividades.css'
import './admin-usuarios.css'

type Modelo = AdminCatalogo['unidades'][number]['modelos'][number]
type Props = { modelo: Modelo; educacion: ModeloEducativo; propuestas: PropuestaEstructura[]; setPropuestas: Dispatch<SetStateAction<PropuestaEstructura[]>>; pagina: number; setPagina: Dispatch<SetStateAction<number>>; onGuardado: () => void; onProcesando: (valor: boolean) => void; onRevisar: (id: string) => void }

export function IconoAdvertencia() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10.3 3.8 1.9 18.2a2 2 0 0 0 1.7 3h16.8a2 2 0 0 0 1.7-3L13.7 3.8a2 2 0 0 0-3.4 0Z"/><path d="M12 9v5m0 3h.01"/></svg>
}

export function RevisionEstructuras({ modelo, educacion, propuestas, setPropuestas, pagina, setPagina, onGuardado, onProcesando, onRevisar }: Props) {
  const { notificar } = useNotificaciones()
  const [progreso, setProgreso] = useState<{ completadas: number; nombre: string } | null>(null)
  const [consultando, setConsultando] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [cancelarConsulta, setCancelarConsulta] = useState(false)
  const [cancelarRevision, setCancelarRevision] = useState(false)
  const [confirmarGuardado, setConfirmarGuardado] = useState(false)
  const [salida, setSalida] = useState<string | null>(null)
  const [fallos, setFallos] = useState<string[]>([])
  const seleccionarTodasRef = useRef<HTMLInputElement>(null)
  const solicitud = useRef<AbortController | null>(null)
  const generacion = useRef(0)
  const guardadoEnCurso = useRef(false)
  useEffect(() => () => solicitud.current?.abort(), [])
  useEffect(() => { setPagina(actual => Math.min(actual, Math.max(0, Math.ceil(propuestas.length / 5) - 1))) }, [propuestas.length, setPagina])
  useEffect(() => {
    if (!consultando && !guardando && !propuestas.length) return
    const navegar = (evento: Event) => {
      const destino = (evento as CustomEvent<string>).detail || ''
      if (propuestas.some(propuesta => destino.endsWith(`/estructuras/${propuesta.actual.estructuraId}`))) return
      evento.preventDefault()
      if (!guardadoEnCurso.current) setSalida(destino)
    }
    const descargar = (evento: BeforeUnloadEvent) => evento.preventDefault()
    window.addEventListener('anatomix:antes-navegar-admin', navegar)
    window.addEventListener('beforeunload', descargar)
    return () => { window.removeEventListener('anatomix:antes-navegar-admin', navegar); window.removeEventListener('beforeunload', descargar) }
  }, [consultando, guardando, propuestas])

  function descartar() {
    generacion.current++
    solicitud.current?.abort()
    solicitud.current = null
    setConsultando(false); onProcesando(false); setProgreso(null); setPropuestas([]); setPagina(0); setFallos([])
    setCancelarConsulta(false); setCancelarRevision(false)
  }

  async function iniciar() {
    if (solicitud.current || guardadoEnCurso.current || propuestas.length) return
    const control = new AbortController()
    const operacion = ++generacion.current
    solicitud.current = control
    setConsultando(true); onProcesando(true); setFallos([]); setProgreso({ completadas: 0, nombre: '' })
    try {
      for (const estructura of modelo.estructuras) {
        if (control.signal.aborted || operacion !== generacion.current) break
        setProgreso(actual => ({ completadas: actual?.completadas ?? 0, nombre: estructura.nombre }))
        try {
          const actual = await api<DetalleEducativo>(`/api/admin/catalogo/estructuras/${estructura.id}/educacion`, { signal: control.signal, redirigirEn500: false })
          if (control.signal.aborted || operacion !== generacion.current) break
          const sugerencia = await consultarSugerencia(estructura.id, control.signal, true)
          if (control.signal.aborted || operacion !== generacion.current) break
          const contenido = aplicarSugerencia(actual.contenido, sugerencia, educacion.enfermedades)
          if (hayCambios(actual.contenido, contenido)) setPropuestas(previas => [...previas, { actual, contenido, sugerencia, enfermedades: { ...educacion.enfermedades, ...enfermedadesSugeridas(sugerencia) }, aprobada: false }])
        } catch (error) {
          if (control.signal.aborted || operacion !== generacion.current) break
          setFallos(previas => [...previas, `${estructura.nombre}: ${textoError(error, 'No se pudo consultar.')}`])
          if (error instanceof ApiError && (error.status === 401 || error.status === 403)) break
        }
        if (control.signal.aborted || operacion !== generacion.current) break
        setProgreso(actual => ({ completadas: (actual?.completadas ?? 0) + 1, nombre: '' }))
      }
    } finally {
      if (operacion === generacion.current) { setProgreso(actual => actual && ({ ...actual, nombre: '' })); setConsultando(false); onProcesando(false); solicitud.current = null }
    }
  }

  async function guardarSeleccionadas() {
    if (guardadoEnCurso.current || solicitud.current) return
    const seleccionadas = propuestas.filter(propuesta => propuesta.aprobada && !propuesta.conflicto)
    if (!seleccionadas.length) return
    setConfirmarGuardado(false)
    guardadoEnCurso.current = true; setGuardando(true); onProcesando(true)
    const nombres: string[] = []
    try {
      for (const propuesta of seleccionadas) {
        try {
          await guardarContenido(propuesta.actual, propuesta.contenido, propuesta.sugerencia)
          nombres.push(propuesta.actual.contenido.nombre)
          setPropuestas(actuales => actuales.filter(actual => actual.actual.estructuraId !== propuesta.actual.estructuraId))
        } catch (error) {
          const conflicto = error instanceof ApiError && error.status === 409
          setPropuestas(actuales => actuales.map(actual => actual.actual.estructuraId === propuesta.actual.estructuraId ? { ...actual, aprobada: false, conflicto, error: textoError(error, 'No se pudo guardar.') } : actual))
          if (error instanceof ApiError && (error.status === 401 || error.status === 403)) break
        }
      }
      if (nombres.length) onGuardado()
      if (nombres.length === seleccionadas.length) {
        setPropuestas([]); setProgreso(null); setPagina(0); setFallos([])
        notificar({ tipo: 'exito', mensaje: 'Cambios guardados.' })
      } else notificar({ tipo: 'advertencia', mensaje: `Guardadas: ${nombres.length}. Quedan estructuras sin guardar.` })
    } finally { guardadoEnCurso.current = false; setGuardando(false); onProcesando(false) }
  }

  async function revisar(propuesta: PropuestaEstructura) {
    if (!propuesta.conflicto) { onRevisar(propuesta.actual.estructuraId); return }
    const control = new AbortController()
    solicitud.current = control
    onProcesando(true)
    try {
      const actual = await api<DetalleEducativo>(`/api/admin/catalogo/estructuras/${propuesta.actual.estructuraId}/educacion`, { signal: control.signal, redirigirEn500: false })
      const sugerencia = await consultarSugerencia(actual.estructuraId, control.signal, true)
      if (control.signal.aborted) return
      setPropuestas(previas => previas.map(item => item.actual.estructuraId === actual.estructuraId ? { actual, contenido: aplicarSugerencia(actual.contenido, sugerencia, educacion.enfermedades), sugerencia, enfermedades: { ...educacion.enfermedades, ...enfermedadesSugeridas(sugerencia) }, aprobada: false } : item))
      onRevisar(actual.estructuraId)
    } catch (error) { if (!control.signal.aborted) notificar({ tipo: 'error', mensaje: textoError(error, 'No se pudo actualizar la sugerencia.') }) }
    finally { solicitud.current = null; onProcesando(false) }
  }

  const ocupada = consultando || guardando
  const seleccionadas = propuestas.filter(propuesta => propuesta.aprobada && !propuesta.conflicto).length
  const seleccionables = propuestas.filter(propuesta => !propuesta.conflicto)
  const todas = seleccionables.length > 0 && seleccionables.every(propuesta => propuesta.aprobada)
  const totalPaginas = Math.ceil(propuestas.length / 5)
  const paginaVisible = Math.min(pagina, Math.max(0, totalPaginas - 1))
  const visibles = propuestas.slice(paginaVisible * 5, (paginaVisible + 1) * 5)
  const porcentaje = Math.round((progreso?.completadas ?? 0) * 100 / Math.max(1, modelo.estructuras.length))
  useEffect(() => { if (seleccionarTodasRef.current) seleccionarTodasRef.current.indeterminate = seleccionadas > 0 && !todas }, [seleccionadas, todas])
  return <div className="adminCatalogoRevision">
    {propuestas.length === 0 && <div className="adminCatalogoRevisionAcciones"><button type="button" className="adminRecursoBtn principal" disabled={ocupada} aria-busy={consultando} onClick={() => void iniciar()}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 20 12-12 4 4L8 24M14 4l1-3 1 3 3 1-3 1-1 3-1-3-3-1 3-1ZM4 9l1-2 1 2 2 1-2 1-1 2-2-1 2-1Z" /></svg>Autocompletar todas</button></div>}
    {progreso && <div className="adminCatalogoProceso" role="status" aria-live="polite"><div className="adminCatalogoProcesoCabecera"><div><strong>{consultando ? 'Consultando estructuras…' : 'Consulta finalizada.'}</strong>{consultando && <small>{progreso.nombre}</small>}</div>{consultando && <button type="button" className="adminRecursoBtn" onClick={() => setCancelarConsulta(true)}>Cancelar consulta</button>}</div><div className="adminCatalogoProgresoFila"><div className="adminCatalogoProgresoPista" role="progressbar" aria-label="Estructuras procesadas" aria-valuemin={0} aria-valuemax={modelo.estructuras.length} aria-valuenow={progreso.completadas}><span style={{ width: `${porcentaje}%` }} /></div><strong>{porcentaje}%</strong></div><small>{progreso.completadas} de {modelo.estructuras.length} estructuras procesadas.</small></div>}
    {!consultando && fallos.length > 0 && <div role="alert">No se completaron: {fallos.join('; ')}</div>}
    {!consultando && propuestas.length > 0 && <><h3 className="adminCatalogoRevisionTitulo">Revisar sugerencias</h3><div className="bibActTablaWrap"><table className="bibActTabla adminCatalogoTablaRevision"><thead><tr><th><input ref={seleccionarTodasRef} type="checkbox" aria-label="Seleccionar todas las sugerencias" checked={todas} disabled={ocupada || seleccionables.length === 0} onChange={evento => setPropuestas(actuales => actuales.map(propuesta => ({ ...propuesta, aprobada: !propuesta.conflicto && evento.target.checked })))} /></th><th>Estructura anatómica</th><th>Acción</th></tr></thead><tbody>{visibles.map(propuesta => <tr key={propuesta.actual.estructuraId}><td><input type="checkbox" aria-label={`Seleccionar ${propuesta.actual.contenido.nombre}`} checked={propuesta.aprobada} disabled={ocupada || propuesta.conflicto} onChange={evento => setPropuestas(actuales => actuales.map(actual => actual.actual.estructuraId === propuesta.actual.estructuraId ? { ...actual, aprobada: evento.target.checked } : actual))} /></td><td><strong>{propuesta.actual.contenido.nombre}</strong>{propuesta.error && <small role="alert">{propuesta.error}</small>}</td><td><button type="button" className="adminRecursoBtn" disabled={ocupada} onClick={() => void revisar(propuesta)}>Revisar</button></td></tr>)}</tbody></table></div>{totalPaginas > 1 && <nav className="admUsrPaginacion" aria-label="Paginación de sugerencias"><button type="button" className="admUsrPagBtn" disabled={paginaVisible === 0 || ocupada} onClick={() => setPagina(paginaVisible - 1)}>← Anterior</button><span className="admUsrPagActual">Página {paginaVisible + 1}</span><button type="button" className="admUsrPagBtn" disabled={paginaVisible + 1 >= totalPaginas || ocupada} onClick={() => setPagina(paginaVisible + 1)}>Siguiente →</button></nav>}<div className="adminCatalogoAcciones"><button type="button" className="adminRecursoBtn" disabled={ocupada} onClick={() => setCancelarRevision(true)}>Cancelar</button><button type="button" className="adminRecursoBtn principal" disabled={ocupada || seleccionadas === 0} aria-busy={guardando} onClick={() => setConfirmarGuardado(true)}>Guardar seleccionadas ({seleccionadas})</button></div></>}
    <ModalAccesible abierto={confirmarGuardado} onCerrar={() => setConfirmarGuardado(false)} titulo="Guardar seleccionadas" icono={<IconoAdvertencia />} tamano="compacto" claseAdicional="adminCatalogoModalAdvertencia" pie={<><button type="button" className="adminRecursoBtn" onClick={() => setConfirmarGuardado(false)}>Continuar revisión</button><button type="button" className="adminRecursoBtn principal" onClick={() => void guardarSeleccionadas()}>Confirmar guardado</button></>}><p>Se guardarán solo las estructuras seleccionadas. Las demás sugerencias se descartarán si el guardado termina correctamente.</p></ModalAccesible>
    <ModalAccesible abierto={cancelarConsulta} onCerrar={() => setCancelarConsulta(false)} titulo="Cancelar consulta" icono={<IconoAdvertencia />} tamano="compacto" claseAdicional="adminCatalogoModalAdvertencia" pie={<><button type="button" className="adminRecursoBtn" onClick={() => setCancelarConsulta(false)}>Continuar consulta</button><button type="button" className="adminRecursoBtn adminCatalogoBtnPeligro" onClick={descartar}>Confirmar cancelación</button></>}><p>Se perderán las sugerencias pendientes. El contenido guardado no cambiará.</p></ModalAccesible>
    <ModalAccesible abierto={cancelarRevision} onCerrar={() => setCancelarRevision(false)} titulo="Cancelar revisión" icono={<IconoAdvertencia />} tamano="compacto" claseAdicional="adminCatalogoModalAdvertencia" pie={<><button type="button" className="adminRecursoBtn" onClick={() => setCancelarRevision(false)}>Continuar revisión</button><button type="button" className="adminRecursoBtn adminCatalogoBtnPeligro" onClick={descartar}>Descartar sugerencias</button></>}><p>Se perderán las sugerencias pendientes. El contenido guardado no cambiará.</p></ModalAccesible>
    <ModalAccesible abierto={salida !== null} onCerrar={() => setSalida(null)} titulo="Salir de la revisión" icono={<IconoAdvertencia />} tamano="compacto" claseAdicional="adminCatalogoModalAdvertencia" pie={<><button type="button" className="adminRecursoBtn" onClick={() => setSalida(null)}>Continuar revisión</button><button type="button" className="adminRecursoBtn adminCatalogoBtnPeligro" onClick={() => { const destino = salida; descartar(); setSalida(null); if (destino) window.dispatchEvent(new CustomEvent('anatomix:navegar-admin-confirmado', { detail: destino })) }}>Descartar y salir</button></>}><p>Se perderán las sugerencias pendientes. El contenido guardado no cambiará.</p></ModalAccesible>
  </div>
}
