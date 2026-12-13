import { useEffect, useState, type ReactNode } from 'react'
import { api, type AdminResumenSolicitudes, type Sesion } from '../../lib/api'
import { textoError } from '../../lib/errores'
import { DrawerNavegacion } from '../../components/DrawerNavegacion'
import { MarcaNavbar } from '../../components/MarcaNavbar'
import { MenuPerfilAnimado } from '../../components/PerfilMenu'
import curvasLuminosas from '../../assets/portada/curvas-luminosas.svg'
import curvaSuperior from '../../assets/login/curva-superior.svg'
import { AdminPerfil } from './AdminPerfil'
import { AdminVistaGeneral } from './AdminVistaGeneral'
import { AdminSolicitudes } from './AdminSolicitudes'
import { AdminSolicitudDetalle } from './AdminSolicitudDetalle'
import { AdminActividades } from './AdminActividades'
import { AdminVideos } from './AdminVideos'
import { AdminPapelera } from './AdminPapelera'
import { AdminAuditoria } from './AdminAuditoria'
import { AdminUsuarios } from './AdminUsuarios'
import { AdminCatalogo } from './AdminCatalogo'
import { ModalCerrarSesion } from '../../components/ModalCerrarSesion'
import { limpiarNombrePersona } from './formatoAdmin'
import './admin.css'
import './admin-079.css'

type SeccionAdmin =
  | 'general'
  | 'solicitudes'
  | 'actividades'
  | 'videos'
  | 'papelera'
  | 'auditoria'
  | 'usuarios'
  | 'catalogo'
  | 'perfil'

function resolverSeccion(ruta: string): SeccionAdmin {
  if (ruta === '/admin/perfil') return 'perfil'
  if (ruta === '/admin/solicitudes' || /^\/admin\/solicitudes\/[0-9a-f-]{36}$/.test(ruta)) return 'solicitudes'
  if (ruta === '/admin/actividades' || ruta === '/admin/actividades/nueva'
    || /^\/admin\/actividades\/[0-9a-f-]{36}\/editar$/.test(ruta)) return 'actividades'
  if (ruta === '/admin/videos' || ruta === '/admin/videos/nuevo'
    || /^\/admin\/videos\/[0-9a-f-]{36}\/editar$/.test(ruta)) return 'videos'
  if (ruta === '/admin/papelera') return 'papelera'
  if (ruta === '/admin/auditoria') return 'auditoria'
  if (ruta === '/admin/usuarios') return 'usuarios'
  if (ruta === '/admin/catalogo' || /^\/admin\/catalogo\/[0-9a-f-]{36}(?:\/estructuras\/[0-9a-f-]{36})?$/.test(ruta)) return 'catalogo'
  return 'general'
}

