import { useEffect, useState, type ReactNode } from 'react'
import { api, type AdminResumen } from '../../lib/api'
import { textoError } from '../../lib/errores'
import { CargaDiferida } from '../../components/CargaDiferida'
import { AdminEncabezado } from './AdminEncabezado'

const ICONOS = {
  usuarios: <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>,
  docentes: <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>,
  actividades: <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1 2-2h11"/></svg>,
  videos: <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polygon points="5 3 19 12 5 21 5 3"/></svg>,
  solicitudes: <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><polyline points="16 11 18 13 22 9"/></svg>,
  catalogo: <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/></svg>,
}

function Indicador({ icono, color, valor, nombre }: { icono: ReactNode; color: string; valor: ReactNode; nombre: string }) {
  return <div className="adminInicioMetrica"><span className={`adminInicioMetricaIcono ${color}`} aria-hidden="true">{icono}</span><div className="adminInicioMetricaTexto"><strong>{valor}</strong><span>{nombre}</span></div></div>
}

export function textoSolicitudesPendientes(cantidad: number) {
  if (cantidad === 0) return 'Sin solicitudes pendientes'
  return cantidad === 1 ? '1 solicitud pendiente' : `${cantidad} solicitudes pendientes`
}

export function AdminVistaGeneral({ ir, onResumenCargado }: { ir: (ruta: string) => void; onResumenCargado?: (pendientes: number) => void }) {
  const [resumen, setResumen] = useState<AdminResumen | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [recarga, setRecarga] = useState(0)

  useEffect(() => {
    let vigente = true
    api<AdminResumen>('/api/admin/resumen').then(datos => {
      if (!vigente) return
      setResumen(datos)
      setError('')
      onResumenCargado?.(datos.solicitudesPendientes)
    }).catch(fallo => {
      if (!vigente) return
      setResumen(null)
      setError(textoError(fallo, 'No se pudo cargar el resumen administrativo.'))
    }).finally(() => { if (vigente) setCargando(false) })
    return () => { vigente = false }
  }, [onResumenCargado, recarga])

  function valorIndicador(valor: number | undefined) {
    if (cargando) return <CargaDiferida>…</CargaDiferida>
    return resumen !== null && valor !== undefined ? String(valor) : '—'
  }

  const accesos = [
    { titulo: 'Revisar solicitudes docentes', descripcion: resumen ? textoSolicitudesPendientes(resumen.solicitudesPendientes) : 'Consulta las solicitudes pendientes', icono: ICONOS.solicitudes, ruta: '/admin/solicitudes?estado=PENDIENTE' },
    { titulo: 'Crear actividad', descripcion: 'Prepara una actividad educativa', icono: ICONOS.actividades, ruta: '/admin/actividades/nueva' },
    { titulo: 'Agregar video', descripcion: 'Elige el origen del video', icono: ICONOS.videos, ruta: '/admin/videos/nuevo' },
    { titulo: 'Catálogo anatómico', descripcion: 'Gestiona los modelos anatómicos', icono: ICONOS.catalogo, ruta: '/admin/catalogo' },
  ]

  return <section className="adminInicioSeccion" aria-label="Inicio administrativo">
    <AdminEncabezado titulo="Inicio" />
    {error && <div className="adminAlerta error" role="alert"><span>{error}</span><button type="button" className="adminBtn secundario compacto" onClick={() => { setCargando(true); setRecarga(n => n + 1) }}>Reintentar</button></div>}
    <div className="adminInicioMetricas" aria-label="Indicadores de plataforma">
      <Indicador icono={ICONOS.usuarios} color="cian" valor={valorIndicador(resumen?.usuariosRegistrados)} nombre="Usuarios registrados" />
      <Indicador icono={ICONOS.docentes} color="verde" valor={valorIndicador(resumen?.docentesVigentes)} nombre="Docentes vigentes" />
      <Indicador icono={ICONOS.actividades} color="violeta" valor={valorIndicador(resumen?.actividadesGeneralesPublicadas)} nombre="Actividades publicadas" />
      <Indicador icono={ICONOS.videos} color="celeste" valor={valorIndicador(resumen?.videosPublicados)} nombre="Videos disponibles" />
    </div>
    <section className="adminAccesos" aria-labelledby="adminAccesosTitulo"><h2 id="adminAccesosTitulo">Accesos rápidos</h2>
      <div className="adminAccesosGrid">{accesos.map(acceso => <button key={acceso.ruta} type="button" className="adminAccesoTarjeta" onClick={() => ir(acceso.ruta)}>
        <span className="adminAccesoIcono" aria-hidden="true">{acceso.icono}</span><span className="adminAccesoTexto"><strong>{acceso.titulo}</strong><small>{acceso.descripcion}</small></span><span className="adminAccesoFlecha" aria-hidden="true">→</span>
      </button>)}</div>
    </section>
  </section>
}
