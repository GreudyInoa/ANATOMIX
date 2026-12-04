import { useState, type ReactNode } from 'react'
import { Enlace } from '../app/router'
import { DrawerNavegacion } from './DrawerNavegacion'
import { MarcaNavbar } from './MarcaNavbar'

export type EnlaceCabecera = {
  ruta: string
  etiqueta: string
  activo?: boolean
}

type Props = {
  ir: (destino: string) => void
  destinoMarca?: string
  enlaces?: EnlaceCabecera[]
  ariaLabelNav?: string
  ariaLabelCabecera?: string
  mostrarLogin?: boolean
  onLogin?: () => void
  acciones?: ReactNode
}

export function CabeceraPublica({
  ir,
  destinoMarca = '/',
  enlaces = [],
  ariaLabelNav = 'Navegación principal',
  ariaLabelCabecera,
  mostrarLogin = false,
  onLogin,
  acciones,
}: Props) {
  const tieneNav = enlaces.length > 0
  const [menuAbierto, setMenuAbierto] = useState(false)

  return (
    <><header className="axCabeceraPublica" aria-label={ariaLabelCabecera}>
      <div className={`axCabeceraInterior${tieneNav ? '' : ' sinNavegacion'}`}>
        <MarcaNavbar destino={destinoMarca} ir={ir} className="axCabeceraMarca" />

        {tieneNav && (
          <nav className="axCabeceraNav" aria-label={ariaLabelNav}>
            {enlaces.map(item => (
              <Enlace
                key={item.ruta}
                a={item.ruta}
                ir={ir}
                className={item.activo ? 'activo' : ''}
              >
                {item.etiqueta}
              </Enlace>
            ))}
          </nav>
        )}

        {(mostrarLogin || acciones) && (
          <div className="axCabeceraAcciones">
            {acciones}
            {mostrarLogin && (
              onLogin ? (
                <button
                  type="button"
                  className="axBtn axBtnPrimario axCabeceraLogin"
                  onClick={onLogin}
                >
                  Iniciar sesión
                </button>
              ) : (
                <Enlace a="/login" ir={ir} className="axBtn axBtnPrimario axCabeceraLogin">
                  Iniciar sesión
                </Enlace>
              )
            )}
          </div>
        )}
        {tieneNav && <button
          type="button"
          className="axMenuHamburguesa axCabeceraMenu"
          aria-label="Abrir menú de navegación"
          aria-expanded={menuAbierto}
          onClick={() => setMenuAbierto(true)}
        >
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <line x1="4" y1="6" x2="20" y2="6" />
            <line x1="4" y1="12" x2="20" y2="12" />
            <line x1="4" y1="18" x2="20" y2="18" />
          </svg>
        </button>}
      </div>
    </header>
    {tieneNav && <DrawerNavegacion abierto={menuAbierto} onCerrar={() => setMenuAbierto(false)} titulo="Navegación">
      {enlaces.map(item => <button key={item.ruta} type="button" className={`axDrawerEnlace${item.activo ? ' activo' : ''}`} onClick={() => { setMenuAbierto(false); ir(item.ruta) }}>{item.etiqueta}</button>)}
      {mostrarLogin && <button type="button" className="axDrawerEnlace axCabeceraLoginMenu" onClick={() => { setMenuAbierto(false); if (onLogin) onLogin(); else ir('/login') }}>Iniciar sesión</button>}
    </DrawerNavegacion>}</>
  )
}
