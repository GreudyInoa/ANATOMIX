import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NotificacionesProvider } from '../../components/Notificaciones'
import type { Sesion } from '../../lib/api'
import { AdminPerfil } from './AdminPerfil'
import { PanelAdmin } from './AdminPanel'

const apiMock = vi.fn()
vi.mock('../../lib/api', async () => {
  const real = await vi.importActual<typeof import('../../lib/api')>('../../lib/api')
  return { ...real, api: (...args: unknown[]) => apiMock(...args) }
})

const sesion: Sesion = { usuarioId: '00000000-0000-4000-8000-000000000003', nombre: 'Ana Admin', capacidades: ['ADMIN'] }
const perfil = { usuarioId: sesion.usuarioId, nombre: 'Ana Admin', email: 'ana@example.test', capacidades: ['ADMIN'] }

function montarPerfil(actualizarSesion = vi.fn()) {
  render(<NotificacionesProvider><AdminPerfil sesion={sesion} actualizarSesion={actualizarSesion} /></NotificacionesProvider>)
  return actualizarSesion
}

describe('Perfil administrativo compartido', () => {
  beforeEach(() => {
    apiMock.mockReset()
    apiMock.mockImplementation(async (ruta: string) => {
      if (ruta === '/api/me') return perfil
      throw new Error(`Ruta inesperada: ${ruta}`)
    })
  })
  afterEach(cleanup)

  it('reutiliza identidad y seguridad docentes sin opciones ajenas a Administración', async () => {
    montarPerfil()
    expect(await screen.findByText('ana@example.test')).toBeTruthy()
    expect(screen.getByRole('heading', { level: 1, name: 'Mi perfil' })).toBeTruthy()
    expect(screen.getByText('Gestiona tu cuenta y tu seguridad.')).toBeTruthy()
    expect(screen.getByText('AA')).toBeTruthy()
    expect(screen.getByText('Administrador')).toBeTruthy()
    expect(screen.getByText('Gestiona la contraseña de tu cuenta.')).toBeTruthy()
    expect(screen.getAllByRole('article')).toHaveLength(2)
    expect(screen.queryByText('Acceso docente')).toBeNull()
    expect(screen.queryByText('Preferencias')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Cerrar sesión' })).toBeNull()
  })

  it('mantiene navbar y barra lateral al entrar al perfil', async () => {
    apiMock.mockImplementation(async (ruta: string) => ruta === '/api/me' ? perfil : { pendientes: 0 })
    render(<NotificacionesProvider><PanelAdmin ruta="/admin/perfil" sesion={sesion} ir={vi.fn()} salir={vi.fn()} actualizarSesion={vi.fn()} /></NotificacionesProvider>)
    expect(await screen.findByText('ana@example.test')).toBeTruthy()
    expect(screen.getByRole('complementary', { name: 'Navegación administrativa' })).toBeTruthy()
    expect(screen.getByRole('main')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Menú de cuenta' })).toBeTruthy()
  })

  it('solo confirma salida con cambios reales y guarda explícitamente sin reabrir el protector', async () => {
    const actualizarSesion = montarPerfil()
    expect(await screen.findByText('ana@example.test')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Editar perfil' }))
    const dialogo = screen.getByRole('dialog', { name: 'Editar información personal' })
    expect(within(dialogo).getByRole('button', { name: 'Guardar cambios' }).hasAttribute('disabled')).toBe(true)
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('dialog', { name: 'Cambios sin guardar' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Editar perfil' }))
    fireEvent.change(screen.getByLabelText('Nombre completo'), { target: { value: 'Ana Editada' } })
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(await screen.findByRole('dialog', { name: 'Cambios sin guardar' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Continuar editando' }))
    expect((screen.getByLabelText('Nombre completo') as HTMLInputElement).value).toBe('Ana Editada')

    apiMock.mockImplementation(async (ruta: string, opciones?: RequestInit) => {
      if (ruta === '/api/me' && opciones?.method === 'PUT') return { ...perfil, nombre: 'Ana Editada' }
      if (ruta === '/api/me') return perfil
      throw new Error(`Ruta inesperada: ${ruta}`)
    })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    await waitFor(() => expect(actualizarSesion).toHaveBeenCalledWith({ nombre: 'Ana Editada' }))
    expect(screen.queryByRole('dialog', { name: 'Cambios sin guardar' })).toBeNull()
    expect(screen.queryByRole('dialog', { name: 'Editar información personal' })).toBeNull()
    expect(await screen.findByText('Información personal actualizada.')).toBeTruthy()
    expect(apiMock).toHaveBeenCalledWith('/api/me', expect.objectContaining({ method: 'PUT' }))
  })

  it('conserva datos y protección ante error, y protege la navegación administrativa', async () => {
    montarPerfil()
    expect(await screen.findByText('ana@example.test')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Editar perfil' }))
    fireEvent.change(screen.getByLabelText('Nombre completo'), { target: { value: 'Ana Pendiente' } })
    apiMock.mockRejectedValueOnce(new Error('Error temporal de guardado.'))
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    expect(await screen.findByText('Error temporal de guardado.')).toBeTruthy()
    expect((screen.getByLabelText('Nombre completo') as HTMLInputElement).value).toBe('Ana Pendiente')

    const navegar = vi.fn()
    window.addEventListener('anatomix:navegar-admin-confirmado', navegar, { once: true })
    const permitido = window.dispatchEvent(new CustomEvent('anatomix:antes-navegar-admin', { cancelable: true, detail: '/admin' }))
    expect(permitido).toBe(false)
    expect(await screen.findByRole('dialog', { name: 'Cambios sin guardar' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Descartar y salir' }))
    expect(navegar).toHaveBeenCalledTimes(1)
    expect((navegar.mock.calls[0][0] as CustomEvent).detail).toBe('/admin')
  })

  it('exige contraseña actual y evita guardar contraseñas incompletas', async () => {
    montarPerfil()
    expect(await screen.findByText('ana@example.test')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Cambiar contraseña' }))
    const guardar = screen.getByRole('button', { name: 'Guardar contraseña' })
    expect(guardar.hasAttribute('disabled')).toBe(true)
    fireEvent.change(screen.getByLabelText('Nueva contraseña'), { target: { value: 'NuevaClaveSegura456' } })
    fireEvent.change(screen.getByLabelText('Confirmar nueva contraseña'), { target: { value: 'NuevaClaveSegura456' } })
    expect(guardar.hasAttribute('disabled')).toBe(true)
    fireEvent.change(screen.getByLabelText('Contraseña actual'), { target: { value: 'ActualClaveSegura123' } })
    expect(guardar.hasAttribute('disabled')).toBe(false)
    expect(apiMock.mock.calls.filter(call => call[0] === '/api/me/password')).toHaveLength(0)
  })

  it('conserva la contraseña introducida si falla el guardado y cierra sin aviso tras el éxito', async () => {
    montarPerfil()
    expect(await screen.findByText('ana@example.test')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Cambiar contraseña' }))
    fireEvent.change(screen.getByLabelText('Contraseña actual'), { target: { value: 'ActualClaveSegura123' } })
    fireEvent.change(screen.getByLabelText('Nueva contraseña'), { target: { value: 'NuevaClaveSegura456' } })
    fireEvent.change(screen.getByLabelText('Confirmar nueva contraseña'), { target: { value: 'NuevaClaveSegura456' } })
    apiMock.mockRejectedValueOnce(new Error('No se pudo cambiar la contraseña.'))
    fireEvent.click(screen.getByRole('button', { name: 'Guardar contraseña' }))
    expect(await screen.findByText('No se pudo cambiar la contraseña.')).toBeTruthy()
    expect((screen.getByLabelText('Contraseña actual') as HTMLInputElement).value).toBe('ActualClaveSegura123')
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(await screen.findByRole('dialog', { name: 'Cambios sin guardar' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Continuar editando' }))
    apiMock.mockResolvedValueOnce(undefined)
    fireEvent.click(screen.getByRole('button', { name: 'Guardar contraseña' }))
    expect(await screen.findByText('Contraseña actualizada correctamente.')).toBeTruthy()
    expect(screen.queryByRole('dialog', { name: 'Cambios sin guardar' })).toBeNull()
    expect(screen.queryByRole('dialog', { name: 'Cambiar contraseña' })).toBeNull()
    expect(apiMock.mock.calls.filter(call => call[0] === '/api/me/password')).toHaveLength(2)
  })
})
