import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import iconoPerfil from '../assets/docente/perfil.svg'
import './perfil-menu.css'

export type OpcionMenuPerfil = {
  id: string
  etiqueta: string
  icono: ReactNode
  activa?: boolean
  onClick: () => void
}

export function calcularInicialesPerfil(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean)
  if (partes.length === 0) return 'AX'
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase()
  return `${partes[0][0]}${partes[partes.length - 1][0]}`.toUpperCase()
}

export function PerfilBoton({ destino, ir }: { destino: string; ir: (ruta: string) => void }) {
  return <button type="button" className="perfilBoton" aria-label="Ir a mi perfil" onClick={() => ir(destino)}><img src={iconoPerfil} alt="" /></button>
}

export function MenuPerfilAnimado({
  nombre,
  tipoCuenta,
  opciones,
  onCerrarSesion,
  ariaLabelBoton = 'Menú de cuenta',
  ariaLabelMenu = 'Opciones de cuenta',
  claveRuta,
}: {
  nombre: string
  tipoCuenta: string
  opciones: OpcionMenuPerfil[]
  onCerrarSesion: () => void
  ariaLabelBoton?: string
  ariaLabelMenu?: string
  claveRuta?: string
}) {
  const menuId = useId()
  const [interactivo, setInteractivo] = useState(false)
  const [abierto, setAbierto] = useState(false)
  const [montado, setMontado] = useState(false)
  const [rutaPrevia, setRutaPrevia] = useState(claveRuta)
  const contenedorRef = useRef<HTMLDivElement>(null)
  const botonRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const timerCierreRef = useRef<number | null>(null)
  const raf1Ref = useRef<number | null>(null)
  const raf2Ref = useRef<number | null>(null)

  const cancelarPendientes = useCallback(() => {
    if (timerCierreRef.current !== null) {
      window.clearTimeout(timerCierreRef.current)
      timerCierreRef.current = null
    }
    if (raf1Ref.current !== null) {
      window.cancelAnimationFrame(raf1Ref.current)
      raf1Ref.current = null
    }
    if (raf2Ref.current !== null) {
      window.cancelAnimationFrame(raf2Ref.current)
      raf2Ref.current = null
    }
  }, [])

  const cerrarMenu = useCallback((devolverFoco = false) => {
    cancelarPendientes()
    setInteractivo(false)
    setAbierto(false)
    timerCierreRef.current = window.setTimeout(() => {
      setMontado(false)
      timerCierreRef.current = null
    }, 260)
    if (devolverFoco) botonRef.current?.focus()
  }, [cancelarPendientes])

  const abrirMenu = useCallback(() => {
    cancelarPendientes()
    setInteractivo(true)
    setMontado(true)
    raf1Ref.current = window.requestAnimationFrame(() => {
      raf1Ref.current = null
      raf2Ref.current = window.requestAnimationFrame(() => {
        raf2Ref.current = null
        setAbierto(true)
      })
    })
  }, [cancelarPendientes])

  if (claveRuta !== rutaPrevia) {
    setRutaPrevia(claveRuta)
    if (interactivo || abierto || montado) {
      setInteractivo(false)
      setAbierto(false)
      setMontado(false)
    }
  }

  useEffect(() => () => cancelarPendientes(), [cancelarPendientes])

  useEffect(() => {
    if (!interactivo) return
    const alClickFuera = (evento: PointerEvent) => {
      if (contenedorRef.current && !contenedorRef.current.contains(evento.target as Node)) {
        cerrarMenu(false)
      }
    }
    const alTecla = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') {
        evento.preventDefault()
        cerrarMenu(true)
        return
      }
      if (!menuRef.current) return
      const items = Array.from(menuRef.current.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'))
      if (items.length === 0) return
      const actual = items.indexOf(document.activeElement as HTMLButtonElement)
      if (evento.key === 'ArrowDown') {
        evento.preventDefault()
        items[(actual + 1 + items.length) % items.length].focus()
      } else if (evento.key === 'ArrowUp') {
        evento.preventDefault()
        items[(actual - 1 + items.length) % items.length].focus()
      } else if (evento.key === 'Home') {
        evento.preventDefault()
        items[0].focus()
      } else if (evento.key === 'End') {
        evento.preventDefault()
        items[items.length - 1].focus()
      }
    }
    document.addEventListener('pointerdown', alClickFuera)
    document.addEventListener('keydown', alTecla)
    return () => {
      document.removeEventListener('pointerdown', alClickFuera)
      document.removeEventListener('keydown', alTecla)
    }
  }, [interactivo, cerrarMenu])

  useEffect(() => {
    if (!abierto) return
    menuRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus()
  }, [abierto])

  const iniciales = calcularInicialesPerfil(nombre)

  return <div className="axPerfilWrap" ref={contenedorRef}>
    <button
      ref={botonRef}
      type="button"
      className={`axPerfilTrigger${abierto ? ' abierto' : ''}`}
      aria-label={ariaLabelBoton}
      aria-haspopup="menu"
      aria-expanded={interactivo}
      aria-controls={menuId}
      onClick={() => (interactivo ? cerrarMenu(false) : abrirMenu())}
    >
      <span className="axPerfilAvatar" aria-hidden="true">
        <span className="axPerfilAvatarOrbita" />
        <span className="axPerfilAvatarIniciales">{iniciales}</span>
      </span>
      <svg
        className="axPerfilChevron"
        viewBox="0 0 20 20"
        width="14"
        height="14"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="m5 7.5 5 5 5-5" />
      </svg>
    </button>

    {montado && (
      <div
        id={menuId}
        ref={menuRef}
        className={`axPerfilMenu${abierto ? ' abierto' : ''}`}
        role={interactivo ? 'menu' : undefined}
        aria-label={interactivo ? ariaLabelMenu : undefined}
        aria-hidden={!interactivo || undefined}
      >
        <span className="axPerfilPunta" aria-hidden="true" />
        <div className="axPerfilMenuCabecera">
          <span className="axPerfilMenuAvatarMini" aria-hidden="true">{iniciales}</span>
          <div className="axPerfilMenuIdentidad">
            <strong className="axPerfilMenuNombre">{nombre}</strong>
            <span className="axPerfilMenuRol">{tipoCuenta}</span>
          </div>
        </div>

        <hr className="axPerfilMenuDivisor" />

        {opciones.map(op => (
          <button
            key={op.id}
            type="button"
            role="menuitem"
            className={`axPerfilMenuItem${op.activa ? ' activa' : ''}`}
            onClick={() => {
              cerrarMenu(false)
              op.onClick()
            }}
          >
            {op.icono}
            <span>{op.etiqueta}</span>
          </button>
        ))}

        <hr className="axPerfilMenuDivisor" />

        <button
          type="button"
          role="menuitem"
          className="axPerfilMenuItem salir"
          onClick={() => {
            cerrarMenu(false)
            onCerrarSesion()
          }}
        >
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <path d="m16 17 5-5-5-5" />
            <path d="M21 12H9" />
          </svg>
          <span>Cerrar sesión</span>
        </button>
      </div>
    )}
  </div>
}