export function PanelAdmin({
  ruta,
  query = '',
  sesion,
  ir,
  salir,
  actualizarSesion,
}: {
  ruta: string
  query?: string
  sesion: Sesion
  ir: (destino: string) => void
  salir: () => Promise<void> | void
  actualizarSesion: (datos: Pick<Sesion, 'nombre'>) => void
}) {
  const seccion = resolverSeccion(ruta)
  const coincidenciaSolicitud = /^\/admin\/solicitudes\/([0-9a-f-]{36})$/.exec(ruta)
  const solicitudDetalleId = coincidenciaSolicitud ? coincidenciaSolicitud[1] : null
  const [pendientes, setPendientes] = useState<number>(0)
  const [menuMovilAbierto, setMenuMovilAbierto] = useState(false)
  const [confirmarSalida, setConfirmarSalida] = useState(false)
  const [cerrandoSesion, setCerrandoSesion] = useState(false)
  const [errorSalida, setErrorSalida] = useState('')

  useEffect(() => {
    let vigente = true
    api<AdminResumenSolicitudes>('/api/admin/solicitudes-docente/resumen')
      .then(datos => { if (vigente) setPendientes(datos.pendientes) })
      .catch(() => {})
    return () => { vigente = false }
  }, [])

  function navegar(destino: string) {
    if (!window.dispatchEvent(new CustomEvent('anatomix:antes-navegar-admin', { cancelable: true, detail: destino }))) return
    setMenuMovilAbierto(false)
    ir(destino)
  }

  useEffect(() => {
    const continuar = (evento: Event) => ir((evento as CustomEvent<string>).detail)
    window.addEventListener('anatomix:navegar-admin-confirmado', continuar)
    return () => window.removeEventListener('anatomix:navegar-admin-confirmado', continuar)
  }, [ir])

  async function ejecutarSalida() {
    if (cerrandoSesion) return
    setErrorSalida('')
    setCerrandoSesion(true)
    try {
      await salir()
      setConfirmarSalida(false)
    } catch (error) {
      setErrorSalida(textoError(error))
    } finally {
      setCerrandoSesion(false)
    }
  }

  return <div className="adminCanvas">
    <div className="adminFondoDecorativo" aria-hidden="true">
      <span className="adminFondoHalo adminFondoHaloSupDer" />
      <span className="adminFondoHalo adminFondoHaloInfIzq" />
      <span className="adminFondoHalo adminFondoHaloInfDer" />
      <img className="adminFondoCurvaSupDer" src={curvaSuperior} alt="" decoding="async" />
      <img className="adminFondoCurvasBase" src={curvasLuminosas} alt="" decoding="async" />
    </div>

    <a className="saltar" href="#adminContenido">Saltar al contenido</a>
    <header className="adminCabecera">
      <div className="adminCabeceraIzq">
        <button
            type="button"
            className="adminMenuMovilBtn"
            aria-label="Abrir menú de navegación"
            aria-expanded={menuMovilAbierto}
            onClick={() => setMenuMovilAbierto(true)}
          >
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <line x1="4" y1="7" x2="20" y2="7" />
              <line x1="4" y1="12" x2="20" y2="12" />
              <line x1="4" y1="17" x2="20" y2="17" />
            </svg>
          </button>
        <MarcaNavbar destino="/admin" ir={navegar} className="adminMarca" />
      </div>
      <div className="adminNavCuenta">
        <MenuPerfilAnimado
          nombre={limpiarNombrePersona(sesion.nombre, 'Administrador')}
          tipoCuenta="Cuenta administrativa"
          opciones={[
            {
              id: 'perfil',
              etiqueta: 'Mi perfil',
              activa: seccion === 'perfil',
              icono: (
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="8" r="4" />
                  <path d="M5 20a7 7 0 0 1 14 0" />
                </svg>
              ),
              onClick: () => navegar('/admin/perfil'),
            },
          ]}
          onCerrarSesion={() => {
            setErrorSalida('')
            setConfirmarSalida(true)
          }}
          ariaLabelBoton="Menú de cuenta"
          ariaLabelMenu="Opciones de cuenta"
          claveRuta={ruta}
        />
      </div>
    </header>

    <div className="adminCuerpo">
        <aside className="adminLateral" aria-label="Navegación administrativa">
          <NavegacionAdmin seccion={seccion} pendientes={pendientes} navegar={navegar} />
        </aside>

        <main id="adminContenido" className="adminContenido">
          {seccion === 'perfil' && <AdminPerfil sesion={sesion} actualizarSesion={actualizarSesion} />}
          {seccion === 'general' && <AdminVistaGeneral ir={navegar} onResumenCargado={setPendientes} />}
          {seccion === 'solicitudes' && (
            solicitudDetalleId
              ? <AdminSolicitudDetalle solicitudId={solicitudDetalleId} ir={navegar} onPendientesActualizadas={setPendientes} />
              : <AdminSolicitudes ir={navegar} onPendientesActualizadas={setPendientes} />
          )}
          {seccion === 'actividades' && <AdminActividades key={`${ruta}${query}`} ruta={ruta} ir={navegar} />}
          {seccion === 'videos' && <AdminVideos key={`${ruta}${query}`} ruta={ruta} ir={navegar} />}
          {seccion === 'papelera' && <AdminPapelera />}
          {seccion === 'auditoria' && <AdminAuditoria />}
          {seccion === 'usuarios' && <AdminUsuarios ir={navegar} />}
          {seccion === 'catalogo' && <AdminCatalogo ruta={ruta} ir={navegar} />}
        </main>
    </div>

    <DrawerNavegacion
      abierto={menuMovilAbierto}
      onCerrar={() => setMenuMovilAbierto(false)}
      titulo="Administración"
    >
      <nav className="adminDrawerNav" aria-label="Navegación administrativa móvil">
        <NavegacionAdmin seccion={seccion} pendientes={pendientes} navegar={navegar} />
      </nav>
    </DrawerNavegacion>

    <ModalCerrarSesion abierto={confirmarSalida} cerrando={cerrandoSesion} error={errorSalida} onCerrar={() => setConfirmarSalida(false)} onConfirmar={() => void ejecutarSalida()} />
  </div>
}

