import { useEffect, useRef, useState } from 'react'
import type { Sesion } from '../lib/api'
import { textoError } from '../lib/errores'
import { CabeceraPublica } from './CabeceraPublica'
import { DrawerNavegacion } from './DrawerNavegacion'
import { MarcaNavbar } from './MarcaNavbar'
import { ModalAccesible } from './ModalAccesible'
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
  const [rutaAnterior, setRutaAnterior] = useState(ruta)
  const [menuAbierto, setMenuAbierto] = useState(false)
  const [drawerAbierto, setDrawerAbierto] = useState(false)
  const [confirmarSalida, setConfirmarSalida] = useState(false)
  const [saliendo, setSaliendo] = useState(false)
  const [errorSalida, setErrorSalida] = useState('')
  const contenedorMenu = useRef<HTMLDivElement>(null)
  const botonCuentaRef = useRef<HTMLButtonElement>(null)

  if (ruta !== rutaAnterior) {
    setRutaAnterior(ruta)
    setMenuAbierto(false)
    setDrawerAbierto(false)
  }

  const activoCatalogo = ruta === '/catalogo' || ruta.startsWith('/explorador/') || ruta.startsWith('/actividades')
  const activoCursos = ruta === '/mis-cursos' || ruta.startsWith('/cursos/') || ruta.startsWith('/unirse')
  const activoApuntes = ruta === '/apuntes'

  useEffect(() => {
    if (!menuAbierto) return
    const alClickFuera = (evento: MouseEvent) => {
      if (contenedorMenu.current && !contenedorMenu.current.contains(evento.target as Node)) {
        setMenuAbierto(false)
      }
    }
    const alEscape = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') {
        setMenuAbierto(false)
        botonCuentaRef.current?.focus()
      }
    }
    document.addEventListener('mousedown', alClickFuera)
    document.addEventListener('keydown', alEscape)
    return () => {
      document.removeEventListener('mousedown', alClickFuera)
      document.removeEventListener('keydown', alEscape)
    }
  }, [menuAbierto])

  function navegar(destino: string) {
    setMenuAbierto(false)
    setDrawerAbierto(false)
    ir(destino)
  }

  async function ejecutarSalida() {
    if (saliendo) return
    setErrorSalida('')
    setSaliendo(true)
    try {
      await salir()
      setConfirmarSalida(false)
    } catch (error) {
      setErrorSalida(textoError(error))
    } finally {
      setSaliendo(false)
    }
  }

  return <>
    <header className="estNavbar">
      <div className="estNavInicio">
        <button
          type="button"
          className="axMenuHamburguesa estNavHamburguesa"
          aria-label="Abrir menú de navegación"
          aria-expanded={drawerAbierto}
          onClick={() => setDrawerAbierto(v => !v)}
        >
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <line x1="4" y1="6" x2="20" y2="6" />
            <line x1="4" y1="12" x2="20" y2="12" />
            <line x1="4" y1="18" x2="20" y2="18" />
          </svg>
        </button>
        <MarcaNavbar destino="/catalogo" ir={navegar} className="catalogoMarca" />
      </div>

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
          Explorar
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
          ref={botonCuentaRef}
          type="button"
          className="perfilBoton estPerfilBtn"
          aria-label="Menú de cuenta"
          aria-haspopup="menu"
          aria-expanded={menuAbierto}
          onClick={() => setMenuAbierto(v => !v)}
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

    <DrawerNavegacion
      abierto={drawerAbierto}
      onCerrar={() => setDrawerAbierto(false)}
      titulo="ANATOMIX"
      pie={
        <button
          type="button"
          className="axDrawerEnlace peligro"
          onClick={() => {
            setDrawerAbierto(false)
            setErrorSalida('')
            setConfirmarSalida(true)
          }}
        >
          Cerrar sesión
        </button>
      }
    >
      <div className="estCuentaCabecera">
        <strong>{sesion.nombre}</strong>
        <span>Cuenta estudiantil</span>
      </div>
      <button type="button" className={`axDrawerEnlace${activoCatalogo ? ' activo' : ''}`} onClick={() => navegar('/catalogo')}>
        Explorar
      </button>
      <button type="button" className={`axDrawerEnlace${activoCursos ? ' activo' : ''}`} onClick={() => navegar('/mis-cursos')}>
        Mis cursos
      </button>
      <button type="button" className={`axDrawerEnlace${activoApuntes ? ' activo' : ''}`} onClick={() => navegar('/apuntes')}>
        Mis apuntes
      </button>
      <button type="button" className={`axDrawerEnlace${ruta === '/perfil' ? ' activo' : ''}`} onClick={() => navegar('/perfil')}>
        Mi perfil
      </button>
    </DrawerNavegacion>

    <ModalAccesible
      abierto={confirmarSalida}
      onCerrar={() => setConfirmarSalida(false)}
      titulo="Cerrar sesión"
      descripcion="Se cerrará tu sesión actual en ANATOMIX y volverás a la portada pública."
      tamano="compacto"
      cerrarBloqueado={saliendo}
      labelCerrar="Cerrar"
      pie={
        <>
          <button
            type="button"
            className="axBtn axBtnSecundario"
            disabled={saliendo}
            onClick={() => setConfirmarSalida(false)}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="axBtn axBtnPeligro"
            disabled={saliendo}
            onClick={ejecutarSalida}
          >
            {saliendo ? 'Cerrando…' : 'Cerrar sesión'}
          </button>
        </>
      }
    >
      {errorSalida && <p role="alert">{errorSalida}</p>}
    </ModalAccesible>
  </>
}

export function NavbarPublicaEstudiante({
  ir,
  onLogin,
  mostrarLogin = true,
}: {
  ir: (destino: string) => void
  onLogin?: () => void
  mostrarLogin?: boolean
}) {
  return (
    <CabeceraPublica
      ir={ir}
      destinoMarca="/"
      ariaLabelNav="Navegación pública"
      enlaces={[
        { ruta: '/', etiqueta: 'Inicio' },
        { ruta: '/catalogo', etiqueta: 'Explorar' },
      ]}
      mostrarLogin={mostrarLogin}
      onLogin={onLogin}
    />
  )
}
