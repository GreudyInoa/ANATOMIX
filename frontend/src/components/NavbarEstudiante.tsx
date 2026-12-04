import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Sesion } from '../lib/api'
import { MarcaNavbar } from './MarcaNavbar'
import iconoPerfil from '../assets/docente/perfil.svg'
import './navbar-estudiante.css'

export function NavbarEstudiante({
  ruta,
  sesion,
  ir,
  salir,
}: {
  ruta: string
  sesion: Sesion
  ir: (destino: string) => void
  salir: () => void
}) {
  const [rutaMenuAbierto, setRutaMenuAbierto] = useState<string | null>(null)
  const [confirmarSalida, setConfirmarSalida] = useState(false)
  const [saliendo, setSaliendo] = useState(false)
  const contenedorMenu = useRef<HTMLDivElement>(null)
  const menuAbierto = rutaMenuAbierto === ruta

  const activoCatalogo = ruta === '/catalogo' || ruta.startsWith('/explorador/') || ruta.startsWith('/actividades')
  const activoCursos = ruta === '/mis-cursos' || ruta.startsWith('/cursos/') || ruta.startsWith('/unirse')
  const activoApuntes = ruta === '/apuntes'

  useEffect(() => {
    if (!menuAbierto) return
    const alClickFuera = (evento: MouseEvent) => {
      if (contenedorMenu.current && !contenedorMenu.current.contains(evento.target as Node)) {
        setRutaMenuAbierto(null)
      }
    }
    const alEscape = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') setRutaMenuAbierto(null)
    }
    document.addEventListener('mousedown', alClickFuera)
    document.addEventListener('keydown', alEscape)
    return () => {
      document.removeEventListener('mousedown', alClickFuera)
      document.removeEventListener('keydown', alEscape)
    }
  }, [menuAbierto])

  useEffect(() => {
    if (!confirmarSalida) return
    const alEscape = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape' && !saliendo) setConfirmarSalida(false)
    }
    document.addEventListener('keydown', alEscape)
    return () => document.removeEventListener('keydown', alEscape)
  }, [confirmarSalida, saliendo])

  function navegar(destino: string) {
    setRutaMenuAbierto(null)
    ir(destino)
  }

  async function ejecutarSalida() {
    if (saliendo) return
    setSaliendo(true)
    try {
      await salir()
    } finally {
      setSaliendo(false)
      setConfirmarSalida(false)
    }
  }

  return <>
    <header className="estNavbar">
      <MarcaNavbar destino="/catalogo" ir={navegar} className="catalogoMarca" />

      <nav className="estNavEnlaces" aria-label="Navegación estudiantil">
        <a
          href="/catalogo"
          className={`estNavItem${activoCatalogo ? ' activo' : ''}`}
          aria-current={activoCatalogo ? 'page' : undefined}
          onClick={e => {
            if (e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
              e.preventDefault()
              navegar('/catalogo')
            }
          }}
        >
          Catálogo
        </a>

        <a
          href="/mis-cursos"
          className={`estNavItem${activoCursos ? ' activo' : ''}`}
          aria-current={activoCursos ? 'page' : undefined}
          onClick={e => {
            if (e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
              e.preventDefault()
              navegar('/mis-cursos')
            }
          }}
        >
          Mis cursos
        </a>

        <a
          href="/apuntes"
          className={`estNavItem${activoApuntes ? ' activo' : ''}`}
          aria-current={activoApuntes ? 'page' : undefined}
          onClick={e => {
            if (e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
              e.preventDefault()
              navegar('/apuntes')
            }
          }}
        >
          Mis apuntes
        </a>
      </nav>

      <div className="estNavCuenta" ref={contenedorMenu}>
        <button
          type="button"
          className="perfilBoton estPerfilBtn"
          aria-label="Menú de cuenta"
          aria-haspopup="menu"
          aria-expanded={menuAbierto}
          onClick={() => setRutaMenuAbierto(actual => actual === ruta ? null : ruta)}
        >
          <img src={iconoPerfil} alt="" />
        </button>

        {menuAbierto && (
          <div className="estCuentaMenu" role="menu" aria-label="Opciones de cuenta">
            <div className="estCuentaCabecera">
              <strong>{sesion.nombre}</strong>
              <span>Cuenta estudiantil</span>
            </div>
            <button
              type="button"
              role="menuitem"
              className={`estCuentaOpcion${ruta === '/perfil' ? ' activa' : ''}`}
              onClick={() => navegar('/perfil')}
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="8" r="4" />
                <path d="M5 20a7 7 0 0 1 14 0" />
              </svg>
              Mi perfil
            </button>
            <button
              type="button"
              role="menuitem"
              className={`estCuentaOpcion${activoCursos ? ' activa' : ''}`}
              onClick={() => navegar('/mis-cursos')}
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
              </svg>
              Mis cursos privados
            </button>
            <button
              type="button"
              role="menuitem"
              className={`estCuentaOpcion${activoApuntes ? ' activa' : ''}`}
              onClick={() => navegar('/apuntes')}
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
              </svg>
              Mis apuntes
            </button>
            <span className="estCuentaSep" aria-hidden="true" />
            <button
              type="button"
              role="menuitem"
              className="estCuentaOpcion salir"
              onClick={() => {
                setRutaMenuAbierto(null)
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

    {confirmarSalida && createPortal(
      <div
        className="estModalFondo"
        role="presentation"
        onClick={e => { if (e.target === e.currentTarget && !saliendo) setConfirmarSalida(false) }}
      >
        <div
          className="estModalCaja estModalPequeno"
          role="dialog"
          aria-modal="true"
          aria-labelledby="estModalSalirTitulo"
        >
          <div className="estModalCabecera">
            <h2 id="estModalSalirTitulo">Cerrar sesión</h2>
            <button
              type="button"
              className="estModalCerrar"
              aria-label="Cerrar"
              disabled={saliendo}
              onClick={() => setConfirmarSalida(false)}
            >
              ×
            </button>
          </div>
          <p className="estModalTexto">
            Se cerrará tu sesión actual en ANATOMIX y volverás a la portada pública.
          </p>
          <div className="estModalAcciones">
            <button
              type="button"
              className="estBtnSecundario"
              disabled={saliendo}
              onClick={() => setConfirmarSalida(false)}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="estBtnPeligro"
              disabled={saliendo}
              onClick={ejecutarSalida}
            >
              {saliendo ? 'Cerrando…' : 'Cerrar sesión'}
            </button>
          </div>
        </div>
      </div>,
      document.body,
    )}
  </>
}

export function NavbarPublicaEstudiante({
  ir,
  onLogin,
}: {
  ir: (destino: string) => void
  onLogin?: () => void
}) {
  return <header className="estNavbar estNavbarPublica">
    <MarcaNavbar destino="/" ir={ir} className="catalogoMarca" />
    <nav className="estNavEnlaces" aria-label="Navegación pública">
      <a
        href="/"
        className="estNavItem"
        onClick={e => {
          if (e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
            e.preventDefault()
            ir('/')
          }
        }}
      >
        Inicio
      </a>
      <a
        href="/catalogo"
        className="estNavItem"
        onClick={e => {
          if (e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
            e.preventDefault()
            ir('/catalogo')
          }
        }}
      >
        Catálogo
      </a>
    </nav>
    <div className="estNavCuenta">
      <button
        type="button"
        className="estNavLoginBtn"
        onClick={() => (onLogin ? onLogin() : ir('/login'))}
      >
        Iniciar sesión
      </button>
    </div>
  </header>
}
