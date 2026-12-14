import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Catalogo } from './Catalogo'

afterEach(() => { cleanup(); sessionStorage.clear() })
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
})

it('recorre las tres posiciones de Figma con flechas, indicadores y teclado', () => {
  const { container } = render(<Catalogo ir={vi.fn()} acceso={vi.fn()} salir={vi.fn()} sesion={null} />)
  const carrusel = screen.getByRole('region', { name: 'Módulos de aprendizaje' })
  const pista = container.querySelector('.catalogoPista') as HTMLElement
  const corazon = within(carrusel).getByRole('article', { name: 'Corazón, próximamente' })
  expect(screen.getByRole('status').textContent).toContain('Ojo humano, Corazón, Oído')
  fireEvent.click(screen.getByRole('button', { name: 'Módulos siguientes' }))
  expect(screen.getByRole('status').textContent).toContain('Corazón, Oído, Sistema respiratorio')
  expect(within(carrusel).getByRole('article', { name: 'Corazón, próximamente' })).toBe(corazon)
  fireEvent.click(screen.getByRole('button', { name: 'Mostrar posición 3 de 3' }))
  fireEvent.transitionEnd(pista, { propertyName: 'transform' })
  expect(screen.getByRole('status').textContent).toContain('Oído, Sistema respiratorio, Sistema óseo')
  fireEvent.keyDown(carrusel, { key: 'Home' })
  fireEvent.transitionEnd(pista, { propertyName: 'transform' })
  fireEvent.transitionEnd(pista, { propertyName: 'transform' })
  expect(screen.getByRole('status').textContent).toContain('Ojo humano, Corazón, Oído')
})

it('serializa pulsaciones consecutivas sin reiniciar una transición en curso', () => {
  const { container } = render(<Catalogo ir={vi.fn()} acceso={vi.fn()} salir={vi.fn()} sesion={null} />)
  const siguiente = screen.getByRole('button', { name: 'Módulos siguientes' })

  fireEvent.click(siguiente)
  fireEvent.click(siguiente)

  expect(screen.getByRole('status').textContent).toContain('Corazón, Oído, Sistema respiratorio')
  fireEvent.transitionEnd(container.querySelector('.catalogoPista') as HTMLElement, { propertyName: 'transform' })
  expect(screen.getByRole('status').textContent).toContain('Oído, Sistema respiratorio, Sistema óseo')
})

it('ofrece solo el ojo y presenta el modal de cuenta requerida al visitante', () => {
  const acceso = vi.fn()
  render(<Catalogo ir={vi.fn()} acceso={acceso} salir={vi.fn()} sesion={null} />)
  const carrusel = screen.getByRole('region', { name: 'Módulos de aprendizaje' })
  expect(within(carrusel).getAllByRole('button', { name: 'Explorar' })).toHaveLength(1)
  expect(within(document.querySelector('.catalogoListaMovil') as HTMLElement).getAllByRole('button', { name: 'Explorar' })).toHaveLength(1)
  expect(screen.queryByRole('button', { name: 'Próximamente' })).toBeNull()
  fireEvent.click(within(carrusel).getByRole('button', { name: 'Explorar' }))
  expect(screen.getByRole('dialog', { name: 'Explora el ojo humano en 3D' })).toBeDefined()
  expect(acceso).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }))
  expect(acceso).toHaveBeenCalledWith('/explorador/ojo')
})

it('conserva el retorno contextual al elegir crear cuenta desde el modal', () => {
  const ir = vi.fn()
  render(<Catalogo ir={ir} acceso={vi.fn()} salir={vi.fn()} sesion={null} />)
  fireEvent.click(within(screen.getByRole('region', { name: 'Módulos de aprendizaje' })).getByRole('button', { name: 'Explorar' }))
  fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta para explorar' }))
  expect(sessionStorage.getItem('anatomix-retorno')).toBe('/explorador/ojo')
  expect(ir).toHaveBeenCalledWith('/registro')
})

