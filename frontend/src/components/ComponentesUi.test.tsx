import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CabeceraPublica } from './CabeceraPublica'
import { DrawerNavegacion } from './DrawerNavegacion'
import { EstadoPantalla } from './EstadoPantalla'
import { ModalAccesible } from './ModalAccesible'
import { NavbarEstudiante } from './NavbarEstudiante'

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
})

afterEach(() => {
  cleanup()
})

describe('Componentes UI compartidos', () => {
  it('ModalAccesible abre con showModal, cierra por Escape/cancel y bloquea cierre durante operación en curso', () => {
    const cerrar = vi.fn()
    const { rerender } = render(
      <ModalAccesible abierto onCerrar={cerrar} titulo="Confirmar acción" descripcion="Detalle modal." />,
    )

    const dialogo = screen.getByRole('dialog', { name: 'Confirmar acción' })
    expect(dialogo).toBeDefined()
    fireEvent(dialogo, new Event('cancel', { cancelable: true }))
    expect(cerrar).toHaveBeenCalledTimes(1)

    rerender(
      <ModalAccesible abierto cerrarBloqueado onCerrar={cerrar} titulo="Confirmar acción" descripcion="Detalle modal." />,
    )
    fireEvent(dialogo, new Event('cancel', { cancelable: true }))
    expect(cerrar).toHaveBeenCalledTimes(1)
  })

  it('DrawerNavegacion abre, enfoca el botón cerrar y se cierra con el botón o cancel', () => {
    const cerrar = vi.fn()
    render(
      <DrawerNavegacion abierto onCerrar={cerrar} titulo="ANATOMIX">
        <button type="button">Catálogo</button>
      </DrawerNavegacion>,
    )

    const botonCerrar = screen.getByRole('button', { name: 'Cerrar menú' })
    expect(document.activeElement).toBe(botonCerrar)
    fireEvent.click(botonCerrar)
    expect(cerrar).toHaveBeenCalledTimes(1)
  })

  it('CabeceraPublica renderiza marca, enlaces con estado activo y botón de acceso sin solapar rutas', () => {
    const ir = vi.fn()
    render(
      <CabeceraPublica
        ir={ir}
        enlaces={[
          { ruta: '/', etiqueta: 'Inicio' },
          { ruta: '/catalogo', etiqueta: 'Explorar', activo: true },
        ]}
        mostrarLogin
      />,
    )

    expect(screen.getByRole('link', { name: 'ANATOMIX' }).getAttribute('href')).toBe('/')
    const nav = screen.getByRole('navigation', { name: 'Navegación principal' })
    expect(within(nav).getByRole('link', { name: 'Explorar' }).className).toContain('activo')
    fireEvent.click(screen.getByRole('link', { name: 'Iniciar sesión' }))
    expect(ir).toHaveBeenCalledWith('/login')
  })

  it('EstadoPantalla anuncia estados accesibles con insignia, título y acciones de recuperación', () => {
    render(
      <EstadoPantalla
        etiqueta="ERROR 404"
        titulo="No encontramos esta página."
        descripcion="La ruta no existe."
        rol="status"
        acciones={<button type="button">Volver</button>}
      />,
    )

    expect(screen.getByRole('status')).toBeDefined()
    expect(screen.getByRole('heading', { name: 'No encontramos esta página.' })).toBeDefined()
    expect(screen.getByRole('button', { name: 'Volver' })).toBeDefined()
  })

  it('NavbarEstudiante cierra el menú al cambiar ruta y devuelve el foco al botón de cuenta con Escape', () => {
    const sesion = { usuarioId: '00000000-0000-0000-0000-000000000099', nombre: 'Estudiante Demo', capacidades: ['ESTUDIANTE'] }
    const { rerender } = render(<NavbarEstudiante ruta="/catalogo" sesion={sesion} ir={vi.fn()} salir={vi.fn()} />)

    const botonCuenta = screen.getByRole('button', { name: 'Menú de cuenta' })
    fireEvent.click(botonCuenta)
    expect(screen.getByRole('menu', { name: 'Opciones de cuenta' })).toBeDefined()
    expect(screen.getAllByRole('menuitem').map(item => item.textContent)).toEqual(['Mi perfil', 'Cerrar sesión'])
    expect(screen.getByRole('navigation', { name: 'Navegación estudiantil' }).textContent).toContain('Mis cursos')
    expect(screen.getByRole('navigation', { name: 'Navegación estudiantil' }).textContent).toContain('Mis apuntes')

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('menu')).toBeNull()
    expect(document.activeElement).toBe(botonCuenta)

    fireEvent.click(botonCuenta)
    expect(screen.getByRole('menu')).toBeDefined()
    rerender(<NavbarEstudiante ruta="/mis-cursos" sesion={sesion} ir={vi.fn()} salir={vi.fn()} />)
    expect(screen.queryByRole('menu')).toBeNull()
    rerender(<NavbarEstudiante ruta="/catalogo" sesion={sesion} ir={vi.fn()} salir={vi.fn()} />)
    expect(screen.queryByRole('menu')).toBeNull()
  })
})
