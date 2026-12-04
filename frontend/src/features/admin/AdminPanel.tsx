import { useEffect, useRef, useState, type ReactNode } from 'react'
import { api, type AdminResumenSolicitudes, type Sesion } from '../../lib/api'
import { textoError } from '../../lib/errores'
import { MarcaNavbar } from '../../components/MarcaNavbar'
import iconoPerfil from '../../assets/docente/perfil.svg'
import '../../components/perfil-menu.css'
import { Perfil } from '../perfil/Perfil'
import { AdminVistaGeneral } from './AdminVistaGeneral'
import { AdminSolicitudes } from './AdminSolicitudes'
import { AdminActividades } from './AdminActividades'
import { AdminVideos } from './AdminVideos'
import { AdminPapelera } from './AdminPapelera'
import { AdminAuditoria } from './AdminAuditoria'
import { AdminUsuarios } from './AdminUsuarios'
import { AdminCatalogo } from './AdminCatalogo'
import { AdminModal } from './AdminModal'
import { limpiarNombrePersona } from './formatoAdmin'
import './admin.css'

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
  if (ruta === '/admin/solicitudes') return 'solicitudes'
  if (ruta === '/admin/actividades') return 'actividades'
  if (ruta === '/admin/videos') return 'videos'
  if (ruta === '/admin/papelera') return 'papelera'
  if (ruta === '/admin/auditoria') return 'auditoria'
  if (ruta === '/admin/usuarios') return 'usuarios'
  if (ruta === '/admin/catalogo') return 'catalogo'
  return 'general'
}