it('conserva la navegación de sesión y abre el ojo para usuarios autenticados', () => {
  const ir = vi.fn()
  render(<Catalogo ir={ir} acceso={vi.fn()} salir={vi.fn()} sesion={{ usuarioId: '00000000-0000-0000-0000-000000000025', nombre: 'Docente de prueba', capacidades: ['ESTUDIANTE', 'DOCENTE'] }} />)
  const navegacion = screen.getByRole('navigation', { name: 'Navegación estudiantil' })
  expect(within(navegacion).getByRole('link', { name: 'Explorar' })).toBeDefined()
  expect(within(navegacion).getByRole('link', { name: 'Mis cursos' })).toBeDefined()
  expect(within(navegacion).getByRole('link', { name: 'Mis apuntes' })).toBeDefined()
  expect(screen.queryByRole('link', { name: 'Actividades' })).toBeNull()
  expect(screen.queryByRole('link', { name: 'Espacio docente' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Menú de cuenta' }))
  fireEvent.click(screen.getByRole('menuitem', { name: 'Mi perfil' }))
  expect(ir).toHaveBeenCalledWith('/perfil')
  fireEvent.click(within(screen.getByRole('region', { name: 'Módulos de aprendizaje' })).getByRole('button', { name: 'Explorar' }))
  expect(ir).toHaveBeenCalledWith('/explorador/ojo')
})

it('ofrece el perfil al estudiante sin añadir enlaces docentes al navbar educativo', () => {
  const ir = vi.fn()
  render(<Catalogo ir={ir} acceso={vi.fn()} salir={vi.fn()} sesion={{ usuarioId: '00000000-0000-0000-0000-000000000026', nombre: 'Estudiante de prueba', capacidades: ['ESTUDIANTE'] }} />)
  const botonCuenta = screen.getByRole('button', { name: 'Menú de cuenta' })
  expect(botonCuenta).toBeDefined()
  expect(screen.queryByRole('link', { name: 'Espacio docente' })).toBeNull()
  expect(screen.getByRole('link', { name: 'ANATOMIX' }).getAttribute('href')).toBe('/catalogo')
  const navegacion = screen.getByRole('navigation', { name: 'Navegación estudiantil' })
  expect(within(navegacion).getByRole('link', { name: 'Mis cursos' })).toBeDefined()
  expect(within(navegacion).getByRole('link', { name: 'Mis apuntes' })).toBeDefined()
  fireEvent.click(botonCuenta)
  const menu = screen.getByRole('menu', { name: 'Opciones de cuenta' })
  expect(within(menu).getByText('Estudiante de prueba')).toBeDefined()
  expect(within(menu).getByRole('menuitem', { name: 'Mi perfil' })).toBeDefined()
  expect(within(menu).queryByRole('menuitem', { name: /docente/i })).toBeNull()
})

it('conserva intacto el navbar público del catálogo', () => {
  render(<Catalogo ir={vi.fn()} acceso={vi.fn()} salir={vi.fn()} sesion={null} />)
  const navegacion = screen.getByRole('navigation', { name: 'Navegación principal' })
  expect(within(navegacion).getByRole('link', { name: 'Inicio' })).toBeDefined()
  expect(within(navegacion).getByRole('link', { name: 'Explorar' })).toBeDefined()
  expect(screen.getByRole('link', { name: 'Iniciar sesión' })).toBeDefined()
  expect(screen.getByRole('link', { name: 'ANATOMIX' }).getAttribute('href')).toBe('/')
})

it('permite navegar el carrusel mediante deslizamiento táctil horizontal', () => {
  const { container } = render(<Catalogo ir={vi.fn()} acceso={vi.fn()} salir={vi.fn()} sesion={null} />)
  const escena = container.querySelector('.catalogoEscena') as HTMLElement
  expect(screen.getByRole('status').textContent).toContain('Posición 1 de 3')
  fireEvent.pointerDown(escena, { clientX: 260, clientY: 200 })
  fireEvent.pointerUp(escena, { clientX: 160, clientY: 205 })
  expect(screen.getByRole('status').textContent).toContain('Posición 2 de 3')
})
