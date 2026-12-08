import { useState } from 'react'
import type { Sesion } from '../lib/api'
import { textoError } from '../lib/errores'
import { CabeceraPublica } from './CabeceraPublica'
import { DrawerNavegacion } from './DrawerNavegacion'
import { MarcaNavbar } from './MarcaNavbar'
import { ModalAccesible } from './ModalAccesible'
import { MenuPerfilAnimado, type OpcionMenuPerfil } from './PerfilMenu'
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
  const [drawerAbierto, setDrawerAbierto] = useState(false)
  const [confirmarSalida, setConfirmarSalida] = useState(false)
  const [saliendo, setSaliendo] = useState(false)
  const [errorSalida, setErrorSalida] = useState('')

  if (ruta !== rutaAnterior) {
    setRutaAnterior(ruta)
    setDrawerAbierto(false)
  }

  const activoCatalogo = ruta === '/catalogo' || ruta.startsWith('/explorador/') || ruta.startsWith('/actividades')
  const activoCursos = ruta === '/mis-cursos' || ruta.startsWith('/cursos/') || ruta.startsWith('/unirse')
  const activoApuntes = ruta === '/apuntes'

  function navegar(destino: string) {
    setDrawerAbierto(false)
    ir(destino)
  }

  const opcionesCuenta: OpcionMenuPerfil[] = [
    {
      id: 'perfil',
      etiqueta: 'Mi perfil',
      activa: ruta === '/perfil',
      icono: (
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="8" r="4" />
          <path d="M5 20a7 7 0 0 1 14 0" />
        </svg>
      ),
      onClick: () => navegar('/perfil'),
    },
    {
      id: 'cursos',
      etiqueta: 'Mis cursos privados',
      activa: activoCursos,
      icono: (
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
        </svg>
      ),
      onClick: () => navegar('/mis-cursos'),
    },
    {
      id: 'apuntes',
      etiqueta: 'Mis apuntes',
      activa: activoApuntes,
      icono: (
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
        </svg>
      ),
      onClick: () => navegar('/apuntes'),
    },
  ]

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

      <div className="estNavCuenta">
        <MenuPerfilAnimado
          nombre={sesion.nombre}
          tipoCuenta="Cuenta estudiantil"
          opciones={opcionesCuenta}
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