export function PanelAdmin({
  ruta,
  sesion,
  ir,
  salir,
  actualizarSesion,
}: {
  ruta: string
  sesion: Sesion
  ir: (destino: string) => void
  salir: () => Promise<void> | void
  actualizarSesion: (datos: Pick<Sesion, 'nombre'>) => void
}) {
  const seccion = resolverSeccion(ruta)
  const [rutaAnterior, setRutaAnterior] = useState(ruta)
  const [pendientes, setPendientes] = useState<number>(0)
  const [menuAbierto, setMenuAbierto] = useState(false)
  const [confirmarSalida, setConfirmarSalida] = useState(false)
  const [cerrandoSesion, setCerrandoSesion] = useState(false)
  const [errorSalida, setErrorSalida] = useState('')
  const contenedorMenu = useRef<HTMLDivElement>(null)

  if (ruta !== rutaAnterior) {
    setRutaAnterior(ruta)
    setMenuAbierto(false)
  }

  useEffect(() => {
    if (!menuAbierto) return
    const alClickFuera = (evento: MouseEvent) => {
      if (contenedorMenu.current && !contenedorMenu.current.contains(evento.target as Node)) {
        setMenuAbierto(false)
      }
    }
    const alEscape = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') setMenuAbierto(false)
    }
    document.addEventListener('mousedown', alClickFuera)
    document.addEventListener('keydown', alEscape)
    return () => {
      document.removeEventListener('mousedown', alClickFuera)
      document.removeEventListener('keydown', alEscape)
    }
  }, [menuAbierto])

  useEffect(() => {
    let vigente = true
    api<AdminResumenSolicitudes>('/api/admin/solicitudes-docente/resumen')
      .then(datos => { if (vigente) setPendientes(datos.pendientes) })
      .catch(() => {})
    return () => { vigente = false }
  }, [])

  function navegar(destino: string) {
    setMenuAbierto(false)
    ir(destino)
  }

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
    <a className="saltar" href="#adminContenido">Saltar al contenido</a>
    <header className="adminCabecera">
      <MarcaNavbar destino="/admin" ir={navegar} className="adminMarca" />
      <div className="adminNavCuenta" ref={contenedorMenu}>
        <button
          type="button"
          className="perfilBoton adminPerfilBtn"
          aria-label="Menú de cuenta"
          aria-haspopup="menu"
          aria-expanded={menuAbierto}
          onClick={() => setMenuAbierto(v => !v)}
        >
          <img src={iconoPerfil} alt="" />
        </button>

        {menuAbierto && (
          <div className="adminCuentaMenu" role="menu" aria-label="Opciones de cuenta">
            <div className="adminCuentaCabecera">
              <strong>{limpiarNombrePersona(sesion.nombre, 'Administrador')}</strong>
              <span>Cuenta administrativa</span>
            </div>
            <button
              type="button"
              role="menuitem"
              className={`adminCuentaOpcion${seccion === 'perfil' ? ' activa' : ''}`}
              onClick={() => navegar('/admin/perfil')}
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="8" r="4" />
                <path d="M5 20a7 7 0 0 1 14 0" />
              </svg>
              Mi perfil
            </button>
            <span className="adminCuentaSep" aria-hidden="true" />
            <button
              type="button"
              role="menuitem"
              className="adminCuentaOpcion salir"
              onClick={() => {
                setMenuAbierto(false)
                setErrorSalida('')
                setConfirmarSalida(true)
              }}
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              Cerrar sesión
            </button>
          </div>
        )}
      </div>
    </header>

    {seccion === 'perfil' ? (
      <main id="adminContenido" className="adminPerfilContenido">
        <Perfil
          sesion={sesion}
          contexto="admin"
          ir={navegar}
          salir={salir}
          actualizarSesion={actualizarSesion}
        />
      </main>
    ) : (
      <div className="adminCuerpo">
        <aside className="adminLateral" aria-label="Navegación administrativa">
          <span className="adminNavGrupo">Principal</span>
          <NavItem
            etiqueta="Vista general"
            activo={seccion === 'general'}
            onClick={() => navegar('/admin')}
            icono={<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="9" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="14" y="12" width="7" height="9" rx="1.5" /><rect x="3" y="16" width="7" height="5" rx="1.5" /></svg>}
          />
          <NavItem
            etiqueta="Solicitudes docentes"
            activo={seccion === 'solicitudes'}
            badge={pendientes > 0 ? pendientes : undefined}
            onClick={() => navegar('/admin/solicitudes')}
            icono={<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><polyline points="16 11 18 13 22 9" /></svg>}
          />

          <span className="adminNavGrupo">Contenidos generales</span>
          <NavItem
            etiqueta="Actividades educativas"
            activo={seccion === 'actividades'}
            onClick={() => navegar('/admin/actividades')}
            icono={<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 11l3 3L22 4" /><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" /></svg>}
          />
          <NavItem
            etiqueta="Videos educativos"
            activo={seccion === 'videos'}
            onClick={() => navegar('/admin/videos')}
            icono={<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="23 7 16 12 23 17 23 7" /><rect x="1" y="5" width="15" height="14" rx="2" /></svg>}
          />
          <NavItem
            etiqueta="Papelera"
            activo={seccion === 'papelera'}
            onClick={() => navegar('/admin/papelera')}
            icono={<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6M14 11v6" /></svg>}
          />

          <span className="adminNavGrupo">Consulta y trazabilidad</span>
          <NavItem
            etiqueta="Auditoría"
            activo={seccion === 'auditoria'}
            onClick={() => navegar('/admin/auditoria')}
            icono={<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="8" y1="13" x2="16" y2="13" /><line x1="8" y1="17" x2="13" y2="17" /></svg>}
          />
          <NavItem
            etiqueta="Usuarios"
            activo={seccion === 'usuarios'}
            onClick={() => navegar('/admin/usuarios')}
            icono={<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>}
          />
          <NavItem
            etiqueta="Catálogo anatómico"
            activo={seccion === 'catalogo'}
            onClick={() => navegar('/admin/catalogo')}
            icono={<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="3" /></svg>}
          />
        </aside>

        <main id="adminContenido" className="adminContenido">
          {seccion === 'general' && <AdminVistaGeneral ir={navegar} onResumenCargado={setPendientes} />}
          {seccion === 'solicitudes' && <AdminSolicitudes onPendientesActualizadas={setPendientes} />}
          {seccion === 'actividades' && <AdminActividades onVolverGeneral={() => navegar('/admin')} />}
          {seccion === 'videos' && <AdminVideos onVolverGeneral={() => navegar('/admin')} />}
          {seccion === 'papelera' && <AdminPapelera onVolverGeneral={() => navegar('/admin')} />}
          {seccion === 'auditoria' && <AdminAuditoria />}
          {seccion === 'usuarios' && <AdminUsuarios />}
          {seccion === 'catalogo' && <AdminCatalogo />}
        </main>
      </div>
    )}

    {confirmarSalida && (
      <AdminModal
        titulo="Cerrar sesión"
        subtitulo="Finalizar tu sesión actual en ANATOMIX."
        tamano="compacto"
        onCerrar={() => !cerrandoSesion && setConfirmarSalida(false)}
        pie={
          <>
            <button type="button" className="adminBtn secundario" disabled={cerrandoSesion} onClick={() => setConfirmarSalida(false)}>
              Cancelar
            </button>
            <button type="button" className="adminBtn peligro" disabled={cerrandoSesion} onClick={() => void ejecutarSalida()}>
              {cerrandoSesion ? 'Cerrando…' : 'Cerrar sesión'}
            </button>
          </>
        }
      >
        {errorSalida && <p role="alert">{errorSalida}</p>}
        <p style={{ margin: 0, fontSize: 14, color: '#d5dcf7', lineHeight: 1.5 }}>
          Se cerrará tu sesión actual y volverás a la portada pública.
        </p>
      </AdminModal>
    )}
  </div>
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