export function MenuUsuarioDocente({
  nombre,
  esDocente,
  ir,
  onAbrirSolicitud,
  onCerrarSesion,
  ruta,
}: {
  nombre: string
  esDocente: boolean
  ir: (ruta: string) => void
  onAbrirSolicitud?: () => void
  onCerrarSesion: () => void
  ruta?: string
}) {
  const opciones: OpcionMenuPerfil[] = [
    {
      id: 'perfil',
      etiqueta: 'Mi perfil',
      activa: ruta === '/docente/perfil',
      icono: (
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="8" r="4" />
          <path d="M5 20a7 7 0 0 1 14 0" />
        </svg>
      ),
      onClick: () => ir('/docente/perfil'),
    },
    {
      id: 'solicitud',
      etiqueta: 'Mi solicitud',
      activa: ruta === '/docente/solicitud',
      icono: (
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7z" />
          <path d="M14 2v5h5M9 13h6M9 17h4" />
        </svg>
      ),
      onClick: () => {
        if (esDocente && onAbrirSolicitud) {
          onAbrirSolicitud()
          return
        }
        ir('/docente/solicitud')
      },
    },
  ]

  return <MenuPerfilAnimado
    nombre={nombre}
    tipoCuenta={esDocente ? 'Cuenta docente' : 'Acceso docente'}
    opciones={opciones}
    onCerrarSesion={onCerrarSesion}
    ariaLabelBoton="Menú de cuenta docente"
    ariaLabelMenu="Cuenta docente"
    claveRuta={ruta}
  />
}
