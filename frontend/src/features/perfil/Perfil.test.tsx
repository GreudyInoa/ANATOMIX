import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { borrarCsrf } from '../../lib/api'
import { Perfil } from './Perfil'

const sesion = { usuarioId: '00000000-0000-0000-0000-000000000031', nombre: 'Nombre inicial', capacidades: ['ESTUDIANTE'] }
const perfil = { ...sesion, email: 'perfil@example.test' }

afterEach(() => {
  cleanup()
  borrarCsrf()
  vi.unstubAllGlobals()
})

it('edita nombre y correo propios mediante el contrato real', async () => {
  const fetch = vi.fn()
    .mockResolvedValueOnce({ ok: true, status: 200, json: async () => perfil })
    .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ headerName: 'X-CSRF-TOKEN', token: 'prueba' }) })
    .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ ...perfil, nombre: 'Nombre actualizado' }) })
  vi.stubGlobal('fetch', fetch)
  const actualizarSesion = vi.fn()
  render(<Perfil sesion={sesion} contexto="educativo" ir={vi.fn()} salir={vi.fn()} actualizarSesion={actualizarSesion} />)

  fireEvent.click(await screen.findByRole('button', { name: 'Editar perfil' }))
  fireEvent.change(screen.getByLabelText('Nombre completo'), { target: { value: 'Nombre actualizado' } })
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Guardar cambios' }))

  await waitFor(() => expect(actualizarSesion).toHaveBeenCalledWith(expect.objectContaining({ nombre: 'Nombre actualizado' })))
  expect(screen.getByRole('heading', { name: 'Nombre actualizado' })).toBeDefined()
  expect((fetch.mock.calls[2]?.[1] as RequestInit).method).toBe('PUT')
})

it('impide enviar contraseñas nuevas que no coinciden', async () => {
  const fetch = vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => perfil })
  vi.stubGlobal('fetch', fetch)
  render(<Perfil sesion={sesion} contexto="educativo" ir={vi.fn()} salir={vi.fn()} actualizarSesion={vi.fn()} />)

  fireEvent.click(await screen.findByRole('button', { name: /Cambiar contraseña/i }))
  fireEvent.change(screen.getByLabelText('Contraseña actual'), { target: { value: 'Clave-actual-031' } })
  fireEvent.change(screen.getByLabelText('Nueva contraseña'), { target: { value: 'Clave-nueva-031' } })
  fireEvent.change(screen.getByLabelText('Confirmar nueva contraseña'), { target: { value: 'Otra-clave-031' } })
  fireEvent.click(screen.getByRole('button', { name: 'Guardar nueva contraseña' }))

  expect((await screen.findByRole('alert')).textContent).toContain('Las contraseñas no coinciden.')
  expect(fetch).toHaveBeenCalledTimes(1)
})

it('no cambia de experiencia desde la acción de acceso docente', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => perfil }))
  const ir = vi.fn()
  render(<Perfil sesion={sesion} contexto="educativo" ir={ir} salir={vi.fn()} actualizarSesion={vi.fn()} />)

  fireEvent.click(await screen.findByRole('button', { name: 'Solicitar rol docente' }))

  expect(screen.getByRole('dialog', { name: 'Acceso docente' })).toBeDefined()
  expect(screen.getByText(/vuelve a ingresar seleccionando Docente/i)).toBeDefined()
  expect(ir).not.toHaveBeenCalled()
})

it('distingue la experiencia docente de una aprobación inexistente', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => perfil }))
  const ir = vi.fn()
  const { container } = render(<Perfil sesion={sesion} contexto="docente" estado={null} ir={ir} salir={vi.fn()} actualizarSesion={vi.fn()} />)

  expect(await screen.findByText('Experiencia docente')).toBeDefined()
  expect(screen.queryByText('Cuenta docente')).toBeNull()
  expect(screen.getByText('Sin aprobación vigente')).toBeDefined()
  expect(container.querySelector('.perfilEstadoDocente.estadoNeutral')).toBeInstanceOf(HTMLElement)
  fireEvent.click(screen.getByRole('button', { name: /Mi solicitud/i }))
  expect(ir).toHaveBeenCalledWith('/docente/solicitud')
})

it('marca como positiva solo una capacidad docente vigente', async () => {
  const sesionDocente = { ...sesion, capacidades: ['ESTUDIANTE', 'DOCENTE'] }
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({ ...perfil, capacidades: sesionDocente.capacidades }) }))
  const { container } = render(<Perfil sesion={sesionDocente} contexto="docente" estado="APROBADA" ir={vi.fn()} salir={vi.fn()} actualizarSesion={vi.fn()} />)

  expect(await screen.findByText('Cuenta docente aprobada')).toBeDefined()
  expect(screen.getByText('Aprobado y habilitado')).toBeDefined()
  expect(container.querySelector('.perfilEstadoDocente.estadoAprobado')).toBeInstanceOf(HTMLElement)
})

it('mantiene el avatar en una caja circular con sus dos capas centradas', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => perfil }))
  const { container } = render(<Perfil sesion={sesion} contexto="educativo" ir={vi.fn()} salir={vi.fn()} actualizarSesion={vi.fn()} />)
  await screen.findByRole('heading', { name: 'Nombre inicial' })

  const avatar = container.querySelector('.perfilAvatar')
  expect(avatar).toBeInstanceOf(HTMLElement)
  expect(avatar?.querySelector('.perfilAvatarFondo')).toBeInstanceOf(HTMLImageElement)
  expect(avatar?.querySelector('.perfilAvatarIcono')).toBeInstanceOf(HTMLImageElement)
})

it('usa un SVG limpio en el modal de cierre de sesión', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => perfil }))
  render(<Perfil sesion={sesion} contexto="educativo" ir={vi.fn()} salir={vi.fn()} actualizarSesion={vi.fn()} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Cerrar sesión' }))

  const icono = screen.getByRole('dialog', { name: '¿Cerrar sesión?' }).querySelector('.perfilModalSalida img') as HTMLImageElement
  expect(icono).toBeInstanceOf(HTMLImageElement)
  expect(icono.src).toMatch(/^data:image\/svg\+xml/)
})