function NavegacionAdmin({
  seccion,
  pendientes,
  navegar,
}: {
  seccion: SeccionAdmin
  pendientes: number
  navegar: (destino: string) => void
}) {
  return <>
    <div className="adminNavGrupoLista">
      <NavItem
        etiqueta="Inicio"
        activo={seccion === 'general'}
        onClick={() => navegar('/admin')}
        icono={<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V20h5v-6h4v6h5V9.5" /></svg>}
      />
      <NavItem
        etiqueta="Solicitudes docentes"
        activo={seccion === 'solicitudes'}
        badge={pendientes > 0 ? pendientes : undefined}
        onClick={() => navegar('/admin/solicitudes')}
        icono={<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><polyline points="16 11 18 13 22 9" /></svg>}
      />
      <NavItem
        etiqueta="Usuarios"
        activo={seccion === 'usuarios'}
        onClick={() => navegar('/admin/usuarios')}
        icono={<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>}
      />
    </div>

    <hr className="adminNavDivisor" />
    <div className="adminNavGrupoLista">
      <NavItem
        etiqueta="Actividades educativas"
        activo={seccion === 'actividades'}
        onClick={() => navegar('/admin/actividades')}
        icono={<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M9 11l3 3L22 4" /><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" /></svg>}
      />
      <NavItem
        etiqueta="Videos educativos"
        activo={seccion === 'videos'}
        onClick={() => navegar('/admin/videos')}
        icono={<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><polygon points="23 7 16 12 23 17 23 7" /><rect x="1" y="5" width="15" height="14" rx="2" /></svg>}
      />
      <NavItem
        etiqueta="Catálogo anatómico"
        activo={seccion === 'catalogo'}
        onClick={() => navegar('/admin/catalogo')}
        icono={<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="3" /></svg>}
      />
      <NavItem
        etiqueta="Papelera"
        activo={seccion === 'papelera'}
        onClick={() => navegar('/admin/papelera')}
        icono={<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6M14 11v6" /></svg>}
      />
    </div>

    <hr className="adminNavDivisor" />
    <div className="adminNavGrupoLista">
      <NavItem
        etiqueta="Auditoría"
        activo={seccion === 'auditoria'}
        onClick={() => navegar('/admin/auditoria')}
        icono={<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="8" y1="13" x2="16" y2="13" /><line x1="8" y1="17" x2="13" y2="17" /></svg>}
      />
    </div>
  </>
}

function NavItem({
  etiqueta,
  icono,
  activo,
  badge,
  onClick,
}: {
  etiqueta: string
  icono: ReactNode
  activo: boolean
  badge?: number
  onClick: () => void
}) {
  return <button
    type="button"
    className={`adminNavItem${activo ? ' activo' : ''}`}
    aria-current={activo ? 'page' : undefined}
    onClick={onClick}
  >
    <span className="adminNavIcono" aria-hidden="true">{icono}</span>
    <span className="adminNavTexto">{etiqueta}</span>
    {badge !== undefined && <span className="adminNavBadge" aria-label={`${badge} pendientes`}>{badge}</span>}
  </button>
}
